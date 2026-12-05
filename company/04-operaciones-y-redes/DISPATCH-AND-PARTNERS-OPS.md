# 04 · Operaciones, Telefonía y Redes Vecinales

> **Responsable:** `oye-ops-commander`  
> **Herramientas centrales:** `/consola` (Torre de Control SLA, Agenda Hoy, Radar de Barrio), `sla-watchdog`, ElevenLabs Conversational AI y Twilio EEA.

---

## 1. SOP Diario de Coordinación en `/consola`

### Turno Mañana (`08:30–10:30 CET`)
1. Abrir `/consola` → **Torre de Control** (atajo tecla `1`, filtro `Prioritarios`).
2. Resolver primero casos `ROJO` y `no_contesta`:
   - Verificar **Contacto con llave** (`key_contact_name`, `key_contact_phone`) en la ficha lateral.
   - Si procede visita física, despachar al voluntario mejor puntuado en barrio mediante ranking automático de `DispatchPanel` (`rankVolunteersForSenior`).
3. Revisar pestaña **Agenda Hoy** (tecla `2`): confirmar que no existan llamadas vencidas (`overdue`) ni personas con pausa indefinida sin fecha de retorno.
4. Ejecutar **Watchdog SLA** cuando corresponda para auditar llamadas atascadas (`>15 min`) o ventanas de espera (`>30m` / `>60m`).

### Regla Inquebrantable de Horario de Silencio
- `sla-watchdog` bloquea cualquier reintento saliente automatizado entre **`22:00` y `07:59` (`Europe/Madrid`)**.
- Ningún operador ni campaña programada puede disparar llamadas salientes automatizadas en horario nocturno; en esa franja solo funciona la **línea entrante 24/7** si el mayor llama voluntariamente (`inbound-call-context`).

---

## 2. Desiertos de Cobertura y Prescripción Social

- En **Voluntarios & Barrio** (`4`), revisar semanalmente el bloque **Desiertos de Cobertura**: cualquier barrio con ratio crítico de mayores por voluntario disponible activa campaña de captación local (`/recomendar?tipo=voluntario`).
- Mantener actualizado el catálogo `community_resources` por distrito y día de la semana para que `inbound-call-context` y las llamadas salientes propongan planes reales compatibles con el estado de ánimo del mayor.

---

## 3. Checklist de Integración Externa de Voz (Pendiente de Cierre Pre-Piloto `[PENDIENTE]`)

1. **Twilio (España / UE):**
   - Activar enrutamiento **EEA (Espacio Económico Europeo)** y priorizar teléfonos fijos frente a móviles internacionales.
   - Vincular número geográfico/900 entrante hacia ElevenLabs para soporte 24/7 por `Caller ID`.
   - Configurar transferencia asistida (*warm transfer*) hacia centralita partner 24/7 para alertas `ROJO`.
2. **ElevenLabs Agents:**
   - Registrar webhook entrante → `POST /functions/v1/inbound-call-context`.
   - Registrar *Server Tool* en vivo → `POST /functions/v1/mid-call-alert` (protocolo `< 300 ms`).
   - Mapear variables en prompt: `life_memories`, `pending_followups`, `neighborhood_plan`, `clinical_focus_mode`, `recurso_barrio_hoy`.
3. **Orquestación & Notificaciones:**
   - Programar cron cada `5–15 min` con cabecera `x-cron-secret` hacia `sla-watchdog` y disparador horario hacia el endpoint de agenda diaria.
   - Conectar WhatsApp Business / SMS real para alertas automáticas a voluntarios «Voy yo», contactos con llave y resumen dominical a familiares.
