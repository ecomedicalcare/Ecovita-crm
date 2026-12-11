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
- [x] §10 autocompletar · §11 avisos (`toast()` sobre Sonner desde ui-4b, `confirmar()`) · §12 animaciones · §13 responsive · §14 pestañas elásticas (`ck-goo`) · impresión · reducir movimiento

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
- Hojas del marco (`layout`, `sidebar`, `sidebar-responsive`, `header`, `footer`, `shell-glass`, `shell-v2`, `layout-guard`) → kit-3.

### `admin.js`: sin uso en el CRM actual (verificado con búsqueda en todo el repo)
- `#exportBtn/#exportDropdown`: ninguna página los tiene. `tr[data-fecha]`: ninguna tabla (Configuración usa `div[data-fecha]`, no le afecta).
  `.notification`: ninguna página. `copiarAlPortapapeles`: `usuarios.js` tiene la suya. `filtrarTabla`/`#buscarRapido`,
  `confirmarAccion`, `mostrarMensaje`: solo `estadisticas.js`, que ninguna página carga. → No se migran.
- `history.replaceState` al cargar (evita reenviar formularios POST al recargar): no aplica en la SPA (no hay POST de página).

### Cómo se verificó la kit-2
- CSS: cada hoja unida es idéntica al original (`tools/copiar-css.mjs` falla si no). Ilustraciones: mismo SVG que el original.
- Playwright (celular/escritorio, claro/oscuro): sin ancho de más ni errores; correo y teléfono inválidos muestran su
  mensaje al salir del campo; contador «40 caracteres restantes» con 80/120; Enter envía el login.

## Ronda kit-3 · marco (sidebar, header, footer, navegación) — en curso
Se divide en tres partes. Origen actualizado a la **Ronda 62** del CRM.

### kit-3a · permisos y menú ✅
- [x] Catálogo de permisos (126), alias, herencia y áreas → `tools/extraer-permisos.mjs` (ejecuta `includes/permisos_catalogo.php`)
- [x] Reglas de `tienePermiso()` (superadmin, alias, herencia, Gestión de usuarios solo superadmin) en `packages/shared`, usadas por API y web
- [x] Catálogo de módulos y menú lateral (35 módulos, 6 secciones, submenús, fases, palabras de búsqueda) → `tools/extraer-menu.mjs` (ejecuta `includes/crm-shell.php`)
- [x] Imágenes del CRM desde su dirección pública: `urlCrm()` (comprobado: `https://ecomedicc.do/images/logo.png` responde 200)

### kit-3b · barra lateral ✅
Código: `apps/web/src/marco/` (una pieza por archivo) y `apps/api/src/modulos/marco/` → `GET /api/marco`.
- [x] CSS tal cual, en el orden de `main.css`: `core/layout.css`, `sidebar.css`, `sidebar-responsive.css` (`kit/estilos/marco-base/`, después de `reset.css`) y `shell-glass.css`, `shell-v2.css`, `core/layout-guard.css` (`kit/estilos/marco-vidrio/`, al final de main.css, antes de crm-kit.css). Copiados con `tools/copiar-css.mjs` (idénticos byte a byte).
- [x] `includes/sidebar.php` → `barra/BarraLateral.tsx` + `Marca`, `Navegacion`, `Seccion`, `ItemMenu`, `Roadmap` y la fila de cuenta (ver «Experiencia»): mismas clases, IDs y anclas `data-tour`. Marca con logos claro/oscuro, abierto/colapsado, inicial + nombre comercial + RNC (logos desde el CRM público con `urlCrm`). Grupos y submenús desde el catálogo extraído (`SECCIONES_MENU`), «Sin acceso» con candado, F2/F3, secciones Gestión/Configuración ocultas sin permiso, etiqueta `ls` dentro del submenú («Calendario»).
- [x] `obtenerDatosClinicaSidebar()` → `modulos/marco/clinica.ts` (mismos valores por defecto, cadena de respaldo de logos, caché 10 min).
- [x] `obtenerContadoresSidebar()` → `modulos/marco/contadores.ts` (las mismas consultas, 0 si falta una tabla o columna, consulta de respaldo de «sin cobrar», papelera unificada, tareas «tuyas» por usuario, caché 5 min) y `$sbBadge` → `marco/insignias.ts` (tonos danger/warn/info/muted, textos de ayuda, 99+).
- [x] `obtenerFotoPerfilUsuarioActual()` → `admin_users.foto_perfil`; si no carga, las iniciales (con tildes bien).
- [x] `sidebar.js` completo: fijado/colapsado (`sidebarPinned` / `sidebarCollapsed`), panel en celular con capa, Esc y deslizar a la izquierda, grupos colapsables (`navGroup_<grupo>`, nunca esconde el de la página actual), favoritos (`crmFavoritos`, máximo 6, aviso), indicador deslizante del ítem activo, tooltip con contador en el menú colapsado, flyout de submenús con teclado, teclado ↑ ↓ Inicio Fin, vista previa de «Sin acceso» y fases (`notifIntereses`), barra del roadmap animada.
- [x] Parte del menú de `crm-nav.js`: píldora que sigue al mouse, scroll sin barra (`kit/useScrollSutil.ts`, reutilizable), botón y panel de atajos, G + letra, `[` y `?`, `html.crm-sin-anim` hasta terminar de cargar.
- [x] Script de antes de pintar → `marco/prepintado.ts` (`data-shell="v2"`, `data-pal`, `data-side`, `data-density`, `data-container`, `data-current`, `data-motion`, `data-glass` desde `crmPrefs`, y la capa `.crm-bg-flow`). El tema lo sigue aplicando `iniciarTema()`.
- [x] «Nueva cita»: abre el modal de la Agenda cuando esté migrada (`marco/nuevaCita.ts`); mientras, lleva a la Agenda.
- [x] Kit: `IconoLucide` (la forma `<svg class="lucide lucide-x …">` que deja crm-modern.js con `<i data-lucide>`, para que el CSS copiado aplique igual).

Diferencias aceptadas (kit-3b):
- Un módulo del menú que todavía no se migró abre `/<slug>` y muestra «todavía está en el CRM actual» con el botón para abrirlo allá (respeta su permiso). Al migrarlo, toma esa misma ruta.
- Los contadores se vuelven a pedir cada 5 minutos (en el CRM se recalculan al cargar cada página, con la misma caché de 5 min).
- `debugSidebar()`, `resetSidebar()` y `setSidebarState()` (funciones de consola del CRM) no se migran: no las usa ninguna pantalla.
- Los avatares por rol (`images/avatar-<rol>.png`) no existen en el servidor del CRM (404) y allá la función termina en '': aquí se devuelve '' directamente.
- El botón `#sidebarPin` vive en el header; hasta kit-3c hay un encabezado provisional con solo ese botón.
- El aviso de tareas de la Agenda (`tareas-aviso.js`) y Eco (`eco.php`) los incluía sidebar.php, pero van con sus módulos (Agenda/Tareas y Eco).

### kit-3c · encabezado, pie, navegación y «Personalizar» ✅
Código: `apps/web/src/marco/encabezado/`, `marco/Pie.tsx`, `marco/progreso.ts`; API `GET/PUT /api/preferencias`.
- [x] CSS tal cual en el orden de `main.css`: `header.css` (después de `animations.css`) y `footer.css` (después de `content.css`).
- [x] `includes/header-crm.php` → `Encabezado.tsx`: #sidebarPin, breadcrumb (grupo) y título del módulo; header fijo con vidrio al bajar (`html.crm-hdr-stuck`); corriente de luz (`.crm-flow`).
- [x] Buscador / paleta (`Buscador.tsx`): sin acentos ni mayúsculas, resaltado, Recientes (`crm_modulos_recientes`), acciones rápidas (nueva cita, tema, fijar menú, atajos, cerrar sesión), módulos «Próximamente» con aviso, ↑ ↓ Enter Esc, Ctrl/⌘ K y «/» (si la página no tiene su buscador), lupa en celular.
- [x] Clima (Open-Meteo según la ubicación, cada 15 min) y reloj analógico (`Ambiente.tsx`).
- [x] Notificaciones (`Notificaciones.tsx`): los mismos avisos armados con los contadores, Todas/Citas/Clínico/Sistema, leídas en `sessionStorage` «notif_leidas», badge, «Ver toda la actividad» con `puede_ver_logs`.
- [x] Interruptor de tema con aviso «Modo oscuro/claro activado» (onThemeChange).
- [x] Menú de usuario: rehecho desde cero en «Experiencia» (burbuja compacta), con las mismas opciones y permisos.
- [x] «Personalizar» (`Personalizar.tsx` + `usePreferencias.ts`) = `crm-prefs.js`: tema, paletas, Clásico marino, sidebar, densidad, contenedor, efectos, restablecer; foco atrapado, Esc. Se guarda en **la misma tabla `usuario_preferencias`** (`/api/preferencias`, lista blanca de `crm-prefs.php`, `sql/002`), con copia en `crmPrefs` para aplicarla antes de pintar. Lo que cada usuario elige vale en el CRM y en Ecovita.
- [x] `includes/footer.php` → `Pie.tsx`: marca real (`crmClinica`: logo, nombre, eslogan, RNC, teléfono, correo), versión `v3.0`, En línea, Sistema (según permisos) / Soporte / Legal, Ctrl/⌘ K, cerrar sesión y «volver arriba».
- [x] Resto de `crm-nav.js`: barra de progreso al navegar (en el header; el ítem del menú se llena) y corriente en header y pie.

Diseño normalizado al kit (kit-3c):
- Las pestañas del panel de notificaciones (pastillas propias del CRM) son `PestanasGoo`.

Diferencias aceptadas (kit-3c):
- Los avisos de sesión del pie del CRM (`mensaje_exito`, `mensaje_error`, enlaces de WhatsApp) vienen de formularios PHP que recargan la página; en Ecovita cada módulo usa `toast()` del kit al terminar la acción.
- La precarga de enlaces (Speculation Rules) no aplica: todas las pantallas se bajan una sola vez al entrar (ver «Experiencia»).
- Lucide desde unpkg y `lucide.createIcons()` no hacen falta: todos los íconos salen del diccionario del CRM.

### Experiencia · carga única, aparición sutil y cuenta compacta ✅ (pedido de Carlos, propio de Ecovita)
- [x] **Carga única:** al entrar al sistema, `precargarModulos()` (`modulos/registro.ts`, llamado desde `Marco`) baja en
  segundo plano (requestIdleCallback) todas las pantallas migradas, una sola vez. Una pantalla ya bajada se dibuja directo,
  sin esqueleto ni parpadeo; solo si alguien abre una antes de que termine se ve `EsqueletoPagina` (quieto, respira).
- [x] **Aparición sutil:** `marco/Aparicion.tsx` + `kit/estilos/ecovita/aparicion.css`. Al abrir un módulo, cada contenedor
  (`.ck-card`, `.ck-tabs`, `.ck-goo`, `.ck-table-wrap`, `.ck-empty`, `.dash-card`, `section`, `table` y los bloques sueltos
  de primer nivel) emerge en orden: opacidad, 10 px hacia arriba y un leve desenfoque, 0,46 s y 55 ms entre uno y otro
  (máximo 14). Respeta «Efectos: apagados» (`data-motion="off"`) y «reducir movimiento». Los módulos no tienen que hacer nada.
- [x] **Cuenta compacta** (`marco/cuenta/`, `kit/estilos/ecovita/cuenta.css`), rehecha desde cero y en lugar de
  `MiniPerfil` y `MenuUsuario`: en el header solo la burbuja (foto o iniciales, punto «en línea»); en el sidebar una fila
  corta (nombre, «rol · En línea»; colapsado, solo la burbuja). Las dos abren el mismo menú: quién eres (nombre, clínica,
  rol), Mi perfil, Configuración (`puede_configurar_sistema`), Mis actividades (`puede_ver_logs`), Centro de ayuda y
  Cerrar sesión. Se cierra con Esc, tocando fuera o al elegir; ↑ ↓ recorren las opciones; no se sale de la pantalla.

### Fluidez · datos en memoria, precarga y telón de marca ✅ (pedido de Carlos, propio de Ecognia)
- [x] **Datos en memoria** (`lib/consulta.ts`): `useConsulta(clave, pedir)` muestra al instante lo ya visto y lo
  actualiza por detrás; el esqueleto solo sale la primera vez. Peticiones iguales se comparten; máximo 60 entradas;
  se vacía al cerrar sesión; nunca toca `localStorage`. Después de guardar algo: `invalidar(prefijo)`.
  `useVista(clave, inicial)` conserva filtros, búsqueda y página al salir del módulo y volver. `mantener: true` en
  listas con filtros evita el parpadeo al buscar o paginar.
- [x] **Precarga de datos** (`marco/precarga.ts`): al pasar el cursor, enfocar o tocar cualquier enlace interno se
  piden los datos de esa pantalla (lo que el módulo declare en `datos` de `modulos/registro.ts`).
- [x] **Entrada de pantalla:** la aparición escalonada completa solo en la primera visita de cada pantalla; al volver,
  un fundido de 0,2 s (`.eco-vuelve`).
- [x] **Telón de marca** (`lib/telon.ts` + `#eco-telon` en `index.html`): al abrir la app la E está pintada desde el
  primer instante; al entrar sale del logo del login, queda al centro, vuela al logo del menú y un círculo descubre
  el sistema; al salir, el camino inverso hasta el logo del login. Las pantallas de acceso no se muestran hasta tener
  su hoja de estilos (antes se veía un instante la E gigante). Si el logo no está a la vista (celular) o con «reducir
  movimiento», un fundido corto. Nunca se queda puesto: a los 7 s se retira solo.

### Marca Ecognia ✅ (pedido de Carlos, propio de Ecognia)
- [x] **Nombre y logo:** Ecognia, la E cursiva (Playfair Display cursiva 700, pasada a trazos) sobre el degradado
  turquesa → índigo con el punto de luz, que se repite en la «i» del nombre. Archivos en `apps/web/public/marca/`;
  origen y variantes descartadas en `docs/identidad/`.
- [x] **Pestaña del navegador:** favicon a color (`favicon.svg`, la E con degradado; más clara si la pestaña es oscura) y
  respaldo `favicon-32.png`; título «Módulo · Ecognia» (`marco/marca.ts › tituloPestana`). Ícono de app
  (`apple-touch-icon.png`, `icono-192/512.png`) y `manifest.webmanifest`.
- [x] **Marca por defecto en todo el sistema:** barra lateral (logo pequeño a la izquierda; en oscuro sin cuadro, con la
  E de color como primera letra; línea divisoria y fila de la empresa compacta), login (la E sola, sin cuadro) y pie.
- [x] **Logo sin cuadro en los dos temas:** «Ecognia» con la E de color como primera letra (claro y oscuro); la E sola
  con el menú colapsado, en el login y en el pie. El cuadro con la E queda solo para el ícono de app.
- [x] **Menú lateral compacto (con mouse):** ítems de 32 px, íconos y letra más pequeños (caben unos 17 módulos a la vez
  en 768 px de alto). En táctil se quedan los
  tamaños cómodos para el dedo. «Nueva cita» pasó del menú a un botón del header. Desplazamiento: la rayita flotante
  de siempre (no ocupa espacio ni mueve los íconos), ahora visible mientras haya más módulos y arrastrable con el mouse.
- [x] **Menú lateral más limpio:** el roadmap pasó al pie (pastilla junto a la versión) y «Atajos de teclado» al menú de
  la cuenta y al buscador (la tecla «?» y G + letra siguen igual). Si la empresa sube su logo (Configuración › Logo y empresa, claves nuevas `marca_*` en
  `configuracion_clinica`, `modulos/marco/marcaPropia.ts`), se usa ese en todas partes. Los logos del CRM PHP
  (`clinic_logo_*`) ya no se usan para esto, para que la marca solo cambie cuando la empresa lo elija en Ecognia.

### Fuera del marco (van con su módulo)
- Ronda 62: dashboard según el rol (`includes/dash-perfil.php`), accesos rápidos con íconos líquidos y «Ver como» del administrador → módulo Dashboard.

## Convenciones que salen del kit
- **Capa `crm`:** todo el CSS del CRM va en `@layer crm` (entre el reset de Tailwind y sus utilidades). Sin la capa, el
  CSS del CRM (sin capa) anulaba cualquier utilidad de Tailwind y rompía los espaciados.
- **Ningún `ck-btn` con `type="submit"`:** `content.css` pinta de azul todo `button[type=submit]` (por eso el CRM no lo usa).
  El envío se hace con `formulario.requestSubmit()` y Enter (ver `PaginaLogin.tsx`).
- **Campos:** correo, teléfono y textos con límite usan `<Campo>` / `<CampoArea>` (ui-2), que revisan correo y teléfono al salir y cuentan los caracteres.

## Diferencias aceptadas
- `CK.api` no se migra: la API nueva usa JWT (`lib/api.ts`), con el mismo estilo de mensajes de error.
- `CK.esc` no hace falta: React escapa el texto.
- `<Icono>` usa el diccionario del CRM en lugar de cargar Lucide completo (mismos SVG, mucho menos peso).
- SweetAlert se descarga la primera vez que se pide una confirmación (no pesa en la carga inicial).

### Alternar ✅ (pedido de Carlos)
`kit/Alternar.tsx` (`.ck-alt`): 2–3 opciones en una pastilla compacta con indicador deslizante y flechas del teclado.
Se usa dentro de tarjetas y modales (Buscar / Crear del modal de paciente, periodo de Análisis). `PestanasGoo` queda para
navegar entre secciones (3 o más); nunca una barra de pestañas a lo ancho para solo dos cosas.

### Personalizar en todo el CRM ✅ (pedido de Carlos)
- `kit/estilos/ecovita/personalizar.css`: el acento de `.ck-page`, `.ck-modal` y `.ck-drawer` sale de la paleta
  (`--eco-acc`/`--eco-acc2`); vidrio en los contenedores de los módulos y utilidad `.ck-vidrio`; densidad `--ck-dens` en
  secciones, tablas y paneles; botón principal legible en oscuro.
- Paleta nueva **«Clínica»** (`#0d9488` + índigo), la del CRM antiguo, en Personalizar y en la lista blanca de preferencias.
  El CRM PHP no la conoce: si alguien la elige, el PHP muestra su paleta por defecto.
- `usePaleta()` (`kit/usePaleta.ts`): colores de la paleta para gráficas; se actualiza al cambiar Personalizar o el tema
  (evento `crm:preferencias`).
- Usuarios y Pacientes ya no llevan acento fijo (salvo colores semánticos). Regla §1f de `docs/flujo-migracion.md`.

