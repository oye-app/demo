# Checklist de Arranque de Piloto Real (10 minutos)

Este documento reúne los **únicos pasos externos de panel** necesarios para activar llamadas reales con una organización piloto (ONG, residencia o ayuntamiento) sobre la infraestructura ya desplegada.

---

## 1. Desplegar el código y base de datos (ya completado)
- App web SSR y API (`/api/start-call`, `/api/public/jobs/llamadas`, `/api/pilot-readiness`, `/admin`, `/consola`) en `https://demo-pi-rose-73.vercel.app`.
- Edge Functions activas en Supabase (`lkbplpptjkajtyvcdier`):
  - `analyze-call` **v20**
  - `inbound-call-context` **v6**
  - `mid-call-alert` **v5**
  - `sla-watchdog` **v5**
  - `start-call` **v3**
- RLS multi-tenant de organizaciones, coordinadores y corrección de supresión RGPD Art. 17 (`20261212_pilot_org_onboarding.sql`, `20261212_rgpd_erase_fix_and_orgs_revoke.sql`).

---

## 2. Promocionar el primer Administrador real (una sola vez)
Por seguridad (`handle_first_admin` neutralizado), el primer usuario administrador debe darse de alta explícitamente en SQL tras registrarse en `/admin`:

1. Regístrate con tu correo real en `https://demo-pi-rose-73.vercel.app/admin`.
2. Ejecuta en **Supabase SQL Editor** (sustituyendo el email):
```sql
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::public.app_role
FROM auth.users
WHERE email = 'tu-correo@ejemplo.com'
ON CONFLICT DO NOTHING;
```
3. Recarga `/admin` → ya verás el **Checklist Pre-Piloto (Producción)** en la pestaña **Resumen**, **Organizaciones piloto** y **Acceso de coordinación** en **Ajustes**.

---

## 3. Crear la Organización Piloto y su Coordinador
1. En `/admin` → **Ajustes** → **Organizaciones piloto** → **Nueva organización** (ej. *"Piloto Fundación X"*, distrito, teléfono y correo).
2. Pide al coordinador de la entidad que se registre en `/bienvenida` con perfil **ONG / Entidad** (`persona = 'ong'`).
3. En `/admin` → **Ajustes** → **Acceso de coordinación**, selecciona su organización destino y pulsa **Autorizar**.
4. Importa el censo inicial por CSV en `/consola` (confirmando el check RGPD Art. 9.2(a)) o añádelos en `/admin` → **Personas** (los números españoles de 9 dígitos se normalizan automáticamente a `+34...`).

---

## 4. Variables de entorno y secretos externos

### Vercel (`oye-app` Production env vars)
- `ELEVENLABS_API_KEY` (clave real de ElevenLabs; ya probada en local)
- `ELEVENLABS_DIRECT_CALL=true` (para disparar llamadas reales sin depender de Make S1)
- `SUPABASE_SERVICE_ROLE_KEY` (service role de `lkbplpptjkajtyvcdier`)
- `LOVABLE_CRON_SECRET` (secreto aleatorio para autenticar `/api/public/jobs/llamadas`)
- `VITE_ENABLE_PUBLIC_DEMO=true` (o `false` si se quiere desactivar el login demo en producción)
- Opcional si se sigue usando Make: `MAKE_START_CALL_URL`, `CALL_LOGS_WEBHOOK_SECRET`

### Supabase (`Edge Function Secrets`)
- `ELEVENLABS_API_KEY`
- `OPENAI_API_KEY`
- `CRON_SECRET` (mismo valor que `SLA_WATCHDOG_CRON_SECRET` en GitHub)
- `ELEVENLABS_WEBHOOK_SECRET` / `CALL_LOGS_WEBHOOK_SECRET`
- Opcional urgencias webhook: `MAKE_EMERGENCY_WEBHOOK_URL`

### Cron automático (copiar [pilot-scheduler.github-workflow.yml](./pilot-scheduler.github-workflow.yml) a `.github/workflows/pilot-scheduler.yml` en GitHub o usar cron externo cada 15 min)
- `LOVABLE_CRON_SECRET` (igual que en Vercel)
- `SLA_WATCHDOG_CRON_SECRET` (igual que `CRON_SECRET` en Supabase)

---

## 5. Telefonía Twilio + ElevenLabs (Producción España / UE)
1. **Número español (`+34`) en Twilio EEA:**
   - Actualmente el número conectado en ElevenLabs (`phnum_8601m5513kqqe0a94d58jtyn2bzd`) es estadounidense (`+14634003363`). Para evitar rechazos de llamadas entrantes en mayores españoles y habilitar costes Opt B, da de alta el Regulatory Bundle español en Twilio, compra un número geográfico `+34` y vincúlalo en ElevenLabs (`ELEVENLABS_PHONE_NUMBER_ID`).
2. **Webhook Entrante 24/7 en ElevenLabs (`agent_4201m54gasp6fq2sh0ar3endww5m`):**
   - Activar `Conversation initiation client data webhook` apuntando a:
     `POST https://lkbplpptjkajtyvcdier.supabase.co/functions/v1/inbound-call-context`
   - Cabecera: `x-webhook-secret: <ELEVENLABS_WEBHOOK_SECRET>`
3. **Server Tool Intra-Llamada `< 300 ms` (recomendado directo):**
   - URL: `POST https://lkbplpptjkajtyvcdier.supabase.co/functions/v1/mid-call-alert`
   - Cabecera: `x-webhook-secret: <ELEVENLABS_WEBHOOK_SECRET>`
4. **DPA y Seguridad Auth:**
   - Firmar DPA con la entidad piloto (anexos OpenAI, ElevenLabs, Vercel `dub1`, Supabase `eu-west-1`, Twilio EEA).
   - Al pasar a plan Pro de Supabase, activar **Leaked Password Protection (HaveIBeenPwned)** en Authentication → Providers / Security.
