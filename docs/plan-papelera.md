# Plan de la Papelera (mini papelera por módulo + Papelera general)

> **Estado: propuesta (29-nov-2026).** Pedido de Carlos: hacerla **desde cero**, para casi todos los módulos. Cada módulo
> tiene una **mini papelera** donde lo borrado queda **24 horas**; después pasa sola a la **Papelera general**. Rondas
> `pap-0` … `pap-4`. Reemplaza `papelera.php`, `papelera-actions.php`, `PapeleraService.php` y los 3 crons de limpieza del CRM.

## 1. Por qué desde cero
- El PHP movía lo borrado a tablas aparte (`papelera_citas`, `logs_eliminados`…). Cada módulo tenía su versión y su CSS.
- En Ecognia **todo lo borrado ya queda en su propia tabla** con `deleted_at`, `deleted_by` y `motivo_borrado`
  (`docs/postgres/plan.md`). La papelera es solo una **vista** sobre eso: no se copia nada.
- Hoy 5 pantallas todavía abren `papelera.php` del CRM: PACS, Ítems, Notas, Evaluaciones y Pacientes. Con esto se acaban.

## 2. Cómo funciona
```
Borrar → mini papelera del módulo (24 h, «Deshacer» a un toque)
       → Papelera general (restaurar, ver detalle, borrar para siempre)
       → al vencer su plazo: borrado definitivo (cron), solo lo que la ley permite
```
- **Mini papelera** (pieza nueva del kit, `PapeleraModulo`): botón con contador en la cabecera del módulo y un panel con
  lo borrado en las últimas 24 h. Cada fila muestra quién lo borró, cuándo, el motivo y cuánto falta para que pase a la
  general. Tiene Restaurar y Ver. El aviso al borrar lleva «Deshacer».
- **Papelera general** (`/papelera`, en Configuraciones › Sistema y en el menú de quien tenga permiso): pulso (total por
  módulo, lo que vence esta semana), filtros (módulo, quién, fechas, texto), lista `.ck-lista` con selección, restaurar en
  lote, detalle con el antes, borrar para siempre y vaciar por módulo. Exportar queda en la bitácora.
- **24 horas** es un ajuste (Configuraciones › Sistema), igual que el plazo de la general por tipo (de fábrica, 30 días).
  Lo que pasa a la general no se mueve: solo cambia dónde se muestra (`deleted_at` de más de 24 h).
- **Archivos** (PACS, estudios, firmas, adjuntos): al borrar, el archivo se queda en la carpeta privada. Al borrar para
  siempre, se borra también del disco. Nunca se sirve un archivo borrado fuera de la papelera.
- **Restaurar en cascada:** una cita vuelve con sus estudios; un paciente avisa qué de lo suyo también está borrado y deja
  elegir. Si el registro choca con otro activo (por ejemplo, la misma cédula), se avisa y no se restaura a ciegas.

## 3. Lo que nunca se borra para siempre solo
- **Expediente clínico** (historia, consultas, evaluaciones, notas, informes PACS, médico-legales firmados): se conserva el
  plazo que diga la ley (reglamento del expediente clínico del MISPAS; lo confirma `asesor-legal`, decisión P3). Antes de
  eso, «borrar para siempre» no aparece.
- **Fiscal** (facturas, e-CF, NCF, asientos): no se borran; se **anulan** (Ventas y Contabilidad ya lo hacen así). No entran
  en la papelera.
- **Bitácora**: nunca se borra.

## 4. Módulos que entran (registro único `TIPOS_PAPELERA` en `packages/shared`)
Pacientes, Agenda (citas y lista de espera), Tareas, Médicos, Usuarios, Historia clínica, Evaluación médica, Notas de
evolución, Certificados, Recetas y Órdenes, Médico-legales (plantillas y documentos sin firmar), Plantillas, Vademécum,
PACS (estudios, imágenes e informes), Empresas, Ítems, Inventario (artículos, almacenes), Contactos, Compras (borradores),
Gasto Express, Tesorería (movimientos no conciliados) y Configuración (feriados, plantillas de correo).

Cada tipo declara: tabla, título y resumen de la fila, módulo y acento, permisos (ver, restaurar, borrar para siempre),
dependencias para la cascada, archivos que lleva y si es clínico o fiscal (§3).

## 5. Permisos (los del PHP, más los de cada módulo)
- `puede_ver_papelera` (Papelera general), `puede_restaurar_citas` («Restaurar elementos»), `puede_eliminar_permanente` y
  `puede_vaciar_papelera`, como en el PHP.
- La mini papelera de cada módulo usa los permisos que el módulo ya tiene (`puede_ver_papelera_pacientes`,
  `puede_restaurar_pacientes`…). Quien borró algo puede deshacerlo en sus 24 h aunque no tenga permiso de papelera.

## 6. Rondas
| Ronda | Contenido | Hecho cuando |
|---|---|---|
| **pap-0** | Ficha `docs/modulos/papelera.md` con la paridad del PHP. Revisar tabla por tabla que todo borrado use `deleted_at`. `asesor-legal`: plazos de conservación. Bocetos en `/kit` (mini papelera y general) | Carlos aprueba los bocetos |
| **pap-1** | API: registro `TIPOS_PAPELERA`, listar (por módulo y general), detalle, restaurar (con cascada y choques), borrar para siempre con sus archivos, vaciar. Ajustes de plazos. Todo a la bitácora | `revisar-rutas` en verde; probado con cada tipo y datos ficticios |
| **pap-2** | Kit: `PapeleraModulo` y el aviso con «Deshacer». Se cambia en todos los módulos: se quitan las papeleras propias y los enlaces a `papelera.php` | Ningún botón abre el CRM; `auditar-kit` sin ✗ |
| **pap-3** | Página `/papelera`: pulso, filtros, lista, lote, detalle, exportar | Responsive 240–1440, claro y oscuro |
| **pap-4** | Cron de limpieza en `/api/cron/agenda`: borrado definitivo de lo vencido (menos lo de §3), con informe al administrador | Prueba con fechas simuladas; nada clínico ni fiscal se borra |

## 7. Decisiones para Carlos
- **P1.** ¿Mini papelera de 24 h y Papelera general de **30 días** de fábrica (ajustable por tipo)?
- **P2.** ¿Quien borró algo puede deshacerlo en sus 24 h aunque no tenga permiso de papelera? Recomendado: sí.
- **P3.** Expediente clínico y documentos firmados: ¿nunca se borran para siempre desde la papelera, solo al vencer su plazo
  legal? Recomendado: sí.
