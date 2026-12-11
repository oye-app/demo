# 01 · Dirección General y Plan Maestro a 18 Meses

> **Responsable:** `oye-ceo-strategist`  
> **Principio rector:** Ningún competidor global une hoy en un único flujo **voz telefónica universal con hardware 0 € + verificación literal anti-alucinaciones + escalado intra-llamada `< 300 ms` + biomarcadores vocales longitudinales + cierre vecinal con SLA + HL7 FHIR R4**.

---

## 1. Posicionamiento Estratégico Insuperable

| Dimensión | Alternativas del Mercado (Referencia Benchmark) | Ventaja Estructural de OYE |
|---|---|---|
| **Accesibilidad en el hogar** | Wearables (`Durcal` 199 € + 19,90–24,90 €/mes), Robots (`ElliQ` $249,99 + $59,99/mes), Audio pasivo 24/7 (`Sensi.ai` ~$100/mes) | **0 € en hardware.** Opera sobre cualquier teléfono fijo analógico o móvil sin apps, cargadores ni micrófonos ambientales |
| **Profundidad clínica diaria** | IVR básico (`IAmFine`), llamadas episódicas (`Tucuvi`), notas manuales (`Telecross`) | Cribado diario continuo UCLA-3 + GDS-5 + adherencia + **5 biomarcadores acústico-temporales** sobre la voz natural |
| **Escalado en tiempo real** | Detección post-llamada o botón manual | `mid-call-alert` en `< 300 ms` durante la propia conversación + guion de contención inmediata |
| **Cierre físico humano** | Solo notificación a familia o central pura | **Doble red:** Torre de Control SLA (`/consola`), radar de desiertos de barrio, voluntarios verificados «Voy yo» y central 24/7 |
| **Coste de infraestructura** | ~18,50–19,00 €/mes sin optimizar (ruta internacional) | **~8,50 €/mes** (Opt B EEE) → **~4,55 €/mes** (Opt C SIP/Voz optimizada desde `>= 2.500` mayores) |

---

## 2. Hoja de Ruta por Fases (Ejecución Realista Sin Marginar Seguridad)

### Fase 0 · Blindaje Pre-Mercado (`Días 1–21`) `[EN CURSO — Cierre Técnico Completado / Pendiente Infra Externa]`
- **Gate obligatorio de seguridad:**
  - `[HECHO]` Retiradas políticas/privilegios abiertos `anon` en `public.call_logs` (`REVOKE ALL ... FROM PUBLIC, anon`), revocado `EXECUTE` a `PUBLIC, anon` en RPCs `SECURITY DEFINER` y triggers internos, y neutralizado `handle_first_admin()` (`20261205_rls_rgpd_call_logs_hardening.sql`).
  - `[HECHO]` Aislamiento multi-tenant estricto por `org_id` (`20261205_console_multitenant_rpcs.sql`) y gate explícito de entorno demo pública (`VITE_ENABLE_PUBLIC_DEMO` + `OYE_DEMO_PASSWORD`).
  - `[HECHO]` Firma HMAC / secreto verificada en Edge Functions (`analyze-call v18`, `inbound-call-context v4`, `mid-call-alert v3`, `sla-watchdog v3`, `start-call v1`), blindaje SSRF IPv6 + DNS Pinning (`webhook-test.ts`) y tabla de auditoría `webhook_deliveries` (`20261205_webhook_deliveries_audit_trail.sql`).
  - `[HECHO]` Publicadas rutas legales RGPD Art. 9 (`/privacidad`, `/terminos`), columnas de consentimiento explícito y RPCs de portabilidad/supresión (`export_senior_rgpd_data`, `erase_senior_rgpd_data`).
  - `[HECHO]` Movida la extensión `pg_net` fuera de `public` al esquema `extensions` (`0014_extension_in_public` resuelto en vivo) y consolidadas las 7 políticas RLS múltiples (`0006_multiple_permissive_policies` → `0` warnings).
  - `[BLOQUEADO PLAN FREE]` Activar `Auth Leaked Password Protection` (HaveIBeenPwned) en Supabase Auth requiere plan Pro de Supabase.
- **Gate obligatorio de telefonía:**
  - `[HECHO]` Edge Functions desplegadas y activas en Supabase (`analyze-call v20` con detección de buzón español y parser lineal anti-ReDoS, `inbound-call-context v5` con exclusión RGPD, `mid-call-alert v5`, `sla-watchdog v4` con fallback ElevenLabs, `start-call v2`) + lanzador compartido ([outbound-call.server.ts](../../src/lib/outbound-call.server.ts)) y SDK `@elevenlabs/elevenlabs-js` unificado en `/api/start-call`, `startCall` UI y el scheduler diario `/api/public/jobs/llamadas` + onboarding multi-tenant en `/admin` y [PILOT-LAUNCH-RUNBOOK.md](../02-producto-ingenieria/PILOT-LAUNCH-RUNBOOK.md).
  - `[PENDIENTE]` Dar de alta número español `+34` en **Twilio EEA** (actualmente `+1` US en ElevenLabs), promocionar primer usuario `admin` en `user_roles`, cargar secretos cron (`LOVABLE_CRON_SECRET`, `CRON_SECRET`) y activar `inbound-call-context` en el panel de ElevenLabs.
- **Gate de calidad técnico:**
  - `[HECHO]` Resueltas las aserciones de `src/test/call-logs.test.tsx`, corregido `TS4111` en `vite.config.ts` y añadida batería de seguridad y readiness (`security-hardening.test.ts`, `production-readiness.test.ts`).
  - `[HECHO]` Suite smoke E2E real en Google Chrome (`playwright.config.ts` / `e2e/oye-critical.spec.ts` para Desktop y Móvil) + monitor de uptime y alertas en **Sentry EU (`oye-platform`)**.

### Fase 1 · Primer Piloto Real Controlado (`Meses 1–2`) `[OBJETIVO]`
- **Alcance:** `10–50` personas mayores reales con 1 ONG o ayuntamiento piloto sobre el entorno multi-tenant aislado por `org_id` (aislamiento ya implementado en `20261205_console_multitenant_rpcs.sql`; onboarding B2B y telefonía Twilio EEA `[PENDIENTE]`).
- **Criterios de éxito medibles del piloto:**
  1. Tasa de contacto efectivo diario + funcionamiento verificable de reintento `no_contesta`.
  2. `0` incidentes de seguridad/RGPD y `100%` cumplimiento de horario de silencio `22:00–07:59` (`Europe/Madrid`).
  3. Auditoría médica/humana de falsos positivos `ROJO` y coherencia de citas textuales.
  4. Coste unitario real observado dentro del rango Opt B (`~7,40–9,60 €/mayor/mes`).

### Fase 2 · Escala Regional: Teleasistencia y Aseguradoras (`Meses 3–9`) `[OBJETIVO]`
- **Alcance:** Contratos piloto B2B de `250` a `2.500+` asegurados/usuarios con integración **HL7 FHIR R4 + HMAC-SHA256** hacia centralita/HIS y transferencia en vivo (`warm transfer`) a central 24/7.
- Activación automática de arquitectura **Opt C** (trunking SIP directo + duración adaptativa a `90s` tras `5` días `VERDE` estables).

### Fase 3 · Líder Ibérico y Expansión LatAm (`Meses 10–18`) `[OBJETIVO]`
- Paquetes lingüísticos y prosodia regional (España peninsular, catalán/gallego/euskera, Cono Sur y México/Andino).
- Canal B2B2C reembolsado por pólizas sénior y convenios autonómicos de cuidados / SoledadES 2026–2030.

---

## 3. Reglas de Gobierno para Dirección
- **Nunca vender demo como métrica histórica:** toda proyección económica mostrada en `/empresas` se etiqueta explícitamente como simulador paramétrico hasta cerrar datos auditados del Piloto Fase 1.
- **No escalar captación paga antes de cerrar los pendientes externos de Fase 0 (Twilio EEA, DPA B2B y `Auth Leaked Password Protection`):** la confianza de aseguradoras se pierde una sola vez ante una brecha operativa o una alucinación médica sin cita verificada.
