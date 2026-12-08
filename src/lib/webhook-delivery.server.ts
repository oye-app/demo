import https from "node:https";

export type WebhookAttemptResult = {
  status: number;
  statusText: string;
  body: string;
};

export type WebhookBackoffResult = WebhookAttemptResult & {
  ok: boolean;
  attempts: number;
};

/**
 * Returns true for transient upstream failures (429 rate limits and 5xx errors)
 * that warrant bounded exponential backoff retries.
 */
export function isRetryableWebhookStatus(status: number): boolean {
  return status === 429 || (status >= 500 && status < 600);
}

/**
 * Executes an HTTPS POST pinned to a pre-validated IP address with both socket
 * inactivity and hard wall-clock timeouts that always settle the Promise.
 */
export function pinnedHttpsPost(opts: {
  url: URL;
  pinnedIp: string;
  pinnedFamily: number;
  bodyText: string;
  headers: Record<string, string>;
  maxDurationMs?: number;
  requestImpl?: typeof https.request;
}): Promise<WebhookAttemptResult> {
  const maxDurationMs = opts.maxDurationMs ?? 2500;
  const requestImpl = opts.requestImpl ?? https.request;
  return new Promise((resolve, reject) => {
    let settled = false;
    let req: ReturnType<typeof https.request> | null = null;

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(wallClockTimer);
      if (req && !req.destroyed) {
        req.destroy();
      }
      reject(err);
    };

    const wallClockTimer = setTimeout(
      () => fail(new Error("Webhook timeout (wall-clock)")),
      maxDurationMs,
    );

    req = requestImpl(
      {
        protocol: "https:",
        hostname: opts.url.hostname.replace(/^\[|\]$/g, ""),
        port: opts.url.port ? Number(opts.url.port) : 443,
        path: `${opts.url.pathname}${opts.url.search}`,
        method: "POST",
        headers: {
          ...opts.headers,
          Host: opts.url.host,
          "Content-Length": Buffer.byteLength(opts.bodyText),
        },
        timeout: maxDurationMs,
        // Pin the DNS-validated IP address directly on the TCP socket (prevents DNS rebinding TOCTOU)
        lookup: (_hostname, options, cb) => {
          const family = opts.pinnedFamily === 6 ? 6 : 4;
          if (options && typeof options === "object" && "all" in options && options.all) {
            (
              cb as unknown as (
                err: null,
                addresses: Array<{ address: string; family: number }>,
              ) => void
            )(null, [{ address: opts.pinnedIp, family }]);
          } else {
            cb(null, opts.pinnedIp, family);
          }
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        let total = 0;
        res.on("data", (chunk: Buffer) => {
          if (total < 1024) {
            chunks.push(chunk.subarray(0, 1024 - total));
            total += chunk.length;
          }
        });
        res.on("error", (err) => fail(err instanceof Error ? err : new Error(String(err))));
        res.on("aborted", () => fail(new Error("Webhook response aborted")));
        res.on("end", () => {
          if (settled) return;
          settled = true;
          clearTimeout(wallClockTimer);
          resolve({
            status: res.statusCode ?? 0,
            statusText: res.statusMessage ?? "",
            body: Buffer.concat(chunks).toString("utf8").slice(0, 300),
          });
        });
      },
    );

    req.on("timeout", () => fail(new Error("Webhook timeout (socket)")));
    req.on("error", (err) => fail(err instanceof Error ? err : new Error(String(err))));
    req.on("close", () => {
      clearTimeout(wallClockTimer);
    });
    req.write(opts.bodyText);
    req.end();
  });
}

/**
 * Executes an outbound webhook POST with bounded exponential backoff on
 * transient 5xx/429 responses and network exceptions. Permanent 4xx errors stop immediately,
 * and retries halt if the overall wall-clock budget is exhausted.
 */
export async function deliverWithExponentialBackoff(
  sendAttempt: () => Promise<WebhookAttemptResult>,
  options?: {
    maxAttempts?: number;
    baseDelayMs?: number;
    budgetMs?: number;
    sleep?: (ms: number) => Promise<void>;
    now?: () => number;
  },
): Promise<WebhookBackoffResult> {
  const rawMax = options?.maxAttempts ?? 3;
  const maxAttempts = Number.isFinite(rawMax) ? Math.max(1, Math.min(5, Math.round(rawMax))) : 3;
  const rawDelay = options?.baseDelayMs ?? 250;
  const baseDelayMs = Number.isFinite(rawDelay) ? Math.max(0, Math.min(1000, rawDelay)) : 250;
  const rawBudget = options?.budgetMs ?? 8000;
  const budgetMs = Number.isFinite(rawBudget) ? Math.max(500, Math.min(15000, rawBudget)) : 8000;
  const now = options?.now ?? (() => Date.now());
  const sleep =
    options?.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  const startedAt = now();
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await sendAttempt();
      const ok = res.status >= 200 && res.status < 300;
      if (ok || !isRetryableWebhookStatus(res.status) || attempt === maxAttempts) {
        return { ...res, ok, attempts: attempt };
      }
      const delayMs = baseDelayMs * Math.pow(2, attempt - 1);
      if (now() - startedAt + delayMs >= budgetMs) {
        return { ...res, ok, attempts: attempt };
      }
      if (delayMs > 0) {
        await sleep(delayMs);
      }
    } catch (err) {
      lastError = err;
      const delayMs = baseDelayMs * Math.pow(2, attempt - 1);
      if (attempt === maxAttempts || now() - startedAt + delayMs >= budgetMs) {
        throw err;
      }
      if (delayMs > 0) {
        await sleep(delayMs);
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Webhook delivery failed");
}
