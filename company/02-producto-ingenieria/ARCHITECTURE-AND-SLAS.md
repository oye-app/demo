# 02 · Producto e Ingeniería (CTO Runbook & SLAs)

> **Responsable:** `oye-cto-architect`  
> **Stack productivo verificado:** TanStack Start + React 19 + TypeScript estricto + Tailwind CSS v4 + Vercel SSR/Nitro (`https://demo-pi-rose-73.vercel.app`, región de funciones `dub1` Irlanda UE) + Supabase PostgreSQL / Auth / Realtime / Edge Functions (Deno, `eu-west-1` Irlanda UE).

---

## 1. Topología Técnica Verificada

### Frontend Web (Detección Automática Desktop / Móvil)
- **Detector universal:** [device-mode.tsx](../../src/lib/device-mode.tsx) + [device-mode-badge.tsx](../../src/components/device-mode-badge.tsx) (corte `>= 1024 px` + señales de puntero + override `Auto / Desktop / Móvil`).
- **Rutas públicas, legales y B2B:**
  - `/empresas` ([empresas.tsx](../../src/routes/empresas.tsx)): Portal Desktop B2B, simulador paramétrico `100–50.000` mayores ([enterprise-demo.ts](../../src/lib/enterprise-demo.ts)), Sandbox `publicSafe` contra `analyze-call` y ejemplo FHIR R4 LOINC.
  - `/consola` ([consola.tsx](../../src/routes/consola.tsx)): Centro de Mando 360° (Cola SLA, Radar Predictivo, Línea Base Vocal, Dossier B2B, Webhook Tester HMAC + anti-SSRF IPv6/DNS Pinning en [webhook-test.ts](../../src/routes/api/console/webhook-test.ts), gate demo `VITE_ENABLE_PUBLIC_DEMO`, atajos `/` y `J`/`K`).
  - `/privacidad` ([privacidad.tsx](../../src/routes/privacidad.tsx)) y `/terminos` ([terminos.tsx](../../src/routes/terminos.tsx)): Divulgación RGPD Art. 6 y 9, subencargados UE, transparencia EU AI Act Art. 50 y aviso no diagnóstico MDR (UE) 2017/745.
  - `/bienvenida`, `/recomendar`, `/admin`: Adaptación dual split desktop y thumb-first móvil; `/bienvenida` respeta `VITE_ENABLE_PUBLIC_DEMO` y `OYE_DEMO_PASSWORD` ([demo-mode.ts](../../src/lib/demo-mode.ts), [demo.functions.ts](../../src/lib/demo.functions.ts)).
- **Rutas autenticadas adaptativas (`Screen`):** `/`, `/llamada`, `/historial`, `/persona` (incluye exportación JSON RGPD Art. 20 vía `export_senior_rgpd_data`), `/avisos`, `/perfil`.

### Backend, Migraciones & Edge Functions (`Supabase lkbplpptjkajtyvcdier`)
| Función Edge | Versión | Contrato | Latencia / Regla Crítica |
|---|---|---|---|
| `analyze-call` | v20 | POST transcripción + turnos | GPT-4o (solo autenticados), `citas_textuales` verificadas, `recuerdo_biografico_nuevo`, guardia negaciones, detector buzón español y parser lineal anti-ReDoS; valida `x-elevenlabs-signature` / `elevenlabs-signature` / `x-webhook-secret` o JWT (`can_care` / `is_console_operator`), con modo stateless acotado en `test-only-*` (`skip_db_write`) |
| `inbound-call-context` | v6 | POST `caller_id` / teléfono | Valida firma webhook ElevenLabs / `x-webhook-secret` o JWT operador; excluye bajas/sin consentimiento RGPD (`consent_revoked_at IS NULL` y `consent_at IS NOT NULL` en reales); resuelve mayor en vivo + últimas 5 llamadas + recurso social del día (`Europe/Madrid`) |
| `mid-call-alert` | v5 | Server Tool en llamada | `< 300 ms`; valida firma webhook ElevenLabs / `x-webhook-secret` o JWT operador; registra alerta `ROJO` + `urgencia_en_curso` + contacto clave (`dry_run` soportado) |
| `sla-watchdog` | v5 | Cron / Consola operador | Requiere `is_console_operator` (aislado por `org_id`/demo) o `x-cron-secret`; recupera llamadas >15 min, bloquea reintentos en `22:00–07:59 Madrid` y soporta rellamada automática Telecross solo si la última llamada sigue en `no_contesta` y tiene consentimiento activo |
| `start-call` | v3 | POST `person_id` (JWT) | Exige Bearer JWT + `can_care(_sid, _uid)`; bloquea/simula cuentas demo (`demo_sandbox`), exige persona activa + consentimiento `consent_at` + E.164 estricto + aislamiento `org_id`, y soporta Make S1 o disparo directo vía `@elevenlabs/elevenlabs-js` ([outbound-call.server.ts](../../src/lib/outbound-call.server.ts)) |

- **Migraciones de endurecimiento y multi-tenancy verificadas en `supabase/migrations/`:**
  - `20261205_rls_rgpd_call_logs_hardening.sql`: cierre `anon` en `call_logs`, columnas de consentimiento RGPD Art. 9, RPCs `export_senior_rgpd_data` / `erase_senior_rgpd_data`, `REVOKE EXECUTE` a `PUBLIC, anon` y optimización `(SELECT auth.uid())`.
  - `20261205_console_multitenant_rpcs.sql`: aislamiento `org_id` / `is_demo` (`operator_org_id()`, `operator_is_demo_scope()`) en las 16 RPCs de la Consola.
  - `20261205_webhook_deliveries_audit_trail.sql`: tabla `public.webhook_deliveries` con RLS multi-tenant y RPCs `console_record_webhook_delivery` / `console_list_webhook_deliveries`.

---

## 2. Release Gate Obligatorio Antes de Cada Despliegue

Todo Pull Request o cambio a `main` debe superar estos controles sin omisiones ni asserts relajados:
1. `npx tsc --noEmit` → **`0` errores totales** (incluyendo `vite.config.ts`).
2. `npm run build` → compilación cliente + servidor Nitro SSR sin errores.
3. `npx vitest run` → suite unitaria y de componentes completa (incluyendo `security-hardening.test.ts` y `production-readiness.test.ts`) ejecutada en verde con cobertura `>= 80%` en lógica nueva de dominio.
4. Revisión de seguridad sobre cambios en `api/`, `supabase/functions/`, migraciones SQL o inputs de usuario (`@security-reviewer` + `@database-reviewer`).
5. Verificación HTTP `200` tras despliegue en Vercel sobre `/`, `/empresas`, `/consola`, `/bienvenida`, `/recomendar`, `/admin`, `/privacidad`, `/terminos` y smoke de rutas protegidas (`/api/console/webhook-test` → `401` sin sesión).

---

## 3. Backlog de Endurecimiento de Ingeniería (Estado Verificado)

1. **`[HECHO]` [P0] Multi-Tenancy estricto por `org_id`:** eliminados `.limit(1)` implícitos sobre `organizations`; todas las RPCs (`console_census_snapshot`, `console_cohort_summary`, `console_volunteers_overview`, etc.) filtran por `operator_org_id()` y `operator_is_demo_scope()` en `20261205_console_multitenant_rpcs.sql`.
2. **`[HECHO]` [P0] Separar entorno Demo vs. Producción:** controlado mediante `VITE_ENABLE_PUBLIC_DEMO` ([demo-mode.ts](../../src/lib/demo-mode.ts)) y `OYE_DEMO_PASSWORD` ([demo.functions.ts](../../src/lib/demo.functions.ts)) en `/consola` y `/bienvenida`.
3. **`[HECHO]` [P1] Alinear CI al 100% verde:** [call-logs.test.tsx](../../src/test/call-logs.test.tsx), [critical-flows.test.tsx](../../src/test/critical-flows.test.tsx) y `vite.config.ts` (`process.env['...']`) resueltos; batería completa de pruebas de flujos críticos, UI, seguridad y readiness en verde + manifiesto PWA instalable ([manifest.webmanifest](../../public/manifest.webmanifest)).
4. **`[HECHO]` [P1] Cobertura E2E Browser & Observabilidad:** suite UI crítica en Vitest ([critical-flows.test.tsx](../../src/test/critical-flows.test.tsx)), suite Playwright real en Google Chrome Mobile `390×844` + Desktop `1440×900` ([e2e/oye-critical.spec.ts](../../e2e/oye-critical.spec.ts)), **Sentry EU (`oye-platform` · `de.sentry.io`)** con `@sentry/tanstackstart-react` + `SENTRY_AUTH_TOKEN` (source maps en Vercel) + Uptime Monitor activo (`/api/health`) y bloqueo RGPD Art. 9 (`dataCollection` + scrubbing en [sentry-privacy.ts](../../src/lib/sentry-privacy.ts), [sentry-privacy.test.ts](../../src/test/sentry-privacy.test.ts)).
5. **`[EN CURSO]` [P1] Automatizar emisión real de Webhook HMAC & SMS/WhatsApp:** `[HECHO]` persistencia auditable multi-tenant (`public.webhook_deliveries` + `console_record_webhook_delivery` / `console_list_webhook_deliveries`), cliente SSR con DNS pinning + `HMAC-SHA256` ([webhook-test.ts](../../src/routes/api/console/webhook-test.ts)) y reintentos con backoff exponencial + presupuesto acotado ([webhook-delivery.server.ts](../../src/lib/webhook-delivery.server.ts)); `[PENDIENTE]` cola persistente en background entre peticiones y disparo productivo de Twilio EEA / SMS / WhatsApp.
