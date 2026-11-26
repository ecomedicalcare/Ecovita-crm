# Etapa 1 · Código (lo simple, todo el CRM)

> Agente: auditor-codigo (solo lectura), 26-nov-2026, sobre `4e30cfd`. Todo toca lo ya migrado: **primero se le muestra a
> Carlos** (CLAUDE.md) y se arregla en rondas cortas.

## Resumen
| Revisión | Resultado |
|---|---|
| Límite de 300 líneas | ✓ Pasa. En el tope exacto: `modulos/registro.ts` y `medicolegal/firma/css/ci-1.css`. `agenda/reporte/plantilla.html` (590) no lo revisa el script. 892 líneas de más de 250 caracteres. |
| `tsc` | El agente no tenía `node_modules`; la sesión principal lo corrió después con `npm ci`: web y API en verde. `packages/shared` depende sin declararlo de `@types/node` (#19). |
| `any` / `@ts-ignore` | 4 `any` (todos en `kit/temaChart.ts`); 0 `@ts-ignore`. 34 `as unknown as`. |
| `exhaustive-deps` silenciado | 123 en la web: la deuda más grande. |
| Huérfanos / exportaciones sin uso | 0 archivos huérfanos; 34 exportaciones sin uso. |
| Errores tragados | 0 `catch` vacíos literales; ≈110 `.catch(() => undefined/null)` y ≈40 `catch { … }`, casi todos razonables; los peligrosos abajo. |
| `console.log` / TODO / ortografía | Sin hallazgos reales. |

**Lo más importante:** (1) varias capas de la API convierten errores de la base en «lista vacía» (pacientes, médicos, usuarios, avisos de NCF): esconde fallos y permite duplicados; (2) el dinero se redondea de dos maneras; (3) una transferencia de Tesorería puede quedar sin asiento y sin aviso; (4) un corte de red de segundos cierra la sesión; (5) «Nueva cita» del encabezado nunca abre el modal; (6) los «Deshacer» de Tareas fallan sin avisar.

## Hallazgos
| # | Sev. | Módulo | Evidencia | Qué falla | Arreglo propuesto | Estado |
|---|---|---|---|---|---|---|
| 1 | alta | Pacientes, Médicos, PACS, Médico-legales (API) | `api/modulos/pacientes/filtros.ts:85-89` (`sel`/`uno` con `.catch(() => [])`), usado en 20 archivos (`pacientes/duplicados.ts:61,69`, `guardar.ts:98`, `medicos/*`, `pacs/lista/*`) | Un error de PostgreSQL se vuelve `[]`: «sin duplicados» y paciente repetido; «no existe» en vez de 500; listas vacías | Usar `sel`/`uno` de `lib/pg.ts` directo; tolerancia solo explícita | **arreglado** (ronda A): los envoltorios dejan pasar el error. Al probar salieron 3 fallos que estaban escondidos: ficha del paciente (`sv_ta_*`, `diagnostico_cie10` no existen), ficha del médico (`evaluaciones_medicas`) y guardar médico (`especialidad`). Ya están corregidos |
| 2 | alta | Finanzas | `shared/ventas.ts:27` y `fiscal/ecf/xml.ts:17` con `EPSILON`; `ventas/caja.ts:16`, `contabilidad/reportes.ts:12`, `reportes2.ts:16`, `cierreAnual.ts:15`, `tesoreria/comun.ts:19`, `maestros/estadoCuenta.ts:14` sin él | 1.005 → 1.01 en factura y 1.00 en caja/contabilidad: descuadres de RD$0.01 | Una sola `redondear2` en `packages/shared` | **arreglado** (ronda A): `redondear2` en `packages/shared` (método decimal; 1.005→1.01, 0.285→0.29, −2.675→−2.68, montos grandes); reemplaza 12 copias, también en Agenda, Gasto Express y POS |
| 3 | alta | Tesorería | `tesoreria/movimientos.ts:91` `diarioMov(c).catch(() => null)` | Transferencia con cuenta contable sin «Diario para movimientos» se guarda sin asiento ni aviso; un fallo SQL deja la `tx` abortada | Dejar que lance su error o validar antes de la `tx` | **arreglado** (ronda A): solo se tolera la falta del diario y se dice en el mensaje y la bitácora; un error de la base ya no se esconde |
| 4 | media | Sesión (web) | `web/lib/api.ts:64-75` + `auth/AuthContext.tsx:39,47` | Un corte de wifi en la renovación cierra la sesión | Distinguir 401/403 de «sin red» (reintentar) | **arreglado** (ronda B): un fallo de red o 5xx al renovar ya no cierra la sesión (reintenta 15/30/60/120/240 s); solo 401/403 la termina |
| 5 | media | Encabezado / Agenda | `marco/nuevaCita.ts:7` (nunca se llama) + `encabezado/Encabezado.tsx:82` | «Nueva cita» solo navega a `/agenda` | Navegar con `?nueva=1` y que `useEnlaces` reaccione | **arreglado** (ronda B): abre `/agenda?nueva=1` y la Agenda reacciona aunque ya se esté en ella (probado) |
| 6 | media | Tareas | `tareas/PaginaTareas.tsx:43,51,60`, `ModalTarea.tsx:43`, `Bandeja.tsx:26`, `agenda/tareas/useTareasAgenda.ts:25` | «Deshacer» sin `catch`: falla en silencio | `.catch((e) => toast('error', …))` | **arreglado** (ronda B): los «Deshacer» avisan si fallan |
| 7 | media | Contabilidad | `contabilidad/EditorAsiento.tsx:25` | Si la carga falla, el editor queda vacío para siempre | `catch` + `EstadoCarga` con «Reintentar» | **arreglado** (ronda B): `FalloLinea` con «Reintentar» |
| 8 | media | Fiscal (NCF) | `fiscal/avisosNcf.ts:12-21` | Si la consulta falla, no avisa de NCF vencidos o agotados | Registrar y avisar «no se pudo revisar» | **arreglado** (ronda A): se registra el fallo (la campanita no se cae) |
| 9 | media | Usuarios / Perfil (API) | `usuarios/lista.ts:10-17`, `perfil/sesiones.ts:13-19`, `perfil/actividad.ts:11-17` | Igual que #1 en pantallas de seguridad | Usar `sel` directo | **arreglado** (ronda A) |
| 10 | media | e-CF | `fiscal/ecf/guardar.ts:22-23` | Certificado y clave sin `tx`: puede quedar el certificado nuevo con la clave vieja | Guardar ambos en una `tx` | **arreglado** (ronda A): certificado y clave en una `tx` |
| 11 | media | Pacientes › Ficha | `pacientes/ficha/Listas.tsx:119` | PDF bloqueado o con error: no pasa nada | `toast` del error | **arreglado** (ronda B) |
| 12 | media | Duplicado (web) | Búsqueda con espera copiada en 20 páginas (220–650 ms) | La búsqueda se siente distinta en cada módulo | Hook del kit `useBusquedaDiferida` | pendiente |
| 13 | media | Duplicado (API) | `err = () => new HttpError(…)` definido 19 veces con estados distintos | Fiscal importa el de Ventas | Un `errValidacion()` en `lib/http.ts` | pendiente |
| 14 | media | API | `pacientes/filtros.ts:93-94` `hayTabla`/`hayColumna` siempre `true` (54 usos) | Ramas muertas de la época MySQL | Quitarlas | revisado (ronda A): se comprobaron contra la base los 48 supuestos de `hayTabla`/`hayColumna`/`colMedico`; solo `clinico.medicos.especialidad` era falso (corregido). Quitar el código muerto queda para la ronda de limpieza |
| 15 | media | Efectos (web) | 123 `exhaustive-deps` silenciados (p. ej. `agenda/enlaces.ts:39`) | Datos viejos sin que se note | Revisar por módulo en la etapa 3 | pendiente |
| 16 | baja | Límite de líneas | `registro.ts` y `ci-1.css` en 300 | El próximo registro pone el CI en rojo | Dividir por área | pendiente (el POS se registró en `main.tsx`) |
| 17 | baja | Límite de líneas | `agenda/reporte/plantilla.html` (590); `tools/limite-lineas.mjs:10` no revisa `.html` | La regla no se aplica | Incluir `.html` o separar | pendiente |
| 18 | baja | Límite de líneas | 892 líneas de más de 250 caracteres | Se cumple el límite apretando sentencias | Tope de ancho en el script | pendiente |
| 19 | baja | Tipos (shared) | `shared/finanzas-ecf-envio.ts:34-35` + `tsconfig` sin `@types/node` | Compila solo por la API | Declarar `DOM` o `@types/node` | pendiente |
| 20 | baja | Tipos (kit) | `kit/temaChart.ts:10-42` | Sin chequeo de tipos de Chart.js | Tipos de `chart.js` | pendiente |
| 21 | baja | Tipos | `api/app/api/notas/[accion]/route.ts:36`, `evaluaciones/[accion]/route.ts:60` y otros `as unknown as` | Cuerpo sin validar con zod | Validar con zod | pendiente |
| 22 | baja | Claves de lista | `contabilidad/EditorAsiento.tsx:58`, `ventas/doc/Lineas.tsx:28`, `historia/consulta/Paso3.tsx:53`… | `key={i}` en filas que se quitan (Autocompletar pegado a otra línea) | `uid` por línea | pendiente |
| 23 | baja | Errores tragados (web) | `historia/PaginaHistoria.tsx:45`, `certificados/validar/PaginaValidarCert.tsx:31,44`, `certificados/detalle/PaginaDetalle.tsx:27`… | Enlaces directos que fallan sin aviso | `toast` / mensaje en la página | **arreglado** (ronda B): avisan con `toast` (el centro de la página pública de validación queda igual: es adorno) |
| 24 | baja | Errores tragados (API) | `configuracion/secciones.ts:58,67,81,95`, `servicios.ts:22,37`, `horarios.ts:45`, `clinica.ts:36`, `plantillas/servicio.ts:43,66` | Contadores en 0 sin registro | Registrar el error | **arreglado** (ronda A): `anotar()` en `lib/http.ts` registra el error y devuelve el valor por defecto |
| 25 | baja | Código muerto | `api/lib/auth/cuenta.ts:55` `revocarSesion` (además no filtra `revocado_en IS NULL`) | Versión menos segura disponible | Borrar | pendiente |
| 26 | baja | Código muerto | `usuarios/papelera.ts:121` `hayPapelera` | Sin uso | Borrar | pendiente |
| 27 | baja | Código muerto | `marco/encabezado/Buscador.tsx:275`, `inventario/pdf/acciones.ts:34` `descargarComprobante`, `medicolegal/util.ts:28,31`, `pacs/.../geometria.ts:11,64`, `reporte-salud/graficas.ts:8` | Sin uso (`descargarComprobante` puede ser un botón que falta: etapa 2) | Borrar o conectar | pendiente |
| 28 | baja | Código muerto (shared) | `validaciones.ts:11-29`, `alcanzaParaEmpresa` y otras 9 | Lógica repetida en otro lado | Borrar o usarlas | pendiente |
| 29 | baja | Tipos sin uso | `VistaAgenda`, `LoginRequest`, `Paginado`… | — | Borrar o usar `Paginado` común | pendiente |
| 30 | baja | Consola | `pacientes/filtros.ts:87` registra 160 caracteres del SQL | Riesgo de datos en el registro | Desaparece con #1 | **arreglado** con #1 |

## Orden de arreglo sugerido
#1 + #9 + #24 juntos («no tragar errores de SQL»), luego #2 (redondeo único con prueba de 1.005 y 0.285), #3, #4, #5, #6 y #7. Lo demás, en una ronda de limpieza.
