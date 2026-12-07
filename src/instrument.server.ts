import * as Sentry from "@sentry/tanstackstart-react";
import { buildSentryInitOptions } from "@/lib/sentry-privacy";

/** Initialize Sentry server SDK once with strict RGPD Art. 9 scrubbing. */
export function initServerSentry(): void {
  if (Sentry.isInitialized()) return;
  const options = buildSentryInitOptions();
  if (options) {
    Sentry.init(options);
  }
}

initServerSentry();
