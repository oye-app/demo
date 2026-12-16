# Plan Comercial "Video-First" (Cerrar Ventas Hoy Sin Enseñar la Demo)

> **Objetivo:** Convertir un reel de 10 segundos ([`oye-saas-10s.mp4`]) en **pilotos B2B pagados hoy mismo** por WhatsApp, LinkedIn y email, sin enseñar pantalla ni hacer demos de software: el decisor ve 10 segundos de vídeo y recibe **una llamada real de OYE en su propio móvil** antes de firmar el piloto.

---

## 1. Auditoría rápida del vídeo `oye-saas-10s.mp4` (qué funciona y 2 ajustes antes de enviarlo hoy)

### Lo que vende solo en 10 segundos
- **`00:01` · Gancho claro:** *"La IA llama. El humano acude."* (`ONGs · Fundaciones · Empresas`).
- **`00:02–00:04` · Cero fricción para el mayor:** *"0 € en hardware. Cualquier teléfono fijo. Sin apps · sin brecha digital · sin micrófonos 24/7."* + prueba clínica visual (`UCLA-3: 6/9`, `GDS-5: 2/5`, cita literal verificada).
- **`00:05–00:07` · Dolor B2B resuelto:** priorización en cola (`VERDE`, `AMARILLO · SLA 45m`, `ROJO · < 300 ms · Despachado ✓`).
- **`00:08–00:09` · Cierre ejecutable:** `RGPD UE · HL7 FHIR R4 · Piloto 30 días` → *"Escala el cuidado humano sin saturar tu equipo."*

### 2 correcciones obligatorias antes de mandar mensajes hoy
1. **CTA del segundo `00:08–00:09` (`oye.care/empresas` vs URL real):** ahora mismo la app en producción está en `https://demo-pi-rose-73.vercel.app/empresas`. Si `oye.care` aún no apunta en Vercel (`demo`), cualquiera que teclee `oye.care/empresas` se pierde. **Solución inmediata hoy:** acompaña el vídeo con un CTA directo en el mensaje (*"Responde SÍ y te llama OYE ahora mismo al móvil"*) o enlaza `demo-pi-rose-73.vercel.app/empresas` (o configura el dominio `oye.care` en Vercel).
2. **Transparencia comercial (sin prometer métricas auditadas que aún son de diseño):** en la ficha escrita/propuesta aclara siempre que el vídeo ilustra el flujo operativo (escalado intra-llamada diseñado en `< 300 ms`), y que el objetivo del **Piloto de 30 días** es precisamente medir esas tasas sobre su propia cohorte real.

---

## 2. Oferta Irresistible "Sin Demo" para Cerrar Hoy

En vez de enseñar una web (*"mira nuestra demo"*), vendes **resultado acotado con riesgo cero** respaldado por tus **costes reales medidos**:

- **Consumo real medido en producción:** `103 s` de media (`51,5 min/mes` por mayor) = **`~$4.80` ElevenLabs + `~$0.28` GPT-4o = `~$5.08 USD/mes` de IA**.
  - Con la línea actual (`+1` US internacional, `~$0.18/min` ref Twilio): coste total variable `~$14.35 USD/mes` (~`13,2–13,6 €`) por mayor.
  - Con ruta España `+34` EEE (móvil `$0.0486/min` / fijo `$0.0178/min`): coste total variable **`~$6.00–$7.59 USD/mes` (~`5,50–7,30 €/mayor/mes`)**.

### Estructura de precios para cerrar hoy (3 pasos)

| Fase comercial | Qué entregas | Precio al cliente | Tu coste real aprox. | Margen / Propósito |
|---|---|---|---|---|
| **Gancho de cierre (Día 0)** | **Llamada de prueba real de OYE al móvil del director** (desde tu panel `/admin` → `Llamar`) + vídeo 10s | **0 € (2 minutos)** | `~$0.15` | Sustituye por completo la "demo de software": vive la experiencia en su propio oído. |
| **Piloto Cerrado 30 días** *(15–30 mayores)* | Altas CSV + consentimiento RGPD + llamadas diarias reales + alertas `AMARILLO`/`ROJO` + informe final exportable (`CSV` / `HL7 FHIR R4`) | **`690 €` pago único** *(20 mayores × 30 días)* — o **`990 €` hasta 30 mayores** *(acreditable al contrato anual)* | `~270–410 €` aún usando línea `+1` *(o ~`140–210 €` al activar `+34`)* | **Rentable desde el primer piloto** incluso con la tarifa actual de Twilio `+1`. Con lo que cobra el piloto pagas el alta de Twilio `+34`. |
| **Contrato Recurrente B2B** *(Mes 2+, ruta `+34`)* | Operación diaria completa + SLA + integración webhooks/FHIR | **`11,90 € – 14,90 €/mayor/mes`** *(250+)* · **`9,90 €`** *(2.500+)* | **`~5,50 – 7,30 €/mayor/mes`** *(y `~3,40–5,70 €` en Opt C)* | **~40% a 55% margen bruto real** frente a `24,90 €` teleasistencia o `42–92 €` alternativas. |

---

## 3. Embudo de Cierre en 4 Pasos (Video → Llamada al Móvil → Pago Hoy)

No envíes enlaces para que "curioseen solos". Sigue esta secuencia exacta:

1. **Toque 1 (WhatsApp / LinkedIn DM / Email corto) — SOLO el vídeo de 10s + 3 líneas:**
   - Objetivo: despertar curiosidad en 10 segundos y pedir su número de teléfono para que OYE les llame **hoy**.
2. **Paso 2 (2 minutos) — "Demo por Teléfono, no por Zoom":**
   - Si responden con su móvil o aceptan probarlo: los das de alta en `https://demo-pi-rose-73.vercel.app/admin` → **Personas**, marcas **Confirmar RGPD** de prueba, y pulsas **Llamar**.
   - **Nota operativa importante hoy:** como el número actual conectado en Twilio es `+14634003363`, avísales antes: *"Te va a llamar OYE en 10 segundos desde un número internacional `+1463...` (en el piloto comercial va con `+34` local)"*. Así no lo rechazan pensando que es spam.
3. **Paso 3 (Inmediato tras colgar) — Captura o reenvío del informe generado:**
   - Al terminar la llamada de 90 segundos, en `/llamada` o `/consola` ya queda el triaje real (`UCLA-3`, `GDS-5`, adherencia y cita literal). Le mandas captura por WhatsApp: *"Esto es lo que recibe tu equipo cada mañana sin hacer una sola llamada rutinaria"*.
4. **Paso 4 (Cierre hoy) — Propuesta de 1 página + enlace de pago / factura proforma:**
   - *"Empezamos piloto de 30 días con 20 mayores esta semana por **690 €** (sin hardware, sin permanencia, y si pasáis a contrato mensual lo descontamos de la primera cuota). ¿Me pasas datos fiscales y lista de 20 primeros teléfonos o arrancamos con 10?"*

---

## 4. Mensajes Copy-Paste Listos Para Enviar Hoy

### A. Teleasistencia / Ayuda a Domicilio / Aseguradoras Sénior (LinkedIn / Email)
> **Asunto:** 20 mayores seguidos cada día sin saturar a tus operadores (vídeo 10s)
>
> Hola [Nombre],
>
> Os comparto este vídeo de **10 segundos** sobre cómo estamos automatizando la llamada diaria de seguimiento en mayores desde **cualquier teléfono fijo o móvil (0 € en hardware)** y filtrando el ~80–85% sin incidencia para que vuestro equipo humano actúe solo en avisos reales.
>
> *[Adjuntar `oye-saas-10s.mp4`]*
>
> Sin reuniones ni demos largas: si me pasas un móvil de prueba, **hago que nuestra IA te llame hoy mismo 90 segundos** y ves el informe clínico que genera al colgar. ¿Lo probamos?

### B. Ayuntamientos / Fundaciones / Residencias (WhatsApp / Email directo)
> Hola [Nombre], mira este vídeo de **10 segundos**.
> *[Adjuntar `oye-saas-10s.mp4`]*
> No requiere instalar apps ni relojes en casa del mayor: funciona por llamada diaria normal y prioriza a quién tiene que llamar o visitar vuestro equipo hoy (`RGPD UE`).
>
> Si quieres probarlo sin ver presentaciones, dime a qué teléfono quieres que te llame OYE durante 1 minuto ahora y luego te enseño si encaja hacer un **piloto de 30 días con 20 mayores por 690 €**.

### C. Objeciones rápidas sin abrir la demo
- **"Mándame acceso para trastear / ver la plataforma."** → *"Mejor aún y más rápido: la plataforma por dentro son solo alertas y fichas como las del segundo 6 del vídeo. Lo que decide si tus mayores la aceptan es cómo suena la voz al teléfono. Dime tu número, te llama 1 minuto ahora y si te convence te abro acceso como coordinador en 2 minutos."*
- **"¿Por qué `690 €` el piloto?"** → *"Incluye las 600 llamadas diarias del mes con IA + telefonía, configuración de vuestra organización aislada, carga CSV + RGPD e informe final de impacto. Si continuáis en mes 2, esos 690 € se descuentan."*
- **"¿Qué pasa con el `+1` si llamamos hoy?"** → *"Hoy la línea de pruebas sale desde `+1` para demostraciones inmediatas; para el despliegue de vuestro piloto de 30 días activamos numeración española `+34` con el propio arranque."*

---

## 5. Plan de Ejecución de Hoy (Checklist de 3 horas para cerrar la 1ª venta)

1. **Minutos 0–20:** Revisa el CTA del vídeo (o fija en el pie del post/mensaje tu WhatsApp directo + enlace real `demo-pi-rose-73.vercel.app/empresas`). Configura Stripe Link / transferencia rápida por **`690 €` (Piloto 20 mayores · 30 días)**.
2. **Minutos 20–90:** Envía el vídeo + mensaje A/B a **25 decisores directos** (directores de operaciones de teleasistencia, responsables de innovación/salud sénior en aseguradoras, gerentes de residencias/SAD locales y contactos ya abiertos vía Isabel).
3. **Cada respuesta "sí, llámame":** Abre `/admin` → **Personas** → crea ficha con su móvil + **Confirmar RGPD** → pulsa **Llamar** *(avísale antes de que entra desde `+1463...`)*.
4. **Cierre en caliente:** Nada más colgar, mándale captura del informe real de su propia llamada + hoja/factura de piloto **690 €**.
