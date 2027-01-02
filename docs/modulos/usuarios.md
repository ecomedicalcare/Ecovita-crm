# Usuarios (`usuarios`)

## Origen en el CRM PHP
- **Sección en MAPA-CRM.md:** usuarios (y la parte de usuarios de «papelera»)
- **Pantallas:** `gestionar-usuarios.php`, `usuarios-permisos.php`, `ver-usuario.php`, `papelera-usuarios.php`
- **Acciones:** `api-usuarios.php`, `papelera-usuarios-actions.php` · ayudas `includes/funciones-usuarios.php`, `includes/permisos_catalogo.php`
- **JS/CSS:** `assets/js/gestionar-usuarios.js`, `assets/css/components/gestionar-usuarios.css`
- **Tablas:** `admin_users`, `auth_tokens`, `dispositivos_confianza`, `medicos`, `permisos`, `roles_permisos`, `sesiones_activas`, `papelera_usuarios`
- **Permisos:** solo superadministrador (`requiereSuperAdmin()`)

## Destino en Ecognia
| Parte | Archivo(s) |
|---|---|
| Tipos y Zod | `packages/shared/src/usuarios.ts` (+ acciones en `perfil.ts`) |
| Servicio | `apps/api/src/modulos/usuarios/` (`lista.ts`, `alta.ts`, `permisos.ts`, `resumen.ts`) y `modulos/perfil/admin.ts` (acciones sobre una cuenta) |
| Endpoints | `apps/api/src/app/api/usuarios/` (`route.ts`, `disponible`, `generar-password`, `[id]/…`) |
| Pantalla | `apps/web/src/modulos/usuarios/` · estilos `kit/estilos/ecovita/usuarios.css` |
| Registro | entrada `usuarios`, ruta `/gestionar-usuarios`, `soloSuperadmin` |

## Reestructuración (regla de Carlos: se preservan las funciones; estilo y orden se rehacen)
- «Ver perfil» abre el perfil de la persona en `/perfil/:id` (perfil-3), donde también están todas las acciones de su cuenta.
- El límite de dispositivos se cambia en ese perfil › Seguridad (igual que en el CRM, que enlazaba a `perfil.php?id=X#security`).
- La contraseña temporal usa una ventana del kit con el medidor de la política (en el CRM era un cuadro de SweetAlert).
- «Conectados» y las sesiones de cada fila cuentan también las sesiones abiertas en Ecognia, no solo las del CRM.
- La lista usa la caché (`lib/consulta.ts`): aparece al instante al volver y conserva búsqueda, rol y estado.

## Rondas
- **usuarios-1 ✅** pestaña Usuarios: pulso, lista en vivo, nuevo/editar y menú de acciones.
- **usuarios-2 ✅** editor de permisos por persona y «Permisos por defecto» de cada rol.
- **usuarios-3 ✅** Solicitudes de acceso y papelera de usuarios (como pestaña).

## Lista de paridad

### Pantalla
- [x] Solo superadministrador; sin caché (`no-store`)
- [x] Encabezado: «Reglas de seguridad» (abre Configuraciones › Seguridad del CRM hasta que se migre) y «Nuevo usuario»
- [x] Pulso: cuentas activas (barra por rol, inactivas), conectados en 15 min, solicitudes (lleva a su pestaña), con 2FA (% y anillo)
- [x] Pestañas Usuarios · Solicitudes · Permisos por defecto, con contadores y `?tab=`
- [x] Filtros: buscador (atajo «/»), rol, chips Todos / Activos / Inactivos / Bloqueados
- [x] Fila: foto o iniciales, «Tú», «Médico», @usuario · correo, rol, señales (2FA activa / exigida / sin ella, Google, bloqueada, cambio pendiente, invitación sin aceptar), «Conectado ahora» o último acceso, dispositivos «N de M», estado
- [x] Pie «N usuario(s) · N activo(s)» y «En vivo»: se actualiza sola cada 30 s si no hay nada abierto encima
- [x] En tu propia fila solo «Ver perfil»
- [x] `?permisos=ID` abre el editor de permisos de esa persona

### Acciones (`api-usuarios.php`)
- [x] `listar`, `estadisticas` — `GET /api/usuarios`
- [x] `obtener` — `GET /api/usuarios/:id` (perfil-3)
- [x] `verificar_username`, `verificar_email` — `GET /api/usuarios/disponible`
- [x] `generar_password` — `GET /api/usuarios/generar-password`
- [x] `crear` — invitación por correo (72 h, un solo uso) o contraseña temporal; plantilla de permisos del rol; log
- [x] `actualizar` — nombre, correo, teléfono, rol (plantilla si cambia; último superadmin protegido; aviso al correo anterior)
- [x] `cambiar_estado`, `enviar_reset`, `temporal` / `resetear_password`, `forzar_cambio`, `desbloquear`, `cerrar_sesiones`, `quitar_2fa` (perfil-3)
- [x] `reenviar_invitacion`, `aplicar_plantilla` («Restablecer permisos a su plantilla»)
- [x] `plantillas`, `guardar_plantilla` (con «aplicar también a las cuentas con ese rol»), `restaurar_plantilla` — `GET/POST /api/usuarios/plantillas`
- [x] `usuarios-permisos.php` (ver / guardar permisos de una persona, con log de antes/después) — `GET/PUT /api/usuarios/:id/permisos`
- [x] `aprobar` (rol + plantilla + correo; exige correo confirmado), `rechazar` (borra; aviso por correo opcional) — `POST /api/usuarios/:id/solicitud`
- [ ] `subir_foto` (también la usa Mi perfil) → pendiente: las fotos viven en la carpeta del CRM (`uploads/avatars`); se decide dónde guardarlas cuando se migre el almacenamiento de archivos
- [x] Papelera: `mover_papelera` (motivo, cierra sesiones, guarda permisos), `restaurar` / `restaurar_masivo`, `eliminar_permanente` / `eliminar_masivo`, `vaciar_papelera`, `detalle` — `POST /api/usuarios/:id/papelera`, `GET/POST /api/usuarios/papelera`, `GET /api/usuarios/papelera/:pid`. Desde pap-4, borrar para siempre y vaciar solo en la Papelera general

### Editor de permisos (usuarios-2)
- [x] Catálogo real agrupado por áreas (`GRUPOS_PERMISOS`) con barra de áreas y anillos de avance; ir a un área, plegar
- [x] Interruptor por permiso, por módulo y por área (con «a medias»); dependencias: encender exige lo que necesita, apagar arrastra lo que depende
- [x] Buscador (esconde áreas y módulos sin coincidencias); Todo / Nada; «Aplicar plantilla» de cualquier rol
- [x] «N de M activos · cambios sin guardar · distinto de su plantilla»; punto ámbar en lo que cambió; cerrar con cambios pide confirmación
- [x] El superadministrador no se edita (siempre tiene todo)
- [x] Desde la fila, desde el perfil de la persona (pestaña Permisos › «Editar permisos») y al crear un usuario («¿Ajustar sus permisos ahora?»)
- [x] Permisos por defecto: los tres roles con su «N/M», guardar (opcional: aplicar a las cuentas con ese rol), restaurar de fábrica

### Solicitudes y papelera (usuarios-3)
- [x] Solicitudes: solo las que confirmaron su correo; «N persona(s) aún no confirman su correo»; nota de la persona; rol a elegir (Solo lectura por defecto)
- [x] Papelera: en papelera, expiran en 7 días, retención 90; búsqueda; 20 por página; selección múltiple; días restantes en ámbar (≤ 14) y rojo (≤ 7); detalle con los permisos que tenía
- [x] No se manda a la papelera a uno mismo ni al último superadministrador activo; al mover se cierran sus sesiones y se olvidan sus dispositivos y enlaces
- [x] Las fechas (creación, último acceso) se conservan exactas al ir y volver de la papelera

### Validaciones y reglas
- [x] Usuario 3–40 (letras, números, punto, guion bajo), único; correo válido y único; nombre obligatorio (máx. 120)
- [x] Contraseña temporal con la política de Configuraciones › Seguridad; nunca se envía una contraseña por correo
- [x] No se puede actuar sobre la propia cuenta desde aquí (va en Mi perfil); siempre queda un superadministrador activo
- [x] Usuario sugerido a partir del nombre («Dra. Ana María Pérez» → `amaria`, igual que el CRM)

### Correo
- [x] Invitación («Te invitaron al CRM») y enlace para restablecer; si el SMTP falla se avisa y queda «Reenviar invitación»

### Diseño
- [x] Celular · [x] Tablet · [x] Escritorio · [x] Claro · [x] Oscuro (sin ancho de más)

## Diseño normalizado al kit
Pestañas `PestanasGoo`, tabla `ck-table` (pasa a tarjetas), filtros `ck-filters`/`ck-chips`, menú `abrirMenu`, modales `Modal`.
Propio del módulo (acento `#4338ca`): tarjetas del pulso, etiqueta del rol, señales de seguridad y los selectores de rol / modo.

## Diferencias aceptadas
- La papelera de usuarios es la pestaña «Papelera» (en el CRM era otra página); `/papelera-usuarios` lleva ahí.
- Restaurar no pisa otra cuenta: si el usuario o el correo ya los usa otra persona, no se restaura (el CRM lo intentaba y fallaba).
- La foto de perfil todavía se cambia en el CRM actual (ver `subir_foto`).
- Los permisos nuevos se aplican en menos de 15 minutos a quien ya está dentro de Ecognia (al renovar su sesión); en el CRM, en menos de 2.

## Notas para soporte
- Las acciones sobre una cuenta viven en `modulos/perfil/admin.ts` y las comparten esta pantalla y el perfil de otra persona.
- Después de cualquier cambio se llama `invalidar('/api/usuarios')`: refresca la lista y los perfiles abiertos.

## usuarios-4 · rediseño pedido por Carlos
- **Editor de permisos en tres capas**: barra de filtros (buscar, conteo, aplicar plantilla, Todo / Nada) → pestañas
  líquidas por área (con su color, avance «n/total» y aviso de cambios sin guardar) → el área elegida, con cabecera plana y
  las tarjetas de sus módulos. Sin cajas dentro de cajas. Al buscar, salen todas las áreas que coinciden.
- **«Permisos por defecto»**: roles, editor y barra de guardar como secciones separadas (la barra queda fija abajo).
- **Se quitó la pestaña Papelera**: lo que se borra va a la **Papelera general** (módulo `papelera`, que en el CRM ya incluye
  usuarios). «Mover a la papelera» sigue en el menú de cada fila; desde pap-5 se ve, se restaura y se
  borra solo ahí (pestaña Usuarios, con correo, último acceso y permisos en el panel Ver).

## con-6 · Paneles por perfil (25-dic-2026)
- Pestaña nueva «Paneles por perfil»: qué tarjetas del panel trae cada perfil (detalle en `dashboard.md`, con-6). Las de
  una persona se eligen en su fila › «Panel principal».
- Una cuenta sin `origen` anotado ya sale en la lista.
- «Permisos por defecto», la cabecera y «Panel principal» pasaron a Tailwind; el resto de la pantalla sigue en su ronda.

## Parte B · Interfaz M0–M7 (26-dic-2026)
Módulo 13 de `docs/plan-ui-por-modulo.md` (los chicos), junto con Usuarios, Perfil, Contactos, Seguros, Reportes, Ayuda,
Certificación y la copia de pacientes.
- **M1:** sin hoja CSS propia ni clases `ck-*`; piezas del kit (Pagina, CabeceraPagina, Tabla, TarjetaCifra, Campo,
  Seleccion, Fecha, Insignia, Aviso, Chip, Vacio, Paginacion). Tokens en `estilos/tokens-finanzas.css`.
- **M2:** barras y mapas de calor con `GraficaBarras`/`MapaCalor` (2D·3D); rankings con `ListaBarras`.
- **M4:** usuarios sin salto (CLS 0,164 → 0,011); Mi perfil carga Seguridad y Actividad aparte; Certificación precarga.
- **M7:** guardian-espaciado aplicado (una acción principal, relleno igual, radios internos menores); pruebas
  `packages/shared/test/contactos-seguros.test.ts`, `seguros-redondeo.test.ts`, `apps/web/test/m13-reportes-perfil.test.ts`
  y `e2e/flujos/61-modulo13-pantallas.spec.ts`.
