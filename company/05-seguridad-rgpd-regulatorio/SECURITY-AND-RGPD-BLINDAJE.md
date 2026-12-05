# 05 · Seguridad, RGPD y Cumplimiento Regulatorio

> **Responsable:** `oye-ciso-compliance`  
> **Postura actual:** Controles críticos de aplicación y base de datos endurecidos en Fase 0 (`20261205_rls_rgpd_call_logs_hardening.sql`, `20261205_console_multitenant_rpcs.sql`, `20261205_webhook_deliveries_audit_trail.sql`, `HMAC-SHA256` + SSRF IPv6/DNS Pinning, Edge Functions firmadas, rutas y RPCs RGPD Art. 9/17/20, gate `VITE_ENABLE_PUBLIC_DEMO`). Quedan únicamente dos ítems operativos de panel Supabase Advisor y el onboarding legal/Twilio EEA para producción B2B.

---

## 1. Estado de Remediación en Supabase (`lkbplpptjkajtyvcdier` · Fase 0)

| Prioridad | Hallazgo Verificado | Estado | Evidencia / Acción Exacta |
|---|---|---|---|
| **P0** | Políticas abiertas a `anon` en `public.call_logs` | **`[HECHO]`** | `REVOKE ALL ON public.call_logs FROM PUBLIC, anon`, `REVOKE DELETE, TRUNCATE ... FROM authenticated` y políticas `ALTER POLICY` restringidas a `authenticated` + `can_care(person_id::uuid, (SELECT auth.uid()))` (`20261205_rls_rgpd_call_logs_hardening.sql`) |
| **P0** | Edge Functions sin verificación obligatoria de firma/secreto | **`[HECHO]`** | `analyze-call v18`, `inbound-call-context v4` y `mid-call-alert v3` validan `elevenlabs-signature` / `x-elevenlabs-signature` (HMAC-SHA256 + ventana temporal) o `x-webhook-secret` o JWT autorizado (`401`/`403` si falta); `sla-watchdog v3` exige `x-cron-secret` o operador; `start-call v1` exige Bearer JWT + `can_care` |
| **P0** | Funciones `SECURITY DEFINER` invocables por `anon` y race `handle_first_admin` | **`[HECHO]`** | `REVOKE ALL ... FROM PUBLIC, anon` sobre RPCs administrativas/RGPD/webhook y revocación total en triggers internos + neutralización de `handle_first_admin()` (`20261205_rls_rgpd_call_logs_hardening.sql`, `20261205_console_multitenant_rpcs.sql`, `20261205_webhook_deliveries_audit_trail.sql`) |
| **P2** | Performance Advisor: `auth_rls_initplan` | **`[HECHO en SQL]`** | Políticas principales actualizadas a `(SELECT auth.uid())` en `20261205_rls_rgpd_call_logs_hardening.sql` y `20261205_webhook_deliveries_audit_trail.sql` (revalidar Advisor tras aplicar en remoto) |
| **P1** | Security Advisor: `auth_leaked_password_protection` desactivado en Auth | **`[PENDIENTE]`** | Activar verificación contra HaveIBeenPwned en el panel de Supabase Auth |
| **P1** | Security Advisor: extensión `pg_net` instalada en esquema `public` | **`[PENDIENTE]`** | Mover `pg_net` a esquema dedicado (`extensions`) en la instancia Supabase |

---

## 2. Controles Técnicos Implementados y Auditables

- **Webhooks salientes, SSRF IPv6 y DNS Pinning (`src/routes/api/console/webhook-test.ts` & `src/lib/console.ts`):**
  - `validateWebhookTargetUrl` exige HTTPS sin credenciales incrustadas y bloquea `localhost`, `.localhost`, `.local`, `.internal`, `.arpa`, hosts numéricos/hexadecimales (`0x*`), IPv4 privadas/loopback/link-local/CGNAT y rangos **IPv6** completos (`::/128`, `::1`, IPv4-mapped `::ffff:*`, IPv4-compatible, NAT64 `64:ff9b::`, Discard `100::/64`, Teredo/doc `2001::/32`, `2001:db8::/32`, 6to4 `2002::/16`, ULA `fc00::/7`, link-local `fe80::/10`, site-local `fec0::/10`, multicast `ff00::/8`).
  - `webhook-test.ts` resuelve DNS en servidor (`dns.lookup(..., { all: true })`), rechaza si cualquier IP resuelta es privada/reservada y **fija (pinning) la IP validada en el socket `https.request`** para impedir ataques TOCTOU / DNS rebinding. Las cuentas demo (`operator_is_demo_scope`) cortocircuitan sin ejecutar DNS ni tráfico externo.
  - Firma `HMAC-SHA256` (`X-OYE-Signature`, `X-OYE-Timestamp`) y tabla de auditoría multi-tenant `public.webhook_deliveries` (`20261205_webhook_deliveries_audit_trail.sql`).
- **Aislamiento Multi-Tenant `org_id` y Gate Demo (`src/lib/demo-mode.ts` & `src/lib/demo.functions.ts`):**
  - Segregación fail-closed entre datos demo (`is_demo = true`, `org_id IS NULL`) y organizaciones reales (`is_demo = false`, `org_id = operator_org_id()`).
  - Control de exposición pública mediante `VITE_ENABLE_PUBLIC_DEMO` (`false`/`0`/`off`/`no` desactivan credenciales y accesos demo en `/consola`, `/bienvenida` y `demoAccess`) y `OYE_DEMO_PASSWORD`.
- **Protección CSV anti-inyección de fórmulas (`src/lib/console.ts`):** `buildConsoleCsvExport` neutraliza celdas con prefijos `=`, `+`, `-`, `@`, `\t`, `\r` (incluso tras espacios iniciales) y preserva BOM UTF-8 (`\uFEFF`).
- **Sandbox comercial (`/empresas`):** propiedad `publicSafe` que habilita evaluación clínica GPT-4o (`test-only-*` con `skip_db_write`) sin leer ni exponer teléfonos ni contactos reales de pacientes sin sesión.

---

## 3. Marco Legal, RGPD Art. 9 y Regulación Europea

### Controles Implementados en Producto y Base de Datos `[HECHO]`
1. **Rutas legales y transparencia EU AI Act / MDR:** publicadas `/privacidad` ([privacidad.tsx](file:///Users/fedelitma/.gemini/antigravity/scratch/oye-aimpacto/src/routes/privacidad.tsx)) y `/terminos` ([terminos.tsx](file:///Users/fedelitma/.gemini/antigravity/scratch/oye-aimpacto/src/routes/terminos.tsx)) declarando explícitamente el carácter preventivo **no diagnóstico** (no Producto Sanitario bajo MDR UE 2017/745), aviso automatizado Art. 50 AI Act, teléfonos `112 / 061 / 024` y horario silencioso `22:00–07:59 Europe/Madrid`.
2. **Trazabilidad de consentimiento RGPD Art. 9.2(a):** columnas `consent_at`, `consent_by`, `consent_version`, `consent_revoked_at` en `seniors` y `person_links` (`20261205_rls_rgpd_call_logs_hardening.sql`), y confirmación obligatoria de consentimiento previo en importación CSV ([batch-import-modal.tsx](file:///Users/fedelitma/.gemini/antigravity/scratch/oye-aimpacto/src/components/console/batch-import-modal.tsx)).
3. **Portabilidad (Art. 20) y Supresión/Anonimización (Art. 17):**
   - `export_senior_rgpd_data(_senior_id)` implementada en SQL y conectada en `/_authenticated/persona` ([persona.tsx](file:///Users/fedelitma/.gemini/antigravity/scratch/oye-aimpacto/src/routes/_authenticated/persona.tsx)) para descarga estructurada en JSON.
   - `erase_senior_rgpd_data(_senior_id)` implementada en SQL para anonimización en cascada (`seniors`, `senior_care`, `call_logs`, `alerts`, desactivación de `call_schedules`), con bloqueo si existe visita activa o fixture demo protegido.

### Requisitos Externos Previos a Producción B2B `[PENDIENTE LEGAL / ONBOARDING]`
1. **Contratos B2B (DPA) y Subencargados:** formalizar **DPA** con aseguradoras/ayuntamientos/ONG indicando residencia de datos UE (`eu-west-1` Irlanda) y anexos de cero retención/no entrenamiento con OpenAI, ElevenLabs, Vercel y **Twilio EEA** (región EEA pendiente de provisión en telefonía).
2. **Consentimiento vocal en primera toma real y matriz ENS:** activar locución/registro de consentimiento en la primera llamada real de piloto y completar la matriz de cumplimiento **ENS (Esquema Nacional de Seguridad)** para licitaciones municipales/autonómicas en España.
