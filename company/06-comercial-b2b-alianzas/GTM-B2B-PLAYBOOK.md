# 06 · Comercial B2B, Seguros, Teleasistencia y AAPP

> **Responsable:** `oye-b2b-deal-desk`  
> **Activos de demostración en vivo:** `/empresas` (Simulador ROI + Sandbox GPT-4o + FHIR + Comparativa), `/consola` (Demo 1 clic Ana Torres + Ruta Demo B2B + Dossier Pagador `.md`), `buildFhirR4Bundle` (`LOINC 106418-7` / `48545-8`).

---

## 1. Perfiles de Cliente Ideal (ICP) y Propuesta de Valor

| Segmento ICP | Ejemplos Referencia | Dolor Crítico que OYE Resuelve | Punto de Entrada Comercial |
|---|---|---|---|
| **Aseguradoras de Salud / Decesos** | Sanitas, Mapfre, DKV, Santalucía | Prevención silenciosa en pólizas +65 sin hardware caro ni falsas alarmas; interoperabilidad HIS/FHIR | Paquete preventivo diario + alertas UCLA-3/GDS-5 + Bundles HL7 FHIR R4 |
| **Operadores de Teleasistencia** | Tunstall Televida, Atenzia, ILUNION | Saturación de teleoperadores haciendo llamadas rutinarias de seguimiento (`~85%` sin incidencia) | Filtro Verde IA automatizado + transferencia `ROJO` en `<300 ms` a su central 24h |
| **Ayuntamientos / Diputaciones** | Servicios Sociales, Radars, Madrid/Bcn | Soledad no deseada sin brecha digital ni gasto de €200–€250/hogar en dispositivos | Piloto 30 días 0 € hardware con mapa de cobertura por distrito y prescripción social |
| **ONG y Redes de Voluntariado** | Cruz Roja, Grandes Amigos, SoledadES | Desgaste de voluntarios por llamadas rutinarias y falta de priorización SLA | Cola SLA 30/60m + despacho inteligente al voluntario cercano cuando realmente hace falta |

---

## 2. Guion Ejecutivo de Demo en 4 Actos (12 Minutos)

1. **Minutos 0–3 (`/empresas` — Hero & Simulador ROI):** introducir el tamaño exacto de cartera del comprador (`250` a `25.000+` mayores), comparar contra su coste actual (`24,90 €` teleasistencia / `92 €` monitorización audio / `42 €` operador humano) y descargar la **Propuesta Técnica de Piloto (.md)** con el nombre de su organización.
2. **Minutos 3–6 (`/empresas` — Sandbox Clínico en Directo):** ejecutar los casos *Soledad implícita* y *Negación Segura (Sin Falso ROJO)* en tiempo real para demostrar extracción de biomarcadores, citas verificadas contra transcripción y cero alucinaciones.
3. **Minutos 6–9 (`/consola` — Torre de Control):** entrar en 1 clic (`Entrar como Coordinación ONG`), mostrar Cola SLA + Radar Predictivo `0–100`, gráfica longitudinal UCLA-3/GDS-5 con línea base vocal y despacho de voluntario + prescripción de recurso de barrio.
4. **Minutos 9–12 (`/consola` › `Impacto & FHIR` — Cierre Técnico CTO/CISO):** mostrar Bundle HL7 FHIR R4 real (`LOINC 106418-7`, `48545-8`), prueba de webhook `HMAC-SHA256` con bloqueo anti-SSRF y hoja de ruta de despliegue en 30 días.

---

## 3. Matriz de Objeciones Frecuentes y Respuesta Verificada

- **«Nuestros mayores no saben usar apps ni cargan relojes.»** → *"Por eso OYE exige 0 € de hardware y 0 apps para el mayor: funciona desde cualquier teléfono fijo analógico de hace 30 años."*
- **«¿Y si la IA alucina una emergencia o inventa un recuerdo?»** → *"El motor contrasta cada cita textual y recuerdo biográfico contra el diálogo transcrito real y aplica guardia ante negaciones clínicas antes de emitir alertas."*
- **«Los micrófonos continuos en casa generan rechazo familiar.»** → *"OYE no graba ni escucha el dormitorio 24/7 (a diferencia de sensores continuos de ~92 €/mes): es una llamada amable acordada a su hora, con silencio estricto 22:00–07:59 Madrid."*
- **«¿Cómo conectamos con nuestro HIS o centralita?»** → *"Exportación nativa en HL7 FHIR R4 codificado en LOINC y webhooks firmados en tiempo real con HMAC-SHA256."*
