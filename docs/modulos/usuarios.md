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
- **usuarios-2:** editor de permisos por persona y «Permisos por defecto» de cada rol.
- **usuarios-3:** Solicitudes de acceso y papelera de usuarios.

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
- [ ] `?permisos=ID` abre el editor de permisos de esa persona → usuarios-2

### Acciones (`api-usuarios.php`)
- [x] `listar`, `estadisticas` — `GET /api/usuarios`
- [x] `obtener` — `GET /api/usuarios/:id` (perfil-3)
- [x] `verificar_username`, `verificar_email` — `GET /api/usuarios/disponible`
- [x] `generar_password` — `GET /api/usuarios/generar-password`
- [x] `crear` — invitación por correo (72 h, un solo uso) o contraseña temporal; plantilla de permisos del rol; log
- [x] `actualizar` — nombre, correo, teléfono, rol (plantilla si cambia; último superadmin protegido; aviso al correo anterior)
- [x] `cambiar_estado`, `enviar_reset`, `temporal` / `resetear_password`, `forzar_cambio`, `desbloquear`, `cerrar_sesiones`, `quitar_2fa` (perfil-3)
- [x] `reenviar_invitacion`, `aplicar_plantilla` («Restablecer permisos a su plantilla»)
- [ ] `plantillas`, `guardar_plantilla`, `restaurar_plantilla` y `usuarios-permisos.php` (ver / guardar permisos) → usuarios-2
- [ ] `aprobar`, `rechazar` → usuarios-3
- [ ] `subir_foto` (también la usa Mi perfil) → usuarios-3
- [ ] Papelera: `mover_papelera`, `restaurar`, `eliminar_permanente`, masivos, `vaciar_papelera` → usuarios-3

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
- «Permisos» de la fila abre el resumen de permisos en el perfil de la persona hasta que llegue el editor (usuarios-2).
- «Solicitudes» y «Permisos por defecto» muestran un aviso con el enlace al CRM actual hasta sus rondas.
- «Mover a la papelera» no aparece en el menú hasta usuarios-3 (se sigue haciendo en el CRM actual).

## Notas para soporte
- Las acciones sobre una cuenta viven en `modulos/perfil/admin.ts` y las comparten esta pantalla y el perfil de otra persona.
- Después de cualquier cambio se llama `invalidar('/api/usuarios')`: refresca la lista y los perfiles abiertos.
