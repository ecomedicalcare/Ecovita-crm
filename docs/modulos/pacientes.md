# Pacientes (`pacientes`)

## Origen en el CRM PHP
- **Pantallas:** `pacientes.php`, `pacientes-carnet.php`, `pacientes-pdf-masivo.php`, `includes/modal-nuevo-paciente.php`
- **Acciones:** `pacientes-actions.php` · ayudas `includes/pacientes_helpers.php`, `includes/pacientes_duplicados.php`
- **JS:** `assets/js/pacientes_lista.js`, `pacientes_ver.js`, `pacientes-form.js`, `pacientes-extra.js`, `pacientes-v2.js`, `pacientes_comun.js`
- **CSS:** `assets/css/components/pacientes*.css`
- **Tabla principal:** `pacientes` (además lee citas, historia clínica, certificados, PACS, facturas… para la ficha)
- **Permisos:** `puede_ver_pacientes`, `puede_crear_pacientes`, `puede_editar_pacientes`, `puede_eliminar_pacientes`

## Destino en Ecovita
| Parte | Archivo(s) |
|---|---|
| Tipos y Zod | `packages/shared/src/pacientes.ts` (filtros, fila, stats, vista rápida, etiquetas, papelera) |
| Servicio | `apps/api/src/modulos/pacientes/` — `filtros.ts` (WHERE, chips, completitud), `lista.ts`, `stats.ts` (pulso, análisis, opciones), `acciones.ts` (desactivar, papelera en transacción), `rapido.ts` (vista rápida y CSV) |
| Endpoints | `apps/api/src/app/api/pacientes/` — `GET /` · `stats` · `pulso` · `opciones` · `exportar` · `[id]/rapido` · `POST [id]/desactivar` · `POST papelera` |
| Pantalla | `apps/web/src/modulos/pacientes/` — `PaginaPacientes`, `Pulso`, `Analisis` (Chart.js), `Filtros`, `ListaPacientes`, `FilaPaciente`, `VistaRapida` |
| Carnet y ZIP (pacientes-4) | Tipos `packages/shared/src/pacientes-impresion.ts` · servicio `apps/api/src/modulos/pacientes/impresion/` (`centro`, `carnet`, `hc-datos`, `hc`, `hc-catalogos`) · `GET /api/pacientes/carnet?ids=` · `POST /api/pacientes/hc-masivo` · web `modulos/pacientes/carnet/` (página fuera del marco) y `modulos/pacientes/hc-zip/` (PDF, ZIP y ventana de avance) |
| Alta en 3 pasos y lectura (pacientes-5) | Reglas `packages/shared/src/lector-documento.ts`, `lector-mrz.ts`, `lector-cedula.ts` · web `modulos/pacientes/form/alta/` (`useAsistenteAlta`, `PasoDatos`) y `modulos/pacientes/lector/` (`LectorDocumento`, `Recorte`, `Camara`, `ModalLector`, `imagen`, `leer`, `motor`) · motor OCR copiado a `apps/web/public/ocr/` por `tools/copiar-ocr.mjs` · migración `sql/pg/029-pacientes-cargo-area.sql` · estilos `pacientes-lector.css` |
| Estilos | `apps/web/src/kit/estilos/ecovita/pacientes*.css` (acento de la paleta de Personalizar) · `pacientes-carnet.css` |

## Lista de paridad

### Acciones (`pacientes-actions.php`)
- [x] `listar` — búsqueda (nombre, cédula, teléfono, correo, código, expediente; atajo «/»), 8 filtros inteligentes con su conteo, sexo, edad, seguro (incl. «sin seguro»), empresa, alta desde/hasta, fechas rápidas, 6 órdenes, 10 por página, filtros activos y «Limpiar» — `puede_ver_pacientes` *(pacientes-1)*
- [x] `stats` — pulso (activos, diferencia contra el mes pasado, curva, último ingreso), salud de expedientes (completitud, con HC, incompletos), «Requieren atención» y análisis (altas 12 s / 6 m / 12 m con acumulado, pirámide edad-sexo, cobertura de seguro) *(pacientes-1)*
- [x] `pulso` — revisión cada 20 s: aviso «Nuevo paciente» y refresco *(pacientes-1)*
- [x] `detalle` (vista rápida) — completitud y lo que falta, alergias, saldo, próxima cita, conteos por módulo y atajos *(pacientes-1)*
- [x] `desactivar_paciente` — `puede_eliminar_pacientes` *(pacientes-1)*
- [x] `mover_papelera` / `mover_papelera_multiple` — con motivo, copia completa de paciente + HC en `papelera_pacientes`, en una transacción — `puede_eliminar_pacientes` *(pacientes-1)*
- [x] `exportar_csv` — filtro actual, «;», BOM, sin fórmulas *(pacientes-1)*
- [x] Selección por fila / página, exportar HC (ZIP) de los seleccionados o del filtro *(pacientes-1; el ZIP, desde pacientes-4)*
- [x] Etiquetas en la fila (VIP, embarazada, diabético…) *(pacientes-1; editarlas en pacientes-3)*
- [x] `buscar_ajax` / `buscar_paciente_ajax` — `GET /api/pacientes/buscar` y pestaña «Buscar existente» del modal *(pacientes-2)*
- [x] `verificar_duplicado` — aviso en vivo (documento bloquea; nombre + fecha / teléfono / nombre avisan) con «Usar este paciente» y «No es la misma persona» *(pacientes-2)*
- [x] `crear_paciente_ajax` — modal «Nuevo paciente» y «¿Qué deseas hacer ahora?» — `puede_crear_pacientes` *(pacientes-2)*
- [x] `crear_paciente` — formulario completo «carnet en vivo» en `/pacientes/nuevo` (`?cita=ID` vincula la cita): edad en vivo, cédula con guiones y dígito verificador, Sin documento, menor de edad con tutor, progreso, Ctrl + Enter. Código PAC-AAAA-NNNNN calculado con bloqueo (dos altas a la vez no repiten código) *(pacientes-2)*
- [x] `editar_paciente` — `/pacientes/:id/editar`; los datos clínicos van a su historia clínica — `puede_editar_pacientes` *(pacientes-2)*
- [x] `completar_datos` y `guardar_etiquetas` — API lista (`POST /api/pacientes/:id/completar` y `/etiquetas`); la pantalla va en la ficha *(pacientes-2 / 3)*
- [x] `vincular_cita` — `POST /api/pacientes/vincular-cita` (`puede_editar_citas`) *(pacientes-2)*
- [x] `detalle` / ficha (`pacientes.php?modo=ver`) en `/pacientes/:id` (`?tab=`) — `GET /api/pacientes/:id/ficha` *(pacientes-3)*:
  cabecera (alergias críticas, avatar con completitud, pastillas, etiquetas editables, contacto, tutor, acciones, 4 estadísticas),
  «Completa el expediente» (completar_datos, se oculta por sesión) y las pestañas Resumen (completitud, próxima cita, última
  evaluación, tendencia de signos vitales, último certificado, empresa, tratamientos, acciones), Línea de vida (cinta, filtros,
  lista por mes), Citas, Historia clínica, Evaluaciones, Notas de evolución (`puede_ver_evaluaciones`), Certificados (barra de
  vigencia, copiar enlace QR), Indicaciones (`puede_ver_indicaciones`), PACS Imágenes, Facturación y Doc. legales
  (`puede_ver_documentos_legales`), con conteos y avisos. Todos los «Abrir expediente» llevan aquí.

### Alta en 3 pasos y lectura de cédula / pasaporte (pacientes-5, decisión de Carlos del 18-nov-2026)
No existe en el CRM PHP (viene de la grabación del registro de otro sistema; ver `evaluacion_medica-ampliacion.md`).
- [x] «Nuevo paciente › Crear nuevo» en 3 pasos: **Empresa** (opcional; sin empresas registradas empieza en Documento) →
  **Documento** → **Datos**, con indicador de pasos y Atrás. «Buscar existente» sigue igual.
- [x] Documento: Cédula / Pasaporte (`Alternar`); subir foto o PDF (arrastrar o elegir; del PDF se toma la primera página),
  **cámara** del celular con marco guía y **disparo automático** cuando la imagen está nítida y quieta (también a mano), e
  «Ingresar datos manualmente».
- [x] «Ajusta el recorte del documento»: marco con el **aspecto fijo** del documento (cédula ID-1 85,6 × 54 mm; hoja de
  datos del pasaporte 125 × 88 mm), se arrastra y se ajusta por las esquinas con el dedo o el mouse, flechas y + / − con el
  teclado, «Girar»; Cancelar / Continuar; «Cargando imagen…» y la fase de lectura.
- [x] Lectura **local** (la imagen no sale del navegador ni se guarda): pasaporte → **MRZ** con sus dígitos de control
  (7-3-1) y corrección de letras/números confundidos; cédula → **código de barras** del reverso con ZXing (*formato por
  confirmar con cédulas reales*) y de respaldo **OCR** del frente (gris, contraste, umbral de Otsu; Tesseract en español) con
  el número validado con el **dígito verificador de la JCE**, fechas reales y edad lógica, y nombres corregidos con una lista
  de nombres y apellidos frecuentes. El motor (~6 MB) se descarga una vez y solo al usarlo, servido desde Ecognia.
- [x] Datos: cédula o pasaporte, sexo, nombre, apellido, nacimiento, nacionalidad, teléfono, correo, **cargo** y **área**
  (solo con empresa; columnas nuevas, migración 029), dirección → «Registrar paciente». Lo dudoso sale marcado «Verifica»
  hasta que se toca; avisos (documento vencido, dígito que no cuadra); aviso de duplicados en vivo.
- [x] **Escaneo a la vista** (inspirado en Albarán · Moxen): el recorte entra en un visor con las esquinas del acento y una
  línea que lo barre; al terminar parpadea, las esquinas se cierran en verde y sale «Listo» con su ✓ (o una cinta de aviso
  si no se pudo leer); vibra en el celular; los datos entran uno a uno y lo dudoso late una vez.
- [x] Formulario completo: botón **«Leer documento»** en el paso Documento (mismo lector en un modal) y cargo / área en el
  paso Empresa (también al editar).
- [x] La evaluación médica nueva toma el cargo y el área del paciente como «Puesto» y «Departamento».
- [ ] Calibrar zonas y código de barras con las fotos reales que enviará Carlos (`docs/pendientes-produccion.md`).

### PDF y documentos
- [x] Carnet (`pacientes-carnet.php`) → `/pacientes/carnet?ids=…` *(pacientes-4)*: tarjeta CR80 (85,6 × 54 mm) frente y dorso, color por sexo, foto o iniciales, código, documento, nacimiento y edad, seguro, sangre, menor de edad, 2 etiquetas, QR al expediente, dorso con centro, tutor o contacto, firma y fecha; `&print=1` imprime solo. Se abre en otra pestaña, fuera del marco. **Nuevo:** varios carnets a la vez desde la selección de la lista (botón «Carnets»).
- [x] PDF masivo (`pacientes-pdf-masivo.php`) → «Exportar HC» (seleccionados) y «HC (ZIP)» (filtro actual), hasta 100, con `puede_ver_historia_clinica` *(pacientes-4)*: un PDF por paciente con HC, `_manifiesto.txt` (exportados, sin HC, errores) y `_errores.txt`, y registro `exportar_zip` en la bitácora. `POST /api/pacientes/hc-masivo` lee los datos en lote; el PDF (pdfmake) y el ZIP (fflate) se arman en el navegador con barra de avance y se pueden cancelar.

### Diseño
- [x] Lista con el kit: tabla → tarjetas (`ck-tablecard`), `ck-tools`/`ck-bulk`, chips, panel lateral, vista en tarjetas que se recuerda
- [x] Celular · [x] Tablet · [x] Escritorio · [x] Claro · [x] Oscuro *(lista, pacientes-1)*

## Diferencias aceptadas
- Ficha: las pestañas son `PestanasGoo` del kit (regla de diseño unificado), no las «elásticas» propias del CRM.
- Ficha: eliminar una evaluación o un documento legal se hace en su módulo mientras esos módulos sigan en el CRM (sus acciones son de ellos). Los documentos de cada pestaña (PDF, editar, nueva nota…) abren su módulo en el CRM.
- La foto del paciente se sube desde el expediente del CRM mientras convivan (falta decidir dónde se guardan los archivos; igual que la foto de perfil de Usuarios).
- En el alta, los datos clínicos generales (sangre, seguro, ocupación) se piden al crear la historia clínica: en el CRM el formulario los mostraba pero no los guardaba si aún no había HC.
- Lo que aún no está migrado (HC, evaluación, agendar, certificados, facturación y la papelera general) abre la pantalla del CRM en otra pestaña hasta su ronda.
- La sección «Análisis» se puede plegar (se recuerda).

### Correcciones de pacientes-5
- **Kit:** en pantallas chicas, un `ck-select` dentro de un `ck-field` medía 140 px de alto (la base `flex: 1 1 140px`
  pensada para las barras de filtros se aplicaba en la columna del campo). Se corrigió en el kit solo para los campos
  apilados (`06-ck-animaciones-goo.css`); las barras de filtros quedan igual. Mejora todos los formularios en celular.
- El selector «Buscar existente / Crear nuevo» se salía del modal a 240–320 px: ahora ocupa el ancho.

### Correcciones de pacientes-4 (no se replican los errores del CRM)
- **ZIP de HC:** el CRM leía columnas que no existen (`nombre_alergia`, `hipertension`… en otra tabla): las alergias y antecedentes salían vacíos. Incluía borradores y consultas borradas, y la búsqueda del filtro solo miraba nombre y cédula. Ahora cada PDF tiene **el mismo contenido que el PDF de la historia clínica** (`hc-exportar-pdf.php`): identificación, alertas, antecedentes, medicación activa, lista de problemas, vacunas y solo las consultas **cerradas** con signos, diagnóstico, medicamentos y adendas; nunca notas privadas. El filtro del ZIP es **el mismo de la lista** (búsqueda, chip, sexo, edad, seguro, empresa, fechas y orden).
- **Rendimiento:** el CRM hacía 7 consultas por paciente y dejaba la pestaña en blanco hasta terminar. Ahora es una consulta por tabla para todo el lote, con avance visible.
- **Carnet:** si fallaba la librería del CDN, el CRM enviaba la dirección del expediente a un servicio externo de QR (fuga de datos). Ahora el QR se genera en el propio navegador. El QR abre la ficha del CRM nuevo.


## Parte B · M0 · Línea base de Pacientes (25-dic-2026, `docs/plan-ui-por-modulo.md`)

Pacientes pasa por las fases M0 a M7 después de Agenda y Tareas. Medido en local con datos ficticios
(`tools/auditoria/levantar.sh`; `sembrar-demo.mjs` ahora agrega 24 pacientes ficticios), superadmin:

| Medida | Valor |
|---|---|
| Clases propias escritas en los TSX | 147 `ck-*` en 20 archivos (más las del módulo: `eco-pac-*`, `pf-*`, `pv-*`, `cnt-*`, `lec-*`, `alta-*`) |
| Hojas CSS propias | 1 044 líneas: `kit/estilos/ecovita/pacientes*.css` (8 hojas, 3 en el CSS inicial) y `kit/estilos/modulos/pacientes-*.css` (4) |
| `style={{}}` | 31 en 19 archivos (anillos de avance, posición del recorte del lector, colores de etiqueta) |
| `auditar-kit` | 85 % (⚠ sin `ck-apilado` en la lista y el formulario; ⚠ barra nativa posible en `pacientes-alta.css`) |
| Capturas 390 y 1440, claro y oscuro, normal · vacío · error (lista, nuevo, ficha, editar) | sin página más ancha; saltos ≤ 0,017 |
| axe | lista: `aria-required-children` 11 nodos (crítico) y contraste 9 (390 claro); ficha: contraste 1 |
| Estado «error» | la lista sale con «Reintentar»; la ficha y el formulario no lo ofrecen |
| `medir.cjs` /pacientes (perfil modesto, mediana de 3) | esqueleto 2 535 ms · título 2 643 · listo 2 861 · 573 KB (2.ª 49) · cambio 162 ms · saltos 0 · 21 fps · largas 87 ms |

CSS inicial: 88 KB de 90. Capturas de antes en `/mnt/project-files/pacientes-m0/`.

Lo que entra en las fases siguientes:
1. **M1.** Cero `ck-*` y cero clases del módulo escritas; las 8 hojas pasan a Tailwind y se borran (el CSS inicial baja,
   porque tres de ellas iban en él); `ck-apilado` con `Pagina`/`Apilado`; `style={{}}` que no sean una medida calculada
   pasan a clases.
2. **M4.** La ficha y el formulario, si la API falla, deben salir con «Reintentar».
3. **M6.** `aria-required-children` de la lista (filas sin el rol que pide su contenedor) y el contraste de los textos
   pequeños.

## Parte B · M1 · Piezas del kit y cero CSS viejo (25-dic-2026)

- **Las 12 hojas de Pacientes se borraron** (`kit/estilos/ecovita/pacientes*.css` y `kit/estilos/modulos/pacientes-*.css`).
  El CSS viejo del CRM bajó de 13 328 a 12 257 líneas (`npm run css-tope`, base al día). Ningún archivo de
  `modulos/pacientes` escribe clases `ck-*`, `eco-pac-*`, `pv-*`, `pf-*`, `cnt-*`, `lec-*` ni `alta-*`; eslint
  (`no-unknown-classes`) lo vigila.
- **Lo visual complejo** (anillos, cabecera de la ficha, línea de vida, carnet impreso en mm, visor del lector) quedó como
  `@utility` en `estilos/tokens-pacientes{,-ficha,-tarjetas,-form,-carnet,-lector}.css`. Pacientes sale del CSS
  inicial (`@source not './modulos/pacientes'`) y sus páginas cargan `estilos/modulos-propios.css`.
- **Una sola pieza para cada cosa** (aprobación permanente de Carlos, 25-dic): pastillas y estados → `Insignia`; chips de
  filtro, etiquetas y línea de vida → `Chip`; botones → `Boton`/`BotonEnlace`; sexo y tipo de documento → `Alternar`;
  campos → `Campo`, `Seleccion` y `Fecha` del kit (etiqueta arriba, ya no flotante); pasos del alta → `Pasos`; lectura,
  duplicados y avisos → `Aviso`; selector de etiquetas → `Popover`; barra del ZIP → `Progress`; tarjetas → `Tarjeta`.
- **Kit:** `Seccion` y `EnVivo` pasaron de Pacientes a `kit/Seccion.tsx` (los usan Base de datos, Migración e Historia);
  `Buscador` admite `refEntrada`, `atajo` y `titulo`; `Fila` admite `clase`, `elegida` y `color`.
- **Carnet impreso:** el tamaño CR80 va en una página con nombre (`@page carnet` + `page: carnet`), así las demás
  impresiones del CRM no cambian de tamaño.
- **Estados:** la ficha y el formulario de editar, si la API falla, salen con «Reintentar» y «Volver a Pacientes»; la
  carga usa `Cargando` del kit.

## Parte B · M2 a M7 (25-dic-2026)

- **M2 · Gráficas.** La dona de Análisis toma los colores de la paleta de Personalizar (`usePaleta().series`); el
  selector de periodo pasó a `Periodo.tsx`. La gráfica de signos vitales de la ficha va con `Lienzo` en `ficha/Vitales.tsx`.
- **M3 · Formularios.** Nuevo y editar avisan de los cambios sin guardar (`useCambios`) al cancelar o volver. Al guardar
  sin nombre o apellido, el foco va al campo que falta y se marcan los obligatorios.
- **M4 · Rendimiento.** Análisis, el modal de alta y los signos vitales se cargan solo al usarse. CSS inicial 88 → 83 KB
  de 90; JS inicial 297 de 300 KB. La medida de `/pacientes` en este equipo salió más lenta que en M0 tanto con Pacientes
  dentro como fuera del CSS inicial (mismo título a los ~3,0 s), así que la diferencia es del equipo de prueba, no del
  cambio.
- **M5 · Textos.** «Escribir los datos a mano», «Escribe el nombre y el apellido del paciente.», espacio fijo antes de «%».
- **M6 · Oscuro y accesibilidad.** axe limpio en lista, ficha, nuevo, editar y carnet, claro y oscuro. Arreglos en el kit:
  la casilla «elegir todos» de `Tabla` va con `role="columnheader"`, y `--peligro-texto` es más oscuro (4,5:1 sobre su
  tinte). Los textos con el acento llevan `dark:text-primary-claro`.
- **M7 · Cierre.** `npm run auditar-kit`: Pacientes 100 % (antes 85 %). Capturas de cierre en
  `/mnt/project-files/pacientes-cierre/` (mismos nombres que las de M0). `guardian-espaciado`: rellenos y huecos a la
  escala 8/16/24 en ficha, formulario y lista; una sola acción principal en la ficha («Certificado» de la cabecera pasa a
  secundario y «Nuevo certificado» del Resumen a fantasma); los radios orgánicos de la ficha pasan a los del kit (24 en
  cabecera y panel, 16 en tarjetas, 8 en filas); «Agregar etiqueta» mide 48 px en táctil.
- **probador-botones:** arreglados «Cancelar» y «Volver» del formulario (no hacían nada o salían sin preguntar), «Subir» y
  «Quitar» foto de `SubirImagen` (enviaban el formulario: ahora `type="button"`), el modal de alta pregunta antes de
  cerrarse con datos, «Cerrar» del carnet vuelve atrás si la pestaña no se abrió desde Ecognia y las fechas rápidas
  marcan cuál está activa. Quedan anotados: el logo por defecto `images/logoadmin.png` del marco y los PDF (da 404 si no
  existe el archivo) y que el PDF de una sola historia se registra en la bitácora como «exportación masiva».
- **Queda para el kit (todos los módulos):** los `Chip` miden 32 px en táctil; subirlos a 48 se propone aparte.
