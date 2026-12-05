# Prompts Ejecutivos Maestros de OYE (Sistema Dual: `oye-executive` + `ecc`)

> Copia y pega el **Prompt Supremo** para lanzar un sprint completo de nivel empresa consolidada combinando tus 8 Directores de Departamento (`oye-executive`) con tus 38 especialistas de ingeniería de Everything Claude Code (`ecc`).

---

## 1. PROMPT SUPREMO DE LANZAMIENTO Y DOMINIO DE MERCADO

```text
Actúa como Comité Ejecutivo de OYE coordinando simultáneamente al plugin `oye-executive` y al plugin `ecc`.
Contexto: revisa `company/README.md`, `AGENTS.md` y cada departamento relevante antes de proponer o editar nada. Guarda decisiones arquitectónicas durables en `ecc_ecc-memory`.

Objetivo de esta sesión: ejecutar el Sprint de Preparación Comercial Inbatible de OYE (Fase 0 -> Piloto Real) sin margen de error y sin romper nada en producción (`0 desastres`).

Orden de ejecución estricto por fases:
1. AUDITORÍA PARALELA DE SEGURIDAD Y ARQUITECTURA (solo lectura inicial):
   - Lanza en paralelo `@oye-ciso-compliance`, `@security-reviewer`, `@database-reviewer`, `@oye-cto-architect` y `@oye-clinical-director`.
   - Verifica en Supabase (`get_advisors` + `pg_policies` + Edge Functions), `src/routes/`, `supabase/functions/` y tests qué bloqueadores reales quedan para aceptar datos reales bajo RGPD Art. 9 (políticas `anon` en `call_logs`, firma webhook en Edge Functions, `SECURITY DEFINER`, aislamiento `org_id`, separación demo/producción y páginas legales).

2. PLAN DE EJECUCIÓN CON TDD (`@planner` + `@tdd-guide` + `@oye-cfo-economics`):
   - Antes de editar código, presenta un plan técnico concreto por fases priorizadas (P0 Seguridad -> P1 Multi-tenant & CI -> P2 Comercial & UX), validando que ninguna decisión comprometa la economía unitaria (Opt B <= 8,50 €/mes | Opt C <= 4,55 €/mes) ni el horario de silencio 22:00–07:59 Madrid.

3. IMPLEMENTACIÓN CONTROLADA Y PRUEBAS:
   - Escribe primero tests que fallen (`RED`), implementa la solución mínima limpia (`GREEN`) preservando desktop + móvil automático (`useDeviceMode`), y refactoriza (`@code-simplifier`).
   - Tras los cambios, revisa obligatoriamente con `@react-reviewer`, `@typescript-reviewer`, `@a11y-architect` y `@silent-failure-hunter`.

4. RELEASE GATE Y VERIFICACIÓN EN VIVO (`oye-release-gate`):
   - Ejecuta `npx tsc --noEmit`, `npm run build` y `npx vitest run` completo (informando exactamente resultados reales sin omitir ningún fallo o skip).
   - Comprueba Supabase Advisors y verifica HTTP 200 en Vercel tras el push limpio a `main` (nunca reescribas historia Git publicada).
   - Entrega informe ejecutivo directo indicando qué quedó cerrado, evidencias verificadas y próximos pasos comerciales accionables con `@oye-b2b-deal-desk`.
```

---

## 2. Prompts Especializados por Departamento

### A. Blindaje Total de Seguridad y RGPD (CISO + DB + Backend)
```text
Activa `@oye-ciso-compliance`, `@database-reviewer`, `@security-reviewer` y el skill `security-review` + `postgres-patterns`.
Audita `company/05-seguridad-rgpd-regulatorio/SECURITY-AND-RGPD-BLINDAJE.md` contra Supabase (`lkbplpptjkajtyvcdier`) y el repo actual.
Prepara paso a paso (con tests TDD y migraciones SQL reversibles + validación de firma webhook en `analyze-call`, `inbound-call-context` y `mid-call-alert`) la eliminación de riesgos P0 de RLS, funciones `SECURITY DEFINER` y páginas legales `/privacidad` y `/terminos` para cumplimiento RGPD Art. 9. No modifiques datos demo existentes sin verificar antes su impacto.
```

### B. Paquete de Cierre B2B para Aseguradora / Teleasistencia / Ayuntamiento
```text
Activa `@oye-b2b-deal-desk`, `@oye-cfo-economics` y `@oye-clinical-director` junto al skill `oye-b2b-pilot-packager`.
Cliente objetivo: [NOMBRE DE ASEGURADORA / OPERADOR / AYUNTAMIENTO] con [NÚMERO] mayores/asegurados.
Usa `src/lib/enterprise-demo.ts` y `company/06-comercial-b2b-alianzas/GTM-B2B-PLAYBOOK.md` para generar:
1. Caso de negocio exacto (tramo Opt B/C, ahorro vs. su referencia actual y horas humanas liberadas).
2. Checklist técnico de integración HL7 FHIR R4 (`LOINC 106418-7` / `48545-8`) + webhooks `HMAC-SHA256`.
3. Guion de demo de 12 minutos en `/empresas` y `/consola` + respuesta a sus 5 objeciones probables + propuesta de piloto de 30 días sin hardware.
```

### C. Auditoría Clínica, Voz IA y Experiencia Mayor (Zero-Error UX)
```text
Activa `@oye-clinical-director`, `@healthcare-reviewer`, `@a11y-architect` y `@react-reviewer` con la skill `accessibility` + `healthcare-cdss-patterns`.
Audita los flujos de voz (`analyze-call`, `mid-call-alert`, `inbound-call-context`), la consola `/consola` y las vistas familiares/voluntarios (`/` , `/llamada`, `/historial`, `/persona`) verificando: accesibilidad WCAG 2.2 AA en desktop y móvil, claridad no diagnóstica, guardia ante negaciones clínicas, prevención de alucinaciones en citas y velocidad de triaje SLA.
```

### D. Puesta en Producción Real de Telefonía y Cron (Operaciones)
```text
Activa `@oye-ops-commander`, `@oye-cfo-economics` y la skill `terminal-ops`.
Usando `company/04-operaciones-y-redes/DISPATCH-AND-PARTNERS-OPS.md`, genera el checklist técnico exacto paso a paso para conectar Twilio (enrutamiento EEA + número entrante 24/7 + warm transfer centralita ROJO), ElevenLabs Agents (`inbound-call-context` + `mid-call-alert` + variables dinámicas) y cron automático de llamadas + `sla-watchdog` con `x-cron-secret`, más protocolo de pruebas en seco antes de llamar al primer mayor real.
```

### E. Mejora Continua y Auto-Evolución del Producto con ECC
```text
Ejecuta `/ecc-plan` + skill `verification-loop` y `@oye-ceo-strategist`: analiza las brechas entre `company/01-direccion-estrategia/MASTER-PLAN-18-MESES.md`, las rutas actuales en `src/routes/` y el benchmark de 70 competidores; identifica las 3 mejoras de mayor impacto comercial con menor coste operativo, implementa la #1 con `@tdd-guide`, valida con `@code-reviewer` y documenta el resultado en `ecc_ecc-memory`.
```
