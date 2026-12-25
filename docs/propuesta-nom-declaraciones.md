# Propuesta nom-7d · Declaraciones de la nómina (TSS, IR-3, IR-13, DGT-3 y DGT-4)

Estado: **aprobada por Carlos (15-dic-2026, «Apruebo lo recomendado») y construida en nom-7d.** Cambio al construir: las novedades no llevan tabla propia; salen de la ficha y del historial de salarios y solo se guardan las quitadas (en la fila de la declaración). Plan:
[`plan-nomina.md`](plan-nomina.md), fila «nom-5 Declaraciones» (la etiqueta nom-5 ya se usó para los pendientes FIN, y
nom-6 para los formatos de banco; esta ronda se llamará **nom-7d** en las ramas). Antes: nom-4 (pago y volante) y nom-6
(formatos de banco).

## 1. Qué entra
- **TSS · autodeterminación mensual:** el archivo del mes para subir al SUIR+, con el sueldo cotizable, el ISR y los
  ingresos exentos de cada empleado, sumando las quincenas aprobadas de ese mes.
- **TSS · novedades:** ingresos, salidas, cambios de salario y (cuando exista la ronda de vacaciones y licencias, nom-6 del plan) las
  licencias, juntadas solas desde la ficha del empleado.
- **IR-3 (DGII):** el resumen del mes para presentarlo y pagarlo antes del día 10.
- **IR-13 (DGII):** el resumen anual por empleado.
- **DGT-3 y DGT-4 (Ministerio de Trabajo, SIRLA):** la planilla anual del personal fijo y sus cambios.
- **Calendario fiscal:** avisos antes de cada vencimiento y la marca de «presentada» con su número de confirmación.
- **Pago a la TSS y a la DGII:** con Tesorería y su asiento, que salda las cuentas «por pagar» que dejó nom-4.
- No entra: la regalía (nom-7), las vacaciones y licencias (nom-6 del plan), la liquidación (nom-8) ni los honorarios
  (hon-4, IR-17 y 606).

## 2. Lo que no está publicado (igual que con los bancos)
Los diseños de registro oficiales de la TSS (archivo AM y NV, con encabezado **E**, detalle **D** y sumario **S**) y
los del SIRLA no tienen una guía técnica pública vigente que se pueda verificar; lo que hay en internet son instructivos
viejos y de terceros. Por eso propongo lo mismo que con los bancos: **un formato de fábrica marcado «por confirmar»,
hecho con el mismo editor de columnas de nom-6** (ancho fijo o separado, cabecera, detalle y pie), que usted o su
contador ajustan con el instructivo vigente que le dé la TSS al registrar la empresa. El motor `archivoBanco` ya sabe
hacer E/D/S de ancho fijo; se reutiliza con campos nuevos.

## 3. Decisiones para Carlos (lo recomendado va primero)
| # | Pregunta | Recomendado | Otra opción |
|---|---|---|---|
| D1 | Archivo de autodeterminación | **Formato de fábrica E/D/S «por confirmar», editable** con el editor de nom-6 | Esperar el instructivo oficial antes de construir |
| D2 | ¿De dónde salen las novedades? | **Solas**: al guardar ingreso, salida o cambio de salario en la ficha queda una novedad pendiente; se revisan y se exportan juntas | Escribirlas a mano cada mes |
| D3 | IR-3 | **Sin archivo propio**: la DGII toma el detalle del archivo de la TSS; Ecognia muestra el total retenido del mes para la Oficina Virtual y registra el pago | Un archivo IR-3 aparte (confirmarlo con su contador) |
| D4 | IR-13 | **Resumen anual por empleado en Excel y PDF** (sueldo, exento, ISR retenido por mes) | Solo el total |
| D5 | DGT-3 y DGT-4 | **Planilla en Excel con las columnas del SIRLA «por confirmar»**; DGT-4 con los cambios desde la última DGT-3 | Solo un listado para copiar a mano |
| D6 | Vencimientos | **Configurables** en Parámetros, con los de hoy por defecto: TSS el 3.er día hábil, IR-3 el día 10, IR-13 y DGT-3 en sus fechas del año; aviso en Nómina y en las notificaciones 5 días antes | Fechas fijas en el código |
| D7 | Pago | **Con Tesorería y asiento**: Debe TSS por pagar / ISR retenido por pagar / INFOTEP por pagar · Haber Banco, con el 0,20 % si es transferencia | Solo marcar «pagada», sin asiento |
| D8 | Permiso | **Nuevo `puede_declarar_nomina`** (para el contador); quien aprueba la quincena puede declarar, pero no pagar su propia declaración (como D8 de nom-4) | Usar `puede_pagar_nomina` |

## 4. Datos (migración 106)
- `nomina.novedades`: empleado, tipo (`ingreso`, `salida`, `salario`, `licencia`), fecha, antes y después (JSON),
  `declaracion_id` cuando se exporta, `deleted_at`.
- `nomina.declaraciones`: tipo (`tss_am`, `tss_nv`, `ir3`, `ir13`, `dgt3`, `dgt4`), período, estado (`borrador`,
  `exportada`, `presentada`, `pagada`), monto, huella del archivo, número de confirmación, presentada por y en, asiento
  y origen del pago.
- Configuración por centro: `nom_tss_formato`, `nom_dgt_formato` y `nom_vencimientos` (JSON, como `nom_banco_config`).
- Nada de salarios en el registro de la bitácora: solo qué se exportó, quién y cuándo (exportación estricta, SEG-7).

## 5. Pantallas
- Nueva pestaña **Declaraciones** en Nómina: lista de los meses con el estado de cada declaración (etiquetas del kit),
  el próximo vencimiento arriba y, por fila, «Archivo», «Marcar presentada» y «Pagar».
- **Novedades pendientes**: tabla con lo que entra en el próximo archivo; se puede quitar una novedad con motivo.
- En **Parámetros**: el formato de la TSS y el del SIRLA (el mismo modal de nom-6) y los vencimientos.

## 6. Pruebas
- shared: el archivo E/D/S con 2 empleados ficticios (anchos, sumario con cantidad y totales), la suma de las dos
  quincenas del mes, el resumen IR-13 y el cálculo de cada vencimiento (3.er día hábil con feriados).
- API: permisos, que no se exporte un mes con quincenas sin aprobar, novedades automáticas al editar la ficha, el pago
  con su asiento y la regla de quién no puede pagar.
- Antes de cerrar el módulo Nómina: `probador-botones`, `escritor-pruebas-modulo` y `guardian-espaciado`.

## 7. Fuentes consultadas
- [Instructivo de envío del IR-3, DGII](https://dgii.gov.do/publicacionesOficiales/bibliotecaVirtual/contribuyentes/retencionesRetribucionesComplementarias/Documents/4-IR-3.pdf)
- [Fechas de pago de los impuestos, DGII](https://dgii.gov.do/cicloContribuyente/obligacionesTributarias/declaracionPagoImpuestos/Paginas/PagodeImpuesto.aspx)
- [Archivos de la TSS, instructivo de un tercero (2021)](https://www.spn.com.do/documentos/GI-I-047.pdf)
- [Instructivo de las planillas DGT-3 y DGT-4 en el SUIR (antiguo)](https://docplayer.es/2857053-Instructivo-para-presentacion-de-plantillas-ministerio-de-trabajo-dgt-3-dgt-4-en-el-sistema-unico-de-informacion-y-recaudo-suir.html)
