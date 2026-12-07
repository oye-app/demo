import * as Sentry from "@sentry/tanstackstart-react";
import { buildSentryInitOptions } from "@/lib/sentry-privacy";

/** Initialize Sentry browser SDK once with strict RGPD Art. 9 scrubbing. */
export function initClientSentry(): void {
  if (Sentry.getClient()) return;
  const options = buildSentryInitOptions();
  if (options) {
    Sentry.init(options);
  }
}

initClientSentry();
