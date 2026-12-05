# OYE · Sistema Operativo Corporativo (Executive OS)

> **Propósito:** Estructurar OYE (`https://demo-pi-rose-73.vercel.app`) como una organización de salud digital y teleasistencia proactiva con estándares de operación de nivel institucional desde el Día 1. Todo dato técnico citado en este directorio procede del código fuente, funciones Edge y auditorías reales de este repositorio; los objetivos comerciales futuros se etiquetan explícitamente como `[OBJETIVO]`, `[MODELO]` o `[PENDIENTE]`.

---

## Mapa Organizacional y Departamentos

| # | Departamento | Director IA (`oye-executive`) | Documento Operativo | Enfoque Principal |
|---|---|---|---|---|
| 01 | **Dirección General & Estrategia** | `oye-ceo-strategist` | [MASTER-PLAN-18-MESES.md](01-direccion-estrategia/MASTER-PLAN-18-MESES.md) | Posicionamiento competitivo vs. 70 programas globales, hitos de escala y gobierno ejecutivo |
| 02 | **Producto e Ingeniería** | `oye-cto-architect` | [ARCHITECTURE-AND-SLAS.md](02-producto-ingenieria/ARCHITECTURE-AND-SLAS.md) | TanStack Start + Vercel, Edge Functions (`analyze-call`, `inbound-call-context`, `mid-call-alert`, `sla-watchdog`), CI y backlog técnico |
| 03 | **Dirección Clínica & Veracidad** | `oye-clinical-director` | [CLINICAL-SAFETY-SOP.md](03-clinica-y-calidad/CLINICAL-SAFETY-SOP.md) | Triaje VERDE/AMARILLO/ROJO, citas verificadas, guardia de negaciones, UCLA-3, GDS-5 y biomarcadores acústico-temporales |
| 04 | **Operaciones, Telefonía & Redes** | `oye-ops-commander` | [DISPATCH-AND-PARTNERS-OPS.md](04-operaciones-y-redes/DISPATCH-AND-PARTNERS-OPS.md) | Turnos en `/consola`, SLA `30m/60m`, radar de barrios, Twilio EEA, ElevenLabs Tools y protocolo «Voy yo» |
| 05 | **Seguridad, RGPD & Regulatorio** | `oye-ciso-compliance` | [SECURITY-AND-RGPD-BLINDAJE.md](05-seguridad-rgpd-regulatorio/SECURITY-AND-RGPD-BLINDAJE.md) | Remediación Supabase RLS/Security Advisor, firmas webhook, GDPR Art. 9, ENS, MDR y EU AI Act |
| 06 | **Comercial B2B & Alianzas** | `oye-b2b-deal-desk` | [GTM-B2B-PLAYBOOK.md](06-comercial-b2b-alianzas/GTM-B2B-PLAYBOOK.md) | Aseguradoras (Sanitas/Mapfre/DKV), Teleasistencia (Tunstall/Atenzia/ILUNION), AAPP y cierre con `/empresas` + HL7 FHIR R4 |
| 07 | **Marketing, Marca & Crecimiento** | `oye-growth-director` | [BRAND-AND-GROWTH-PLAYBOOK.md](07-marketing-crecimiento-comunidad/BRAND-AND-GROWTH-PLAYBOOK.md) | Adquisición dual B2C/B2B, tono empático verificable, bucle viral `/recomendar?ref=` y digest semanal familiar |
| 08 | **Finanzas & Unit Economics** | `oye-cfo-economics` | [UNIT-ECONOMICS-AND-PRICING.md](08-finanzas-unit-economics/UNIT-ECONOMICS-AND-PRICING.md) | Escandallo real de minutos Twilio/ElevenLabs/GPT-4o, Opt B (`8,50 €/mes`) vs. Opt C (`4,55 €/mes`), precios B2B y control de márgenes |
| 00 | **Biblioteca de Prompts Ejecutivos** | — | [PROMPTS-EJECUTIVOS.md](PROMPTS-EJECUTIVOS.md) | Prompt Supremo de Lanzamiento + prompts departamentales listos para usar con ECC y `oye-executive` |

---

## Cadencia Operativa Estándar de Dirección

1. **Diario (`08:30–09:15 CET`) — Control Operativo (`/consola`)**
   - Revisar alertas `ROJO`, `no_contesta` y cola SLA (`>30m`, `>60m`).
   - Confirmar ejecución sin bloqueos de `sla-watchdog` tras la ventana de silencio (`22:00–07:59` `Europe/Madrid`).
2. **Semanal (Viernes `10:00 CET`) — Comité de Producto, Veracidad y Seguridad**
   - Auditar tasa real de Filtro Verde (`~85%` referencia operativa), precisión de citas textuales (`VeracityAuditPanel`) y avisos del Supabase Advisor.
   - Ejecutar la batería técnica (`tsc`, `build`, `vitest`, verificación de rutas en Vercel).
3. **Mensual — Executive Business Review (Dirección, B2B y Finanzas)**
   - Contrastar coste real de minutos Twilio + ElevenLabs frente a tarifas Opt B / Opt C.
   - Revisar embudo de pilotos (`30 días`), tiempos medios de despacho y cobertura territorial por barrio.

---

## Matriz RACI de Decisiones Críticas

| Decisión | Responsable (R) | Aprobador (A) | Consultado (C) | Informado (I) |
|---|---|---|---|---|
| Despliegue de cambios en código / Edge Functions | `oye-cto-architect` | `oye-ciso-compliance` | `oye-clinical-director` | `oye-ceo-strategist` |
| Ajuste de umbrales clínicos (`ROJO`/`AMARILLO`, biomarcadores) | `oye-clinical-director` | `oye-ceo-strategist` | `oye-ops-commander` | `oye-b2b-deal-desk` |
| Alta de cliente B2B / Piloto aseguradora o municipio | `oye-b2b-deal-desk` | `oye-ceo-strategist` | `oye-ciso-compliance`, `oye-cfo-economics` | `oye-ops-commander` |
| Cambio de rutas Twilio / duración objetivo de llamada | `oye-cfo-economics` | `oye-ops-commander` | `oye-cto-architect` | `oye-clinical-director` |
| Publicación de claims públicos comerciales o médicos | `oye-growth-director` | `oye-clinical-director` | `oye-ciso-compliance` | `oye-b2b-deal-desk` |
