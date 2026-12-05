# 08 · Finanzas, Unit Economics y Pricing B2B

> **Responsable:** `oye-cfo-economics`  
> **Fuente técnica única:** [console.ts](file:///Users/fedelitma/.gemini/antigravity/scratch/oye-aimpacto/src/lib/console.ts#L579-L600) (`computeCohortUnitEconomics`) y [enterprise-demo.ts](file:///Users/fedelitma/.gemini/antigravity/scratch/oye-aimpacto/src/lib/enterprise-demo.ts) (`simulateEnterpriseCohort`). *Nota: Los precios comerciales B2B/B2C propuestos se etiquetan como `[MODELO COMERCIAL]`.*

---

## 1. Coste Unitario Verificado por Mayor / Mes (`75 min/mes` = 30 llamadas × 2,5 min)

| Escenario de Arquitectura | Telefonía (Twilio España) | Voz IA + Análisis GPT-4o + Orquestación | Coste Infra Total / Mayor / Mes | Margen Bruto vs. `13,80 €/mes` (`0,46 €/día`) |
|---|---|---|---|---|
| **Opción A · Sin Optimizar** *(Móvil ruta internacional)* | `$0,1800/min` (~$13,50/mes) | ~$6,45 + orquestación | **~18,50 – 19,00 €/mes** *(media 18,75 € en código)* | **-34% (PÉRDIDA NETA)** |
| **Opción B · Optimizada EEE** *(Estándar Piloto `< 2.500`)* | Fijo `$0,0178/min` · Móvil EEE `$0,0486/min` | ElevenLabs + GPT-4o + Supabase | **~7,40 – 9,60 €/mes** *(media **8,50 €** en código)* | **+30% a +46% Margen Bruto** |
| **Opción C · Escala SIP** *(Flotas `>= 2.500` mayores)* | Trunk SIP español/UE (`~0,80–1,80 €`) | Motor voz eficiente + llamadas `90s` adaptativas en racha Verde | **~3,40 – 5,70 €/mes** *(media **4,55 €** en código)* | **+59% a +75% Margen Bruto** |

---

## 2. Política de Tarifas Comerciales `[MODELO COMERCIAL]`

| Plan / Segmento | Volumen Referencia | Tarifa Sugerida `[MODELO]` | Justificación de Valor vs. Benchmark |
|---|---|---|---|
| **Piloto Municipal / ONG (30–90 días)** | `50 – 500` mayores | `13,80 € – 16,50 €/mayor/mes` *(0,46–0,55 €/día)* + setup piloto acotado | Entre un 33% y un 45% inferior a teleasistencia clásica (`24,90 €/mes`) sin hardware inicial |
| **Teleasistencia Co-Pilot B2B** | `2.500+` mayores | `9,90 € – 12,50 €/mayor/mes` *(tramo Opt C)* | Libera `~85%` de llamadas rutinarias humanas (`~5,1 h/mes` ahorradas por mayor) manteniendo >55% margen bruto |
| **Aseguradora Salud Sénior + FHIR** | `5.000 – 25.000+` asegurados | `8,90 € – 11,90 €/asegurado/mes` | Frente a `~92 €/mes` de sensores audio pasivos (`Sensi.ai`), con HL7 FHIR R4 y biomarcadores diarios |
| **B2C Familias Privadas** *(Fase posterior)* | `1` familiar | `19,90 € – 24,90 €/mes` | Competitivo directo frente a `Durcal` / `Movistar TeCuida` (`24,90 €/mes`) sin pagar `199 €` de reloj |

---

## 3. Reglas Financieras de Protección de Margen (No Negociables)
1. **Ningún piloto comercial se activa sin enrutamiento Twilio EEA confirmado.**
2. **Duración adaptativa en días `VERDE` consecutivos:** tras `>= 5` llamadas consecutivas en `VERDE` estables, orientar la conversación a `~90 segundos` manteniendo calidez y preguntas clave (ahorra hasta ~35% en minutos de voz).
3. **Presupuesto de alertas por sobrecoste:** monitorizar ratio de minutos reales por mayor cada semana antes de ampliar cualquier cohorte por encima de `100` usuarios activos.
