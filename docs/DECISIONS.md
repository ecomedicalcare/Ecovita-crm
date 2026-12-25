# Decisiones · Lo que ya se decidió

> Para no discutir lo mismo cada semana, ni con la IA. Todas son de Carlos; la regla completa está en `CLAUDE.md` o en
> el documento que se cita. Las de cada módulo están en su ficha (`docs/modulos/<clave>.md`).

## 001 · PostgreSQL en lugar de MySQL · nov-2026
- Elegimos: PostgreSQL 16 con esquemas por área (`docs/postgres/plan.md`).
- Descartamos: seguir con el MySQL del CRM (sin esquemas ni transacciones fiables).
- Cuesta: copiar los datos y mantener la lectura del MySQL solo para /migracion.

## 002 · Ecognia no se relaciona con el CRM PHP · 7-dic-2026
- Elegimos: lo que falte se diseña desde cero aquí; el PHP no es referencia de nada.
- Descartamos: portar funciones, diseño o impresos del PHP.
- Cuesta: diseñar y aprobar cada cosa de nuevo.

## 003 · Ecognia limpio · 9-dic-2026
- Elegimos: del CRM viejo solo la ficha de cada paciente; ninguna conexión con él (`plan-ecognia-limpio.md`).
- Cuesta: el historial viejo queda fuera; vaciado de producción solo con respaldo y confirmación escrita.

## 004 · Tailwind v4 + shadcn/ui y un solo kit · 1-dic-2026
- Elegimos: tokens en `estilos/tokens*.css`, piezas del kit, cero CSS nuevo en módulos (`plan-css-propio.md`).
- Descartamos: CSS propio por módulo.

## 005 · Tailwind al pasar por un módulo · 19-dic-2026
- Elegimos: cada ronda migra el CSS viejo de lo que toca; rondas twm-* para el resto (`plan-tailwind-modulos.md`).
- Descartamos: una revisión automática nueva en el CI («solo la regla»).

## 006 · Interfaz por módulo en fases M0–M7 · 9-dic-2026
- Elegimos: `plan-ui-por-modulo.md` manda en el orden; un PR por módulo.

## 007 · Identidad Ecognia · 8-dic-2026
- Elegimos: paleta Ecognia por defecto, letra del sistema, red neuronal como símbolo, sin «ECOMEDICC» ni ECG
  (`marca-ecognia.md`).

## 008 · Gráficas con Chart.js y vista 2D · 3D · 28-nov y 11-dic-2026
- Elegimos: Chart.js por `kit/graficas`; barras y calor con `Alternar` 2D·3D y burbuja. Descartamos: Recharts.

## 009 · Espaciado 8/16/24 y guardian · 10-dic-2026
- Elegimos: `reglas-espaciado.md`; `guardian-espaciado` antes de cerrar cada ronda de interfaz.

## 010 · Login propio con JWT · nov-2026
- Elegimos: access en memoria + refresh rotativo en cookie httpOnly; hashes compatibles con PHP.
- Descartamos: servicios de login de terceros como base (Google/Microsoft solo como opción, login-3).

## 011 · Sin servicios de terceros para la cédula · 8-dic-2026
- Elegimos: solo convenio con la JCE (`plan-jce.md`). Descartamos: APIs que venden consultas (Ley 172-13).

## 012 · Un informe clínico no se entrega sin factura cobrada o cubierta · 7-dic-2026
- `plan-finanzas.md` (fin-13).

## 013 · Lo firmado queda fijo (PACS) · 19-dic-2026
- Elegimos: versiones inmutables con QR por versión, lado marcado y bitácora (pacs-m1, D1–D8).

## 014 · Envío completo de imágenes con tope de 20 MB · 19-dic-2026
- Elegimos: collages, todas o solo el informe; si pasa de 20 MB, enlace seguro; DICOM nunca adjunto (pacs-e1).

## 015 · Máximo 300 líneas por archivo · nov-2026
- Elegimos: dividir por responsabilidad; `limite-lineas` en el CI.

## 016 · Hojas de librerías en la capa base · 21-dic-2026
- Elegimos: el CSS de librerías (Quill) entra con `@import … layer(base)` para que las utilidades y el tema del kit
  le ganen; sin capa, cualquier hoja externa gana a todo Tailwind (twm-pacs-b).

## 017 · El informe de PACS se escribe en TipTap · 21-dic-2026
- Elegimos: una sola hoja TipTap con los 4 títulos fijos (esquema estricto) y campos como nodos; se sigue guardando
  en 4 secciones (sin migración) y lo guardado por Quill se convierte al abrir. Quill sale del todo en inf-3.

## 018 · Los equipos de imágenes entran por un puente en la clínica · 22-dic-2026
- Elegimos (Carlos, D1–D8 y N1–N4 de `docs/plan-pacs-equipos.md`): un mini PC con Orthanc recibe el DICOM, guarda el
  original y manda a Ecognia la imagen ya en PNG, solo con conexiones de salida y una clave revocable (SmarterASP no
  escucha DICOM). Se une por número de estudio **e** ID del paciente; lo dudoso va a una bandeja (P0).

## 019 · El médico atiende en Consultorio, en una sola página · 24-dic-2026
- Elegimos: un módulo aparte, «Consultorio», con la consulta en una página: ficha, consulta e historial juntos.
- Descartamos: la versión de 3 pasos, que oculta lo ya escrito al pasar de uno a otro.
- Cuesta: una página más larga en el celular; las consultas siguen guardándose en Historia clínica.

## 020 · Los documentos se emiten dentro de la consulta · 25-dic-2026
- Elegimos: abrir las mismas ventanas de Recetas y Certificados sobre la consulta; licencia y constancia van incluidas, sin
  cobro aparte; recetar de nuevo un medicamento reemplaza al anterior.
- Descartamos: formularios propios del Consultorio, que habría que mantener dos veces.
- Cuesta: el médico necesita también los permisos de Recetas y de Certificados.

## 021 · El panel del médico solo trae lo suyo · 25-dic-2026
- Elegimos: seis tarjetas propias filtradas en la API por el médico de la sesión; nada del centro, ni en el modo reunión.
- Descartamos: esconder en la pantalla los bloques del centro, porque sus datos seguirían llegando al equipo.
- Cuesta: el médico que también administra necesita otra vista fijada en Gestionar usuario.

## 022 · El superadmin otorga las tarjetas del panel · 25-dic-2026
- Elegimos: tres capas (permisos, tarjetas otorgadas, «Mi panel»). Lo marcado en un usuario pisa lo de su perfil, y lo que no
  está otorgado no se consulta ni viaja al equipo.
- Descartamos: un permiso `puede_*` por tarjeta, que duplicaría los que ya deciden los datos.
- Cuesta: para dar una tarjeta a alguien pueden hacer falta dos pasos, el permiso y la tarjeta.

## Qué falta por reforzar
1. Las decisiones estaban repartidas en `CLAUDE.md`, el traspaso (más de 1 400 líneas) y 94 documentos: este archivo
   las junta, pero **las de cada módulo** siguen solo en su ficha. Agregar aquí cada decisión nueva al aprobarla.
2. Algunas fechas son aproximadas («nov-2026»); confirmarlas con el historial de git si se necesitan exactas.
