# 02 · Producto e Ingeniería (CTO Runbook & SLAs)

> **Responsable:** `oye-cto-architect`  
> **Stack productivo verificado:** TanStack Start + React 19 + TypeScript estricto + Tailwind CSS v4 + Vercel SSR/Nitro (`https://demo-pi-rose-73.vercel.app`) + Supabase PostgreSQL / Auth / Realtime / Edge Functions (Deno).

---

## 1. Topología Técnica Verificada

### Frontend Web (Detección Automática Desktop / Móvil)
- **Detector universal:** [device-mode.tsx](file:///Users/fedelitma/.gemini/antigravity/scratch/oye-aimpacto/src/lib/device-mode.tsx) + [device-mode-badge.tsx](file:///Users/fedelitma/.gemini/antigravity/scratch/oye-aimpacto/src/components/device-mode-badge.tsx) (corte `>= 1024 px` + señales de puntero + override `Auto / Desktop / Móvil`).
- **Rutas públicas y B2B:**
  - `/empresas` ([empresas.tsx](file:///Users/fedelitma/.gemini/antigravity/scratch/oye-aimpacto/src/routes/empresas.tsx)): Portal Desktop B2B, simulador paramétrico `100–50.000` mayores ([enterprise-demo.ts](file:///Users/fedelitma/.gemini/antigravity/scratch/oye-aimpacto/src/lib/enterprise-demo.ts)), Sandbox `publicSafe` contra `analyze-call` y ejemplo FHIR R4 LOINC.
  - `/consola` ([consola.tsx](file:///Users/fedelitma/.gemini/antigravity/scratch/oye-aimpacto/src/routes/consola.tsx)): Centro de Mando 360° (Cola SLA, Radar Predictivo, Línea Base Vocal, Dossier B2B, Webhook Tester HMAC+anti-SSRF, atajos `/` y `J`/`K`).
  - `/bienvenida`, `/recomendar`, `/admin`: Adaptación dual split desktop y thumb-first móvil.
- **Rutas autenticadas adaptativas (`Screen`):** `/`, `/llamada`, `/historial`, `/persona`, `/avisos`, `/perfil`.

### Backend & Edge Functions Activas (`Supabase lkbplpptjkajtyvcdier`)
| Función Edge | Versión | Contrato | Latencia / Regla Crítica |
|---|---|---|---|
| `analyze-call` | v15 | POST transcripción + turnos | GPT-4o, `citas_textuales` verificadas, `recuerdo_biografico_nuevo`, guardia negaciones, `skip_db_write` en `test-only-*` |
| `inbound-call-context` | v2 | POST `caller_id` / teléfono | Resuelve mayor en vivo + últimas 5 llamadas + recurso social del día (`Europe/Madrid`) |
| `mid-call-alert` | v1 | Server Tool en llamada | `< 300 ms` registro de alerta `ROJO` + `urgencia_en_curso` + contacto clave (`dry_run` soportado) |
| `sla-watchdog` | v1 | Cron / Consola operador | Requiere `is_console_operator` o `x-cron-secret`; recupera llamadas >15 min y bloquea reintentos en `22:00–07:59 Madrid` |

---

## 2. Release Gate Obligatorio Antes de Cada Despliegue

Todo Pull Request o cambio a `main` debe superar estos controles sin omisiones ni asserts relajados:
1. `npx tsc --noEmit` → **`0` errores en `src/`** (y objetivo Fase 0: `0` errores totales resolviendo `vite.config.ts`).
2. `npm run build` → compilación cliente + servidor Nitro SSR sin errores.
3. `npx vitest run` → suite unitaria y de componentes ejecutada completa con cobertura `>= 80%` en lógica nueva de dominio.
4. Revisión de seguridad sobre cambios en `api/`, `supabase/functions/`, migraciones SQL o inputs de usuario (`@security-reviewer` + `@database-reviewer`).
5. Verificación HTTP `200` tras despliegue en Vercel sobre `/`, `/empresas`, `/consola`, `/bienvenida`, `/recomendar`, `/admin` y smoke de rutas protegidas (`/api/console/webhook-test` → `401` sin sesión).

---

## 3. Backlog Inmediato de Endurecimiento de Ingeniería (Prioridad P0/P1)

1. **[P0] Multi-Tenancy estricto por `org_id`:** eliminar `.limit(1)` implícitos sobre `organizations` y filtrar todas las RPCs (`console_census_snapshot`, `console_cohort_summary`, `console_volunteers_overview`) por la organización autorizada del operador.
2. **[P0] Separar entorno Demo vs. Producción:** controlar mediante variable de entorno explícita (`VITE_ENABLE_PUBLIC_DEMO`) si aparecen botones de acceso directo demo (`ong@demo.oye.app`, etc.) en `/consola` y `/bienvenida`.
3. **[P1] Alinear CI al 100% verde:** actualizar los textos esperados obsoletos en [call-logs.test.tsx](file:///Users/fedelitma/.gemini/antigravity/scratch/oye-aimpacto/src/test/call-logs.test.tsx) (`Llamando a Carmen...`, título `ROJO` y disclaimer único/múltiple) y corregir acceso por índice en `vite.config.ts` (`process.env['...']`).
4. **[P1] Cobertura E2E Playwright & Observabilidad:** añadir pruebas E2E de flujos críticos (login coordinador, filtro cola SLA, simulador `/empresas`) e integrar captura de errores y alertas operativas de producción (Sentry + logs de Edge Functions).
5. **[P1] Automatizar emisión real de Webhook HMAC & SMS/WhatsApp:** pasar de prueba manual en `Impacto & FHIR` a cola asíncrona con reintentos exponenciales y registro de entrega auditable por alerta.
