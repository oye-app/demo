# OYE Design System (`DESIGN.md`)

Sistema visual oficial de **OYE** ("La IA llama. El humano acude."), diseñado para dos realidades de uso complementarias:
1. **Acompañamiento familiar y voluntariado** (móvil y desktop): calma clínica, tipografía altamente legible (`Plus Jakarta Sans`), botones amplios de 1 acción principal por pantalla y estados semánticos inequívocos.
2. **Consola B2B ONG & Portal Empresas** (desktop): densidad ejecutiva escaneable, cifras tabulares (`tabular-nums`), colas SLA transparentes y cumplimiento visible.

---

## 1. Principios de Dirección Estética

- **Calma luminosa sobre frialdad clínica**: base hielo (`oklch(0.97 0.015 240)`) con tarjetas blancas puras (`#fff`) y azul real (`oklch(0.52 0.16 252)`), evitando gradientes genéricos morados o tarjetas decorativas anidadas sin propósito.
- **Un nivel de alerta, un color semántico**:
  - `VERDE` (`--success` / `emerald-700+` en texto): bienestar confirmado.
  - `AMARILLO` (`--warning` / `amber-800` sobre `amber-50`): compañía recomendada o seguimiento cercano.
  - `ROJO` (`--destructive`): alerta prioritaria o emergencia en curso (siempre acompañada de texto explícito, icono y callout `112` / `024`, nunca solo color).
- **Jerarquía de botones única** (`src/components/oye.tsx`): `primary` (acción principal `h-14 rounded-2xl`), `success` (cierra flujo), `ghost` (secundaria), `quiet` (terciaria) y `danger` (destructiva con confirmación previa).

---

## 2. Tipografía, Ritmo y Números

- **Fuente principal**: `Plus Jakarta Sans` con suavizado `-webkit-font-smoothing: antialiased`.
- **Títulos y párrafos cortos**: `text-wrap: balance` en `h1–h4` y `text-wrap: pretty` en descripciones cortas para evitar líneas huérfanas.
- **Números dinámicos**: contadores de espera SLA, porcentajes de bienestar, puntuaciones `UCLA-3 / GDS-5` y métricas financieras usan `tabular-nums` para evitar saltos horizontales.
- **Legibilidad mínima**: contraste WCAG 2.2 AA (`>= 4.5:1` en texto normal usando `--muted-foreground: oklch(0.41 0.045 255)`).

---

## 3. Interacción, Radios y Movimiento

- **Radios concéntricos**: si una tarjeta exterior usa `rounded-3xl` (`1.75rem`) o `rounded-2xl` (`1.25rem`) con padding `p-3`/`p-4`, los elementos interiores usan `rounded-xl`/`rounded-2xl` para mantener coherencia óptica.
- **Áreas táctiles (WCAG 2.2 SC 2.5.8)**: todo botón, tab o selector interactivo mantiene un área mínima de `24×24px` (y objetivo `40–44px` en flujos principales de familia y voluntariado).
- **Transiciones explícitas**: prohibido `transition-all` y `will-change: all`; especificar siempre las propiedades animadas (`transform`, `opacity`, `width`, `background-color`, `border-color`, `box-shadow`).
- **Movimiento reducido (`prefers-reduced-motion: reduce`)**: `src/styles.css` suprime animaciones continuas (`animate-ring`, `animate-pulse`, `animate-ping`) y escalados bruscos cuando el usuario activa reducción de movimiento en su dispositivo.

---

## 4. Estados Obligatorios en Toda Vista

Toda ruta o tarjeta interactiva debe contemplar de forma explícita:
- `Loading`: skeleton estructural o indicador `role="status"` accesible (evitar texto plano aislado).
- `Empty`: explicación clara + siguiente acción útil.
- `Error`: motivo comprensible y botón de reintento.
- `Permission` / `Emergency`: límites claros de acceso o banner `role="alert"` de alto contraste.
