# 03 · Dirección Clínica y Protocolos de Veracidad

> **Responsable:** `oye-clinical-director`  
> **Marco ético y legal:** OYE ofrece **estimaciones orientativas de acompañamiento preventivo y detección temprana de vulnerabilidad social/funcional**. No sustituye diagnóstico médico, prescripción clínica ni servicios de emergencia 112.

---

## 1. Protocolo de Triaje por Semáforo Clínico

| Nivel | Criterio de Activación | Flujo Automático | SLA Humano Objetivo |
|---|---|---|---|
| **VERDE** | Conversación coherente, buen ánimo o estabilidad sin deterioro significativo | Cierre automático en IA; resumen amigable a familia; actualización longitudinal UCLA-3 / GDS-5 | `0 min` carga operativa (Filtro Verde ~85% ref.) |
| **AMARILLO** | Soledad persistente, duda en medicación, sueño fragmentado, mareo leve o deriva silenciosa de biomarcadores | Apertura de aviso preventivo en `/consola` con cita textual y señales | Despacho / revisión `< 30 min` en horario activo (`[OBJETIVO]`) |
| **ROJO / URGENCIA** | Caída, dolor torácico, disnea/ahogo, desorientación severa o `no_contesta` confirmado tras reintento | `mid-call-alert` en `< 300 ms` si es en vivo; guion de contención; contacto con persona con llave / central 24h | Respuesta inmediata `< 5 min` contacto llave / emergencia; cierre `< 60 min` SLA alerta abierta |

---

## 2. Reglas de Veracidad Sin Alucinaciones (Verificadas en `analyze-call` v15)

Todo informe clínico y familiar debe cumplir estas 4 barreras antes de mostrarse o exportarse:
1. **Contrastación de citas (`citas_textuales`):** cualquier frase atribuida a la persona mayor debe existir literalmente o con coincidencia exacta normalizada sobre el texto real del usuario en la transcripción.
2. **Guardia de memoria biográfica (`recuerdo_biografico_nuevo`):** ningún recuerdo familiar se promueve al expediente persistente si no está respaldado en el diálogo actual (`skip_db_write` activo en pruebas).
3. **Guardia anti-falsos positivos ante negaciones:** expresiones como *"no me duele el pecho ni me he mareado, no me caí"* nunca deben disparar `ROJO` ni alertas de caída/dolor.
4. **Detección de buzón de voz / llamada no válida:** si el turno de usuario corresponde a contestador automático o corte inmediato sin diálogo real (`call_validity`), se clasifica como `no_contesta` y jamás se inventan escalas clínicas.

---

## 3. Biomarcadores Vocales Longitudinales (Sin Hardware Adicional)

A partir de las marcas temporales de ElevenLabs (`time_in_call_secs`) y texto transcrito, `analyze-call` extrae 5 señales longitudinales comparadas frente a la línea base personal del mayor (`computePersonalVocalBaseline`, calibrada a partir de sus primeras 5 llamadas válidas):
1. `latencia_respuesta_seg` (latencia media entre turno agente y respuesta del mayor)
2. `latencia_max_seg` (pico máximo de pausa cognitiva en la llamada)
3. `variabilidad_latencia_seg` (inestabilidad en tiempos de reacción)
4. `velocidad_habla_ppm` (palabras por minuto)
5. `indice_repeticion_tema` + `tendencia_intra_llamada` + `riqueza_lexica_pct`

**Regla de prudencia clínica:** Una desviación vocal aislada por ruido o resfriado puntual no genera alarma clínica aislada; **2 o más señales convergentes** o deriva mantenida elevan el Radar Predictivo `0–100` en `/consola` para revisión preventiva humana.

---

## 4. Auditoría Semanal de Calidad Clínica (`QA Review`)

1. Cada semana, el coordinador clínico o supervisor muestrea un mínimo del **5%** de llamadas `VERDE` y el **100%** de llamadas `ROJO` en la pestaña **Auditoría & Sandbox** (`VeracityAuditPanel`) usando `console_submit_call_qa`.
2. Cualquier discrepancia entre tono real y clasificación se documenta con transcripción anonimizada y se incorpora como **caso de regresión** en `test-only-*` antes de modificar el prompt del agente o `analyze-call`.
