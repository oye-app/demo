import { EventEmitter } from "node:events";
import type https from "node:https";
import { describe, expect, it, vi } from "vitest";
import {
  deliverWithExponentialBackoff,
  isRetryableWebhookStatus,
  pinnedHttpsPost,
} from "@/lib/webhook-delivery.server";

describe("B2B Webhook Delivery · Exponential Backoff Retries", () => {
  it("classifies 5xx and 429 as retryable and 4xx client errors as non-retryable", () => {
    expect(isRetryableWebhookStatus(200)).toBe(false);
    expect(isRetryableWebhookStatus(400)).toBe(false);
    expect(isRetryableWebhookStatus(401)).toBe(false);
    expect(isRetryableWebhookStatus(404)).toBe(false);
    expect(isRetryableWebhookStatus(429)).toBe(true);
    expect(isRetryableWebhookStatus(500)).toBe(true);
    expect(isRetryableWebhookStatus(502)).toBe(true);
    expect(isRetryableWebhookStatus(503)).toBe(true);
    expect(isRetryableWebhookStatus(504)).toBe(true);
  });

  it("retries transient 503/429 responses and succeeds on attempt 3 with bounded backoff", async () => {
    const send = vi
      .fn<() => Promise<{ status: number; statusText: string; body: string }>>()
      .mockResolvedValueOnce({ status: 429, statusText: "Too Many Requests", body: "slow down" })
      .mockResolvedValueOnce({ status: 503, statusText: "Service Unavailable", body: "busy" })
      .mockResolvedValueOnce({ status: 200, statusText: "OK", body: '{"received":true}' });
    const sleep = vi.fn<(ms: number) => Promise<void>>().mockResolvedValue(undefined);

    const result = await deliverWithExponentialBackoff(send, {
      maxAttempts: 3,
      baseDelayMs: 50,
      sleep,
    });

    expect(result.ok).toBe(true);
    expect(result.attempts).toBe(3);
    expect(result.status).toBe(200);
    expect(sleep).toHaveBeenCalledTimes(2);
    expect(sleep.mock.calls[0]?.[0]).toBe(50);
    expect(sleep.mock.calls[1]?.[0]).toBe(100);
  });

  it("returns ok=false cleanly when all 5xx retry attempts are exhausted", async () => {
    const send = vi
      .fn<() => Promise<{ status: number; statusText: string; body: string }>>()
      .mockResolvedValue({ status: 502, statusText: "Bad Gateway", body: "upstream down" });
    const sleep = vi.fn<(ms: number) => Promise<void>>().mockResolvedValue(undefined);

    const result = await deliverWithExponentialBackoff(send, {
      maxAttempts: 3,
      baseDelayMs: 25,
      sleep,
    });

    expect(result.ok).toBe(false);
    expect(result.status).toBe(502);
    expect(result.attempts).toBe(3);
    expect(sleep).toHaveBeenCalledTimes(2);
  });

  it("stops retrying when the overall wall-clock budget would be exceeded", async () => {
    let clock = 0;
    const send = vi
      .fn<() => Promise<{ status: number; statusText: string; body: string }>>()
      .mockImplementation(async () => {
        clock += 4500;
        return { status: 503, statusText: "Service Unavailable", body: "slow" };
      });
    const sleep = vi.fn<(ms: number) => Promise<void>>().mockResolvedValue(undefined);

    const result = await deliverWithExponentialBackoff(send, {
      maxAttempts: 5,
      baseDelayMs: 600,
      budgetMs: 8000,
      now: () => clock,
      sleep,
    });

    expect(result.ok).toBe(false);
    expect(result.attempts).toBe(2);
    expect(sleep).toHaveBeenCalledTimes(1);
  });

  it("clamps maxAttempts to [1, 5] and skips permanent 4xx errors", async () => {
    const send401 = vi
      .fn<() => Promise<{ status: number; statusText: string; body: string }>>()
      .mockResolvedValueOnce({ status: 401, statusText: "Unauthorized", body: "bad sig" });
    const sleep = vi.fn<(ms: number) => Promise<void>>().mockResolvedValue(undefined);

    const res401 = await deliverWithExponentialBackoff(send401, {
      maxAttempts: 3,
      baseDelayMs: 50,
      sleep,
    });

    expect(res401.ok).toBe(false);
    expect(res401.attempts).toBe(1);
    expect(res401.status).toBe(401);
    expect(sleep).not.toHaveBeenCalled();

    const send500 = vi
      .fn<() => Promise<{ status: number; statusText: string; body: string }>>()
      .mockResolvedValue({ status: 500, statusText: "Server Error", body: "err" });
    const clamped = await deliverWithExponentialBackoff(send500, {
      maxAttempts: 99,
      baseDelayMs: 1,
      budgetMs: 5000,
      sleep,
    });
    expect(clamped.attempts).toBe(5);
  });

  it("retries network errors and surfaces the last error when all attempts fail", async () => {
    const send = vi
      .fn<() => Promise<{ status: number; statusText: string; body: string }>>()
      .mockRejectedValue(new Error("Webhook timeout (wall-clock)"));
    const sleep = vi.fn<(ms: number) => Promise<void>>().mockResolvedValue(undefined);

    await expect(
      deliverWithExponentialBackoff(send, {
        maxAttempts: 3,
        baseDelayMs: 25,
        sleep,
      }),
    ).rejects.toThrow("Webhook timeout (wall-clock)");

    expect(send).toHaveBeenCalledTimes(3);
    expect(sleep).toHaveBeenCalledTimes(2);
  });

  it("settles pinnedHttpsPost cleanly on wall-clock and socket timeouts without hanging", async () => {
    const fakeRequestImpl = (() => {
      const req = new EventEmitter() as EventEmitter & {
        destroyed: boolean;
        write: () => boolean;
        end: () => void;
        destroy: (err?: Error) => void;
      };
      req.destroyed = false;
      req.write = () => true;
      req.end = () => {};
      req.destroy = (err?: Error) => {
        req.destroyed = true;
        if (err) req.emit("error", err);
      };
      return req;
    }) as unknown as typeof https.request;

    await expect(
      pinnedHttpsPost({
        url: new URL("https://hooks.partner-his.es/oye"),
        pinnedIp: "93.184.216.34",
        pinnedFamily: 4,
        bodyText: '{"ping":true}',
        headers: { "Content-Type": "application/json" },
        maxDurationMs: 25,
        requestImpl: fakeRequestImpl,
      }),
    ).rejects.toThrow("Webhook timeout (wall-clock)");

    const socketTimeoutReqImpl = (() => {
      const req = new EventEmitter() as EventEmitter & {
        destroyed: boolean;
        write: () => boolean;
        end: () => void;
        destroy: (err?: Error) => void;
      };
      req.destroyed = false;
      req.write = () => true;
      req.end = () => {
        setTimeout(() => req.emit("timeout"), 10);
      };
      req.destroy = () => {
        req.destroyed = true;
      };
      return req;
    }) as unknown as typeof https.request;

    await expect(
      pinnedHttpsPost({
        url: new URL("https://hooks.partner-his.es/oye"),
        pinnedIp: "93.184.216.34",
        pinnedFamily: 4,
        bodyText: '{"ping":true}',
        headers: { "Content-Type": "application/json" },
        maxDurationMs: 500,
        requestImpl: socketTimeoutReqImpl,
      }),
    ).rejects.toThrow("Webhook timeout (socket)");
  });
});
