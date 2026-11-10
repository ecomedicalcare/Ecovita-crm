# Kit visual y *shell* (fase 0)

Todo lo que da al CRM su aspecto y su comportamiento común. Se migra en tres rondas. Ningún módulo se migra con estilos
propios: usa estas piezas. Origen: repo `carcopilator`.

## Estrategia de paridad
- **CSS tal cual:** las hojas del CRM se copian sin cambios de reglas, con las mismas clases (`.ck-*`, `.crm-sh*`, variables
  `--ck-*` y de `variables.css`), repartidas en archivos de ≤300 líneas en `apps/web/src/kit/estilos/`. Así el aspecto es
  idéntico por construcción.
- **JS → componentes React** que generan **el mismo HTML** y repiten el comportamiento (animaciones, teclado, Esc, foco,
  reducir movimiento).
- Modo oscuro con el mismo mecanismo: `data-theme="dark"` en `<html>`.

## Ronda kit-1 · tokens + `crm-kit` ✅

### Tokens — `assets/css/core/variables.css`
- [x] Variables de `:root` (sidebar, fases, notificaciones, colores, grises, tipografía, espaciado, bordes, sombras, z-index, tablas, formularios, botones)
- [x] Tema oscuro `[data-theme="dark"]`
- [x] Tokens modernos (glass, neumorfismo, sombras flotantes, aurora) claro y oscuro

### Tema — `assets/js/theme-toggle.js`
- [x] Claves `user-theme-preference` y `user-theme-manual` en localStorage (mismas que el CRM)
- [x] Inicial: manual → respeta; si no, después de las 18:00 → oscuro; si no, guardado o el del sistema
- [x] Cambio manual (`toggle`), sincronía entre pestañas, cambio del sistema si no es manual
- [x] Revisión cada minuto: ≥18:00 → oscuro; antes de las 6:00 → claro (si no es manual)
- [x] Evento `themechange`

### CSS — `assets/css/components/crm-kit.css` (§1–§14)
- [x] §1 variables · §2 base y botones (`ck-btn` primary/ghost/soft/ok/warn/danger/danger-ghost, sm/lg, busy; `ck-iconbtn`; `ck-sec`; `ck-card`; `ck-live`)
- [x] §3 pulso (`ck-pulse`, `ck-big`, `ck-facts`, `ck-meter`, `ck-legend`, `ck-chartbox`)
- [x] §4 pestañas (`ck-tabs`) · §5 filtros (`ck-search`, `ck-input/select/textarea`, `ck-kbd`, `ck-chips`)
- [x] §6 tabla → tarjetas (`ck-tablecard`, `ck-table`, `ck-row`, `ck-rec`, `ck-tag`, `ck-ring`, `ck-skel`, `ck-empty`, container queries)
- [x] §7 paginación · §8 panel lateral (`ck-drawer`, `ck-kv`) · §9 modal y formularios (`ck-modal`, `ck-grid`, `ck-field`, `ck-switch`, `ck-seg`, `ck-menu`)
- [x] §10 autocompletar · §11 avisos (`ck-toast`, `ck-swal`) · §12 animaciones · §13 responsive · §14 pestañas elásticas (`ck-goo`) · impresión · reducir movimiento

### JS — `assets/js/crm-kit.js` (`window.CK`)
- [x] Formato: `esc` (React ya escapa), `nf`, `money`, `parseDT`, `fecha`, `fechaHora`, `corta`, `hace`, `debounce`, `iniciales`, `REDUCIDO`
- [x] `api` → reemplazado por `lib/api.ts` (JWT); mismo manejo de errores en español
- [x] `toast(tipo, msg, {accion, ms})`: tipos ok/error/info/live/warn, íconos, botón de acción, cerrar, 7 s error / 4,2 s resto
- [x] `confirmar(...)`: SweetAlert2 11 con `ck-swal` (Cancelar, foco en cancelar, botones invertidos)
- [x] `countUp(el, n, dec)`: 750 ms, easing cúbico, sin animación con reducir movimiento
- [x] Pila de capas: Esc cierra la de arriba (salvo SweetAlert abierto); bloqueo de scroll de la página
- [x] `Panel(id)`: abrir/cerrar, overlay, foco en `[data-autofocus]` o primer `ck-iconbtn`, devuelve el foco, `onClose`
- [x] `Modal(id)`: abrir/cerrar, clic fuera (solo si el mousedown fue fuera), `antesDeCerrar`, `[data-ck-close]`, devuelve el foco
- [x] `Tabs(nav)`: píldora elástica 560 ms, `--tc-act`, teclado ←/→/Inicio/Fin, `is-plain` sin indicador, se re-mide al cambiar tamaño
- [x] `pager(nav, info, d, onGo)`: «Mostrando a–b de n», primera/última/±1, «…», anterior/siguiente
- [x] `ac(input, box, opt)`: mínimo 2 letras, 250 ms, ↑ ↓ Enter Esc, clic, vacío opcional, descarta respuestas viejas
- [x] `menu(btn, items)`: posición junto al botón sin salirse, acompaña al scroll, Esc devuelve el foco, ↑ ↓, separador `-`, enlaces, `danger`
- [x] `Goo(bar, opt)`: pastilla líquida con filtro SVG, gotas, gota que «busca» al pasar el mouse/foco, estirado con rebote, revelado circular de paneles, `url`, `contar`, `alerta`, `fijar`, `is-plain` sin filtro
- [x] `gooFiltro(id)`: filtro SVG metaball
- [x] `skel`, `vacio`, `errorFila` (con Reintentar)
- [x] `chartTxt` (color de texto de gráficos según tema)

### Indicador de scroll — `crm-modern.js › scrollHint`
- [x] Bordes que se desvanecen con flechas, rueda → horizontal, `revelar(tab)`, empujón único por sesión (`crmShNudge`), CSS `.crm-sh*`

## Ronda kit-2 · `crm-modern`, validaciones y estilos globales ✅
- [x] Íconos: tabla `EMOJIS` (146) copiada; `<IconoEmoji e="📅">` = `CrmModern.emoji` (si no está, deja el emoji)
- [x] `<i data-lucide>` en HTML que llega como texto → `hidratarIconos(raiz)` / `useHidratarIconos` (mismas clases y atributos)
- [x] Brillo que sigue al cursor (`data-crm-glow-group`) → `<GrupoGlow>`: --mx/--my por hijo, 1 vez por cuadro, solo mouse fino y sin «reducir movimiento»
- [x] Ilustraciones de estado vacío → `<Ilustracion nombre="empty-calendar|empty-chart">`, copiadas con `tools/extraer-iconos.mjs` (mismo SVG, comprobado)
- [x] Tema de Chart.js (`colores`, `conAlfa`, degradado `crmGradient`, re-aplicado al cambiar de tema) → `aplicarTemaChart(Chart)`
- [x] Hojas globales de `main.css` copiadas tal cual con `tools/copiar-css.mjs` (comprobadas idénticas): `reset`, `animations`, `content`, `buttons`, `forms`, `modals`, `badges`, `dropdowns`, `sweetalert`, `utilities/responsive`, `utilities/responsive-fixes`, `utilities/helpers`, `modern`, y `crm-fx` (después de crm-kit, como en las páginas)
- [x] `validaciones.js`: validadores puros en `packages/shared` (`validarEmail`, `validarTelefono`, `validarNoVacio`, `validarLongitudMinima/Maxima`, `validarSoloLetras`, `validarFechaFutura`, `validarFortalezaContrasena`); comportamiento automático de todos los campos → `<Entrada>` (correo/teléfono en vivo, mismo aspecto `.error-input` + `.error-mensaje`) y `<AreaTexto maxLength>` («N caracteres restantes», rojo bajo 50)
- [x] `admin.js`: `diasHasta` y `formatearFecha` en `kit/formato.ts`

### Reparto de lo que no es global
- Validadores de formularios concretos (`validarFormularioCita`, `validarFormularioLogin`, `validarCambioContrasena`, `validarMensajeRecordatorio`) → se migran con Agenda, Login y Perfil, usando los validadores compartidos.
- Hojas de `main.css` propias de un módulo (`citas`, `calendar`, `dashboard`, `modal-crear-cita`, `modal-calendar-day`, `gestionar-usuarios`, `papelera-*`, `ver-logs`, `ver-papelera-logs`, `perfil`, `pacientes`, `historia-clinica`, `certificados`, `medicos`) → con su módulo.
- Hojas del marco (`layout`, `sidebar`, `sidebar-responsive`, `header`, `footer`, `shell-glass`, `layout-guard`) → kit-3.

### `admin.js`: sin uso en el CRM actual (verificado con búsqueda en todo el repo)
- `#exportBtn/#exportDropdown`: ninguna página los tiene. `tr[data-fecha]`: ninguna tabla (Configuración usa `div[data-fecha]`, no le afecta).
  `.notification`: ninguna página. `copiarAlPortapapeles`: `usuarios.js` tiene la suya. `filtrarTabla`/`#buscarRapido`,
  `confirmarAccion`, `mostrarMensaje`: solo `estadisticas.js`, que ninguna página carga. → No se migran.
- `history.replaceState` al cargar (evita reenviar formularios POST al recargar): no aplica en la SPA (no hay POST de página).

### Cómo se verificó la kit-2
- CSS: cada hoja unida es idéntica al original (`tools/copiar-css.mjs` falla si no). Ilustraciones: mismo SVG que el original.
- Playwright (celular/escritorio, claro/oscuro): sin ancho de más ni errores; correo y teléfono inválidos muestran su
  mensaje al salir del campo; contador «40 caracteres restantes» con 80/120; Enter envía el login.

## Ronda kit-3 · *shell*
- [ ] `includes/crm-shell.php` (menú: grupos, permisos, palabras clave de búsqueda)
- [ ] `includes/sidebar.php` + `shell-glass.css` (barra lateral, colapsada, roadmap, usuario)
- [ ] `includes/header-crm.php` + `header.css` (encabezado, buscador, tema, notificaciones, perfil)
- [ ] `includes/footer.php` + `footer.css`
- [ ] `crm-nav.js`: píldora del menú, `scrollSutil`, precarga de enlaces, barra de progreso, atajos de teclado

## Cómo se verificó la kit-1
- `variables.css` y `crm-kit.css`: las partes de `apps/web/src/kit/estilos/` unidas son **idénticas byte a byte** al
  original (`diff`).
- Íconos: el mismo diccionario del CRM (`ICONOS` + `ALIAS`, 431 íconos), copiado con `tools/extraer-iconos.mjs`.
- Página `/kit` (solo superadmin) con todas las piezas, probada con Playwright en celular, tablet y escritorio, claro y
  oscuro: sin ancho de más ni errores; autocompletar con teclado, menú ⋯ (Esc lo cierra), paginación, modal (Esc,
  bloqueo de scroll), panel, los cinco tipos de aviso y confirmación con foco en «Cancelar».

## Convenciones que salen del kit
- **Capa `crm`:** todo el CSS del CRM va en `@layer crm` (entre el reset de Tailwind y sus utilidades). Sin la capa, el
  CSS del CRM (sin capa) anulaba cualquier utilidad de Tailwind y rompía los espaciados.
- **Ningún `ck-btn` con `type="submit"`:** `content.css` pinta de azul todo `button[type=submit]` (por eso el CRM no lo usa).
  El envío se hace con `formulario.requestSubmit()` y Enter (ver `PaginaLogin.tsx`).
- **Campos:** correo, teléfono y textos con límite usan `<Entrada>` / `<AreaTexto>` para tener la validación del CRM.

## Diferencias aceptadas
- `CK.api` no se migra: la API nueva usa JWT (`lib/api.ts`), con el mismo estilo de mensajes de error.
- `CK.esc` no hace falta: React escapa el texto.
- `<Icono>` usa el diccionario del CRM en lugar de cargar Lucide completo (mismos SVG, mucho menos peso).
- SweetAlert se descarga la primera vez que se pide una confirmación (no pesa en la carga inicial).
