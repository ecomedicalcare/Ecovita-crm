# Anexo · Auditoría de interfaz y movimiento · 27-dic-2026

Resumen de la salida de cada auditor (la salida completa, con capturas y scripts, quedó en el equipo de la auditoría; no se sube).

## MAR (resumen guardado por el hilo) · 1 crítico, 9 importantes, 9 mejoras
Bien: marco mide igual en todos los módulos (0 px de diferencia, 360-1440, claro/oscuro); no se remonta al navegar; CLS 0-0,005; Personalizar en escritorio abre, Esc y foco vuelven; paleta/tema/densidad/contenedor/tamaño/vidrio se aplican al momento y persisten; combinación extrema sin cortes; acento llega a portales; switch accesible.
- MAR-001 Crítico: «Automático» se rompe: aplicarTema guarda user-theme-preference aunque no sea manual; el dark de las 18:00 queda guardado y al día siguiente sigue oscuro todo el día (medido 07:00 y 15:00). tema.ts:53.
- MAR-002 Imp: dos reglas de automático; el kit fuerza claro 0:00-6:00 aunque el sistema esté oscuro (medido 02:00). tema.ts:71 vs usePreferencias:30.
- MAR-003 Imp: dos fuentes de verdad del tema: destello claro→oscuro 148→591 ms al llegar el servidor; estado contradictorio (oscuro con Personalizar en Automático). usePreferencias.ts:75.
- MAR-004 Imp: de 768 a ~805 px (~945 con menú fijado) no hay interruptor ni «Modo oscuro» en la cuenta.
- MAR-005 Imp: tablet táctil: interruptor 54×28 / 47×25, botones 39 px, cuenta 37 px; encabezado 70 px a 768-820.
- MAR-006 Imp: menú de cuenta en celular: 7 ítems de 34 px.
- MAR-007 Imp: Tamaño «Grande» no hace nada por debajo de 1024 px. plantilla-pagina.css:31.
- MAR-008 Imp: si falla el guardado en servidor, al recargar se pierde el cambio en silencio (aviso dice lo contrario); sin reintento ni envío al cerrar.
- MAR-009 Imp: Restablecer borra todo sin confirmar ni deshacer y saca dos avisos.
- MAR-010 Imp: Personalizar abierto desde el menú de cuenta (celular): al cerrar, foco en body.
- Mejoras: 011 «Dashboard» vs «Inicio»; 012 azul viejo #1a66d6 de respaldo; 013 <style> con !important sobre clases viejas (algunas ya no existen); 014 separación 7 px desde 1024; 015 6 controles en encabezado con Eco; 016 h6 en el modal; 017 modal en celular: pie 2 filas, controles <44 px, pestañas cortadas; 018 CLS por burbuja de cuenta; 019 style en muestras.

## OSC (resumen guardado por el hilo) · 2 críticos, 7 importantes, 6 mejoras. 87 rutas oscuro 1366, 37 a 375, 5 paletas.
Bien: sin destello claro al recargar (telón); esqueletos en oscuro; cero fondos claros indebidos; tokens semánticos con versión oscura; PDF en claro; logos claro/oscuro correctos.
- OSC-001 Crítico: editor Quill de plantillas médico-legales: fondo #fff fijo y texto claro (~1,2:1), contenido invisible. tokens-medicolegal-quill.css:49.
- OSC-002 Crítico: Imprimir (window.print) en oscuro sale oscuro o gris claro ilegible: inicio, reportes, contabilidad, estado de cuenta, guía PACS, vista médico-legal.
- OSC-003 Imp: el tema del servidor pisa al local tarde (salto de golpe a 4,1 s con red lenta). (= MAR-003)
- OSC-004 Imp: en la gota, menú y encabezado cambian al instante fuera del círculo (view-transition-name propio): miga y «Crear» desaparecen 60 ms.
- OSC-005 Imp: mapa de calor: #fff sobre acento claro en oscuro, 1,48-2,72:1 en todas las paletas. 20-graficas.css:144.
- OSC-006 Imp: Tareas: número de hoy y hora actual ilegibles en oscuro (1,48-2,77).
- OSC-007 Imp: 64 usos de text-primary como texto en oscuro (2,57-3,34): código DL, pasos e-CF, total estado de cuenta, precios, guía PACS.
- OSC-008 Imp: color por tipo/sexo como texto (Rx, Ix, avatares HC) 1,79-3,17.
- OSC-009 Imp: pista de desplazamiento con flechas blancas en oscuro (inventario, vademécum).
- Mejoras: 010 sombras negras fuertes; 011 rejilla de gráficas con rgba a mano; 012 sello PAGADA 3,4; 013 correos sin color-scheme light; 014 cambio automático de golpe; 015 430 colores fijos en 102 archivos de modulos/, 398 en estilos sin regla oscura.

## PRE (resumen guardado por el hilo) · 6 importantes, 4 mejoras
Bien: menú/encabezado/barra inferior 0 px de movimiento en 80+ navegaciones; scroll recordado; sin pantalla en blanco; motion off y sin VT funcionan.
Tiempos (1366, CPU 1x): con VT ruta pintada 400-1000 ms; sin VT 30-360 ms; motion off 28-61 ms; Ctrl+K 51 ms; atrás 124 ms. CPU 4x: con VT 1,3-4 s; sin VT 150-500 ms. Celular barra inferior 1x: 411-880 ms.
- PRE-001 Imp: la View Transition del menú/barra inferior es el cuello de botella (congela la pantalla, espera la ruta). transicion.ts:46.
- PRE-002 Imp: doble animación (VT + escalonado) en el 100% de primeras visitas. 11-navegacion.css:14.
- PRE-003 Imp: escalonado oculta contenido ya pintado (/apps texto a 356 ms, bloques ocultos hasta 1175 ms). Aparicion.tsx:46.
- PRE-004 Imp: Ctrl+K, atajos, notificaciones, atrás navegan sin VT ni barra de progreso; Ctrl+K no precarga. Buscador.tsx:119.
- PRE-005 Imp: solo 20 de 59 rutas declaran datos a precargar (contactos, inventario, reportes, inicio muestran esqueleto aun con cursor encima). registro.ts:40.
- PRE-006 Imp: reglas de VT duplicadas; nombres crm-sidebar/header siempre puestos y blur(3px). 40-shell-glass-parte2.css:9.
- Mejoras: PRE-007 animationend de hijos quita la clase antes; 008 tope 500 ms no protege a 4x; 009 MutationObserver costoso; 010 red de fondo no se pausa al navegar (35→9,5 fps sin GPU).

## SKE/EST (resumen guardado por el hilo) · 2 críticos, 10 importantes, 6 mejoras. 46 rutas × 6 casos, 1366 y 390.
Bien: volver a módulo visto sale de caché sin esqueleto (7 módulos); tope 30 s en Agenda/Pacientes; toasts sin bucle, aria-live; motion off apaga brillos; textos en español; foco al abrir modal.
- SKE-001 Crítico: si falla la descarga de AvisosEco (lazy fuera de RedPantalla, Eco.tsx:38) todo el CRM cae a «Unexpected Application Error» en inglés y se pierde el formulario; pasa también tras cada despliegue. main.tsx sin errorElement.
- EST-001 Crítico: 8 pantallas con esqueleto infinito ante 500/403/sin red: inventario (PaginaInventario:78), pacs (PaginaPacs:72), recetas y órdenes (PaginaDocs:66,108), médico-legales (:70), caja (PaginaCaja:40), conciliación (:31), apps/Kpis:47, pos (:153).
- EST-002 Imp: 11 pantallas con error sin Reintentar (configuración, nómina, certificación e-CF, PACS sin asignar y plantillas, plantillas, mis honorarios, ponchar, base de datos, migración, ficha de médicos).
- SKE-002 Imp: CLS 0,42-0,45 en Pacientes (conteos de píldoras empujan la lista 35 px); usuarios 0,109; pacs/plantillas 0,09; configuración 0,086.
- SKE-003 Imp: EsqueletoModulo genérico para todas las rutas (main.tsx:102), sin la forma de cada módulo (Agenda muestra lista en vez de calendario).
- SKE-004 Imp: esqueleto sin retraso ni duración mínima: destellos de 186-347 ms.
- SKE-005 Imp: 6 dibujos de carga distintos; .eco-esqueleto usa --ck-ink inexistente (casi invisible en oscuro); ck-skel con rgba fijo.
- EST-003 Imp: al volver la red no se recarga (consulta.ts:85 no escucha online); doble aviso barra + toast.
- EST-004 Imp: en 390 px el toast tapa la X y el título del modal (avisos.tsx:44).
- EST-005 Imp: 403 no dice qué permiso falta y ofrece Reintentar inútil.
- EST-006 Imp: foco queda en body al navegar.
- Mejoras: EST-007 Vacio error sin role=alert; 008 «el ventas de este mes»; 009 vacío de Pacientes/Tareas sin acción; 010 Reintentar sin señal; SKE-006 lazy guarda el fallo; 007 aria-busy encendido; 008 ck-skel sin regla motion propia.

## MOT (resumen guardado por el hilo)
0 críticos, 7 importantes, 9 mejoras.
- MOT-001 Imp: el esqueleto gasta turnos 0-6 del escalonado; lista cargada a 405 ms se ve entera a 1415 ms (contactos), 1594 (pacientes), 1745 (reportes). Aparicion.tsx:29, aparicion.css:8.
- MOT-002 Imp: data-motion=off no apaga goo (estirado 506-566 ms, gotas, revelado 620 ms) ni riel del menú (760-900 ms). kit/goo/movimiento.ts:56,82,146; railGoo.ts:14.
- MOT-003 Imp: ckMorph (border-radius, 03-ck-base.css:59) y ckLateV (box-shadow, 15-piezas-accion.css:72) en bucle: Inicio quieto 73% CPU (4x) vs 7% sin ellos. Más bucles box-shadow/top/filter/background-position.
- MOT-004 Imp: View Transition espera la ruta (tope 500 ms): respuesta clic 360-1040 ms vs 200-376 sin ella; doble entrada, termina 1,6-2,8 s. transicion.ts:51.
- MOT-005 Imp: PestanasGoo anima width/height 480-760 ms bajo filtro goo; toque 272-776 ms en celular vs 112-192 sin goo.
- MOT-006 Imp: Grafica fija animation 700 ms y anula Personalizar › Gráficos › Animación; Grafica y Contador ignoran data-motion; REDUCIDO constante. Grafica.tsx:19, piezas.tsx:22.
- MOT-007 Imp: sin tokens de duración; ~50 duraciones, ~55 curvas; 296 transition con curva Tailwind; --ck-ease copiado 15 veces.
- Mejoras: MOT-008 transition-all x40 y width animado; 009 Contador sin tabular-nums (historia/Pulso.tsx:54), Inicio no cuenta y Pulsos sí; 010 partículas 520 a 60fps en hilo principal; 011 Sheet 500 ms; 012 fondo modal cortado 40 ms; 013 gota 640+1100 ms; 014 microanimaciones largas; 015 BotonEnviar 650 ms mínimo y falla sin aviso; 016 hover en táctil menor.
Bien: reduced-motion respetado; red neuronal en worker 30 fps con pausa; gráficas repintan con el tema; es-DO.

## HOM (resumen guardado por el hilo) · 12 importantes, 6 mejoras. 41 rutas fijas.
Estructura homogénea (38/41 igual al kit en encabezado, botón, pestañas, lista; zoom 200% sin desborde). Solo 11 de 41 módulos llegan al 80%: cumplen ayuda, contactos, certificación e-CF, reporte de salud, recetas, órdenes, vademécum, kiosco-ponche, ponchar, migración, base de datos. Peores: apps 14%, configuración 17%, tareas 38%, reportes/pacientes/plantillas 50%.
- HOM-001 Imp: 6 formas de mostrar la carga (+ textos «Cargando…» y giros propios).
- HOM-002 Imp: carga de datos solo con aria-busy; fin de carga se anuncia en 6 de 41.
- HOM-003 Imp: cambio de módulo no se anuncia, foco no se mueve, sin «Saltar al contenido».
- HOM-004 Imp: REDUCIDO ignora Movimiento apagado (Contador, Chart.js, goo, firma) en ~20 archivos.
- HOM-005 Imp: Densidad solo cambia el relleno de .ck-page; tarjetas y filas (42 px) no cambian; 7 módulos nada.
- HOM-006 Imp: 132 @keyframes propios de módulo (agenda 29, medicolegal 26+, pacientes 17); entradas duplicadas.
- HOM-007 Imp: 11 módulos usan tarjetas grandes o Kpis propios en vez de la pastilla Cifras.
- HOM-008 Imp: encabezado distinto en médicos, apps (ancho fijo 960), perfil.
- HOM-009 Imp: sin foco visible en nombre de fila, tarjetas de Configuración y chips; anillo de Boton ~2:1 en claro.
- HOM-010 Imp: carga visual: red de fondo + orbe de Eco + morph del título siempre; médico-legales 7 animaciones infinitas visibles.
- HOM-011 Imp: tarjetas de área de Configuración propias con color fijo.
- HOM-012 Imp: Médicos con letra grande a 360 px ensancha la página 62 px.
- Mejoras: 013 botones propios (Inicio 33, Plantillas 16…); 014 Tareas filas propias; 015 tablist propio en Usuarios; 016 inputs sin foco por confirmar; 017 Aparicion depende de .dash-card; 018 style={{}} (Agenda 39, Configuración 33).
