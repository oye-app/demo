# 05 · Seguridad, RGPD y Cumplimiento Regulatorio

> **Responsable:** `oye-ciso-compliance`  
> **Postura actual:** Controles de aplicación activos (`HMAC-SHA256`, bloqueo anti-SSRF en webhooks, RLS multi-tabla, aislamiento Sandbox `test-only-* / dry_run`). Hallazgos reales pendientes detectados en Supabase Advisor listados abajo para cierre obligatorio en Fase 0.

---

## 1. Remediación Obligatoria Detectada en Supabase (Fase 0 `[PENDIENTE]`)

| Prioridad | Hallazgo Verificado en Proyecto `lkbplpptjkajtyvcdier` | Acción Exacta de Cierre |
|---|---|---|
| **P0** | Políticas heredadas `"Authorized call_logs read"` (`SELECT qual=true`) y `"Make call_logs write"` (`ALL qual=true`) abiertas a `anon` en `public.call_logs` | Migrar Make S1/S3 a `service_role` / secreto de Edge Function y ejecutar `DROP POLICY` sobre ambas políticas abiertas |
| **P0** | Edge Functions `analyze-call`, `inbound-call-context` y `mid-call-alert` tienen `verify_jwt: false` sin validación obligatoria de firma webhook en cabecera | Exigir validación criptográfica `x-elevenlabs-signature` (o secreto compartido rotado en Vault/Secrets) rechazando `401` si falta |
| **P0** | Security Advisor: `27` funciones `SECURITY DEFINER` ejecutables por rol `anon` y `41` por `authenticated` | Auditar y ejecutar `REVOKE EXECUTE ON FUNCTION ... FROM anon, public;` en todas las RPCs administrativas (`console_*`, etc.) |
| **P1** | Security Advisor: `auth_leaked_password_protection` desactivado en Auth | Activar verificación contra HaveIBeenPwned en Supabase Auth |
| **P1** | Security Advisor: extensión `pg_net` instalada en esquema `public` | Mover `pg_net` a esquema dedicado (`extensions`) |
| **P2** | Performance Advisor: `29` avisos `auth_rls_initplan` y `8` `multiple_permissive_policies` | Envolver `auth.uid()` como `(select auth.uid())` y consolidar políticas permisivas redundantes |

---

## 2. Controles Técnicos Ya Implementados y Auditables
- **Webhooks salientes (`src/routes/api/console/webhook-test.ts` & `src/lib/console.ts`):** validación estricta de URL con bloqueo anti-SSRF sobre loopback, IPs privadas RFC1918, link-local y CGNAT + firma `HMAC-SHA256`.
- **Base de datos (`world_class_hardening_and_indexes`):** `search_path = public` fijado en funciones clave, `0` FKs sin índice pendientes, estado de llamadas atascadas auditado.
- **Sandbox comercial (`/empresas`):** propiedad `publicSafe` que habilita evaluación clínica GPT-4o (`test-only-*`) sin leer ni exponer teléfonos ni contactos reales de pacientes sin sesión.

---

## 3. Marco Legal, RGPD Art. 9 y Regulación Europea `[PENDIENTE LEGAL]`

Antes de incorporar pacientes/usuarios reales en producción comercial:
1. **RGPD Art. 9 (Categorías especiales — salud / vulnerabilidad):**
   - Consentimiento informado explícito, fechable y revocable tanto de la persona mayor (grabado/registrado en primera toma) como del familiar o tutor autorizado.
   - Publicar rutas legales visibles (`/privacidad`, `/terminos`, `/aviso-legal`) + flujo de exportación (portabilidad) y supresión (derecho al olvido).
2. **Contratos B2B y Subencargados:**
   - **DPA (Contrato de Encargo de Tratamiento)** firmado con aseguradoras/ayuntamientos/ONG indicando localización de datos UE y lista de subencargados (Supabase, Vercel, OpenAI/LLM con cero retención de entrenamiento, ElevenLabs, Twilio EEA).
3. **EU AI Act & MDR:**
   - Mantener clasificación explícita de **herramienta de acompañamiento preventivo y apoyo operativo no diagnóstico** (reforzado en UI y contratos) mientras no se tramite marcado CE como Producto Sanitario (MDR Clase IIa).
   - Preparar matriz de cumplimiento **ENS (Esquema Nacional de Seguridad)** para licitaciones municipales/autonómicas en España.
