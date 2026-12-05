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

### Fase 0 · Blindaje Pre-Mercado (`Días 1–21`) `[EN CURSO]`
- **Gate obligatorio de seguridad:** retirar políticas abiertas `anon` en `call_logs`, exigir firma/secreto en webhooks de ElevenLabs, restringir funciones `SECURITY DEFINER` invocables por `anon`, publicar páginas legales RGPD Art. 9 y activar `Auth Leaked Password Protection`.
- **Gate obligatorio de telefonía:** configurar región **Twilio EEA**, priorizar números fijos frente a móviles internacionales y enlazar `inbound-call-context` + `mid-call-alert` + cron `sla-watchdog` (`x-cron-secret`).
- **Gate de calidad técnico:** resolver 3 aserciones legadas de `src/test/call-logs.test.tsx`, corregir `TS4111` en `vite.config.ts` y desplegar smoke E2E.

### Fase 1 · Primer Piloto Real Controlado (`Meses 1–2`) `[OBJETIVO]`
- **Alcance:** `10–50` personas mayores reales con 1 ONG o ayuntamiento piloto (entorno aislado por `org_id` multi-tenant, separado del entorno demo público).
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
- **No escalar captación paga antes de cerrar Fase 0:** la confianza de aseguradoras se pierde una sola vez ante una brecha RLS o una alucinación médica sin cita verificada.
