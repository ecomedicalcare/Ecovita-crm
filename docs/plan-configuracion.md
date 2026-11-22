# Plan · Configuraciones (Carlos, 22-nov-2026)

> Estado: **propuesta visual para Carlos.** Lienzo con las 4 pantallas: https://claude.ai/artifact/GTYGJjeXMkTUh5V6kk5HaU
> No se construye nada hasta que Carlos lo apruebe. Se preservan **todas** las funciones del CRM (paridad en
> `docs/modulos/configuracion.md`, se escribe al arrancar config-1); solo cambian el orden y el estilo.

## El problema hoy
`configuracion.php` tiene **19 pestañas en una sola página** (5 841 líneas + 1 941 de acciones + 3 915 de JS): clínica,
horarios, contabilidad, seguridad, notificaciones, SMTP, IA, asistente, permisos, HC, nota de evolución, indicaciones,
certificados, evaluaciones, legales, especialidades, inventario, PACS y estudios. Cuesta encontrar un ajuste, no se ve
qué falta por configurar ni cómo queda el cambio, y varias pestañas tratan lo mismo (Notificaciones + SMTP + Asistente
son «comunicación»; HC + Nota de evolución + Indicaciones + Certificados + Legales son «documentos clínicos»).

## La estrategia: 19 pestañas → 7 áreas
| Área | Une (pestañas del CRM) | Secciones (`PestanasGoo`) |
|---|---|---|
| **1 · Mi empresa** | clínica, horarios | Datos y marca (logo claro/oscuro, identidad del CRM) · Firma y sello · Horarios y feriados · Documentos y pie de PDF |
| **2 · Comunicación** | notificaciones, SMTP, asistente (voz), plantillas de correo de Empresas | Canales (WhatsApp, correo, SMS, pantalla y voz) · Cuándo se avisa · Plantillas |
| **3 · Seguridad y accesos** | seguridad, permisos | Contraseñas y bloqueo · Roles y permisos · Sesiones activas · Bitácora de cambios |
| **4 · Clínica** | hc, notaevolucion, indicaciones, certificados, evaluaciones, legales, especialidades, pacs | Historia clínica · Plantillas clínicas · Certificados y legales · Evaluación médica · Médicos y especialidades · PACS |
| **5 · Operación** | estudios (Ítems), inventario + ajustes de Agenda | Agenda · Ítems y clasificación · Inventario · Tareas |
| **6 · Finanzas y fiscal** | contabilidad + lo nuevo (`plan-modulos-nuevos.md`) | Contabilidad y gasto express · Perfil tributario · NCF / e-CF · ARS (§12) · Cobro |
| **7 · Inteligencia** | ia, asistente (Eco) | Proveedores de IA y claves · Eco · API e integraciones (§7) |

- El sidebar: «Configuración» pasa a **título** con las 7 áreas como ítems (`/configuracion/<area>`), como pide §6 del
  plan de módulos nuevos (ahora agrupado en áreas, no 19 ítems).
- **Una sola fuente:** los ajustes de un módulo (p. ej. preferencias de Ítems, umbrales de Inventario) viven en su área y
  también se abren desde el ⋯ del propio módulo; es el mismo componente, no una copia.
- Cada pestaña vieja tiene su dirección nueva (`?tab=smtp` → `/configuracion/comunicacion?s=canales`), así los enlaces
  del CRM y de otros módulos siguen funcionando.

## Lo innovador (pantalla por pantalla)
### 1 · Centro de configuración (inicio)
- **Buscador de ajustes** (Ctrl K): «logo», «ayuno», «SMTP», «ITBIS» llevan directo al campo resaltado. Índice generado
  desde la definición de cada sección (nombre, sinónimos, permiso): solo aparece lo que el usuario puede ver.
- **Puesta a punto de la clínica**: anillo 6/8 con lo que falta (datos y RNC, logos, horario, probar correo, token de
  WhatsApp por vencer, firma del médico, NCF, IA). Cada pendiente lleva a su campo. «Seguir la guía» los recorre en orden.
- **7 tarjetas de área** con estado (bien / atención / sin configurar) y el último cambio.
- **Últimos cambios** (de la bitácora): quién cambió qué, con «Deshacer» del cambio (guarda el valor anterior).

### 2 · Mi empresa · vista previa en vivo
- Formulario a la izquierda, **vista previa a la derecha** que cambia mientras se escribe: membrete del PDF, correo y
  carnet (Alternar PDF / Correo / Carnet). El campo cambiado se resalta también en la vista previa.
- Logos para fondo claro y oscuro; sin logo propio se usa el de Ecognia («Volver al logo del CRM»).
- **Barra fija** (`ck-barra-fija`): «N cambios sin guardar · cuáles», Descartar / Guardar; aviso al salir con cambios.

### 3 · Comunicación · canales y plantillas
- **Tarjetas de canal** con estado real (conectado, sin probar, token por vencer) y acción directa: «Probar», «Enviar
  correo de prueba», «Renovar token», «Escuchar voz» (ElevenLabs o Piper, ver §6 de módulos nuevos).
- **Línea de tiempo de avisos**: al agendar → 24 h antes → 2 h antes → resultados listos → cumpleaños; tocar un punto
  lo activa o abre su plantilla.
- **Editor de plantillas** con variables en chips (`{paciente}`, `{estudio}`, `{fecha}`, `{preparacion}`…) y la
  **burbuja de WhatsApp / correo** con datos de ejemplo. `{preparacion}` sale de la ficha del ítem (pedido de Carlos en
  `plan-items.md`: preparación en el recordatorio por WhatsApp y correo). «Enviarme una prueba».

### 4 · En el celular
- Inicio en una columna: buscador, puesta a punto y la lista de áreas con su punto de estado. Dentro de un área, las
  secciones en `PestanasGoo` y la vista previa debajo del formulario. Probado 240–1440 px (§1g).

## Reglas que se cumplen
- Kit y Personalizar: acento con `var(--ck-acc)`, contenedores `ck-card`, claro y oscuro (el lienzo muestra el oscuro).
- Permisos iguales al PHP por sección (`puede_configurar_*` / `superadmin`), `conAuth` en cada acción; cada guardado
  y cada «Deshacer» va a la bitácora con el valor anterior.
- Claves (SMTP, WhatsApp, IA, ElevenLabs) cifradas en el servidor, nunca se devuelven al navegador (solo «guardada ·
  termina en …4f2a»). Firmas y sellos en carpeta privada.
- Máximo 300 líneas por archivo: una subcarpeta por área (`modulos/configuracion/<area>/`) y una por sección en la API.
- Datos: `configuracion_clinica` y demás tablas pasan a `config.*` en PostgreSQL (migración nueva `039-*`).

## Rondas propuestas
1. **config-1 · base**: ficha de paridad de las 19 pestañas, esquema `config` (039), centro de configuración (buscador,
   puesta a punto, tarjetas, últimos cambios con deshacer), menú con las 7 áreas y redirecciones de `?tab=`.
2. **config-2 · Mi empresa** con vista previa en vivo (y los PDF del CRM leyendo el nuevo logo/datos).
3. **config-3 · Comunicación** (canales, avisos, plantillas con `{preparacion}`).
4. **config-4 · Seguridad y accesos** (roles y permisos como el CRM, sesiones).
5. **config-5 · Clínica** (las 8 pestañas clínicas).
6. **config-6 · Operación + Inteligencia** (lo de Ítems e Inventario ya hecho se muda aquí; IA y Eco).
7. **config-7 · Finanzas y fiscal** (contabilidad del CRM; lo nuevo se agrega con su módulo).

## Preguntas para Carlos
1. ¿Te gustan las **7 áreas** y cómo se agrupan las 19 pestañas? ¿Moverías alguna?
2. ¿El **sidebar** muestra las 7 áreas debajo del título «Configuración», o solo un ítem que abre el centro?
3. ¿**Deshacer** desde «Últimos cambios» para todos, o solo para administradores?
4. ¿La «Puesta a punto» la ve todo el que entra a Configuración o solo el superadmin?
