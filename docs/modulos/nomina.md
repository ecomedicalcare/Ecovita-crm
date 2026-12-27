# Nómina, honorarios médicos y ponche (`nomina`)

Módulo nuevo de Ecognia (no viene del sistema anterior). Plan: [`../plan-nomina.md`](../plan-nomina.md); su §0 manda.
Esta ficha es la lista de lo que Carlos aprobó; nada de ella puede faltar al cerrar cada fase.

## Decisiones aprobadas (Carlos, 9-dic-2026, plan §8a)
- Nómina y honorarios quincenales (15 y 30).
- Honorarios sobre lo cobrado; insumos solo en los estudios que Carlos marque; el descuento al paciente, en proporción.
- Porcentajes por familia o especialidad, con excepciones por médico.
- ARS: el médico cobra su parte cuando la ARS paga; la glosa le baja la base.
- **Sin comisión por referir pacientes** (ética).
- Ponche en línea (geocerca obligatoria, foto opcional) y enlace automático con ZKTeco PUSH/ADMS en pon-3.
- Horas extra solo con aprobación; quien calcula no aprueba; préstamos y avances con tope del 30 % del neto; portal con
  el usuario del CRM; orden del plan §7.
- Tamaño de la empresa: Ecognia lo sugiere con trabajadores y ventas (predomina el mayor) y lo confirma quien aprueba.

## nom-0 (9-dic-2026)
- Parámetros legales verificados con fuente y fecha (plan §2a) en `nomina.parametros` y `nomina.isr_escala`, con
  vigencia; marca «Oficial» o «Por confirmar» en pantalla.
- Migración **091** (`sql/pg/091-nomina0-parametros.sql`): esquema `nomina`, parámetros, escala del ISR 2026 y 2027 y
  `categoria_empresa`.
- Permisos (grupo Finanzas › «Nómina y honorarios»): `puede_ver_nomina`, `puede_calcular_nomina`,
  `puede_aprobar_nomina`, `puede_pagar_nomina`, `puede_ver_honorarios`, `puede_gestionar_ponche`. Sin herencia: solo
  superadmin hasta que se asignen.
- Menú: Finanzas › Nómina (después de Compras y gastos). Ruta `/nomina` con `puede_ver_nomina`.
- API: `GET /api/nomina/parametros`.
- Pantalla: los parámetros vigentes hoy por grupo (TSS, DGII, salario mínimo y tamaño, Código de Trabajo), la escala
  del ISR con `Alternar` 2026 · 2027 y el bloque «Tamaño de la empresa».
- Cálculos en shared con su prueba (`packages/shared/test/nomina.test.ts`): `parametroVigente`, `escalaVigente`,
  `isrAnual` y `clasificarEmpresa`.

## nom-1 (9-dic-2026)
- Migración **092** (`sql/pg/092-nomina1-empleados.sql`): `empleados`, `salarios` (historial con vigencia), `departamentos`,
  `cargos` con `cargo_niveles` (escala salarial: mínimo y máximo por nivel), `centros_costo`, `dependientes`, `formacion`,
  `documentos` e `importaciones`. No se mezcla con los empleados de las empresas cliente (`ocupacional.empleados`).
- Pantalla con la plantilla completa: tarjetas de cifra (empleados activos con altas y bajas del mes, salarios del mes,
  sin salario registrado, tamaño de la empresa), pestañas **Empleados · Estructura · Parámetros** y panel «Resumen»
  (salarios por departamento en 2D·3D, empleados por tipo y habilitación que vence en 60 días).
- **Empleados:** lista con búsqueda, estado (activos, salieron, todos), tipo y departamento; acciones Ficha, Dar de baja,
  Reingresar y Eliminar (solo registro por error). Tipos: fijo, temporal, por obra, médico asalariado y médico por honorarios.
  «Socio que trabaja y cobra salario» cuenta como trabajador.
- **Ficha en pestañas:** Datos (persona, puesto, nivel salarial con aviso si el salario queda fuera de la escala, enlace con
  su usuario y su ficha de médico, forma de pago, banco, cuenta **cifrada** que solo se ve como «•••• 1234», contacto de
  emergencia), Salario (vigente, antigüedad y cada cambio con fecha, motivo y quién lo registró; un segundo salario el
  mismo día corrige al primero y la bitácora guarda el monto anterior; desde nom-3 no se corrige lo ya pagado), Familia y
  formación (dependientes con «adicional del SFS»; títulos, exequátur, colegiatura y certificaciones con vencimiento) y
  Documentos (contrato, cédula, títulos, certificados y amonestaciones en la carpeta privada; ver y descargar quedan en la
  bitácora).
- **Estructura:** departamentos, cargos con escala y centros de costo, con cuántos empleados activos usan cada uno; no se
  elimina lo que está en uso.
- **Importar desde Excel o CSV** con plantilla: empareja por cédula o pasaporte (crea o actualiza), crea los departamentos y
  cargos que falten, no pisa el salario de quien ya tiene uno y dice qué filas omitió y por qué.
- **Tamaño de la empresa automático** (plan §2b): trabajadores = activos con contrato (todos menos los médicos por
  honorarios, con los socios); ventas = facturas emitidas menos notas de crédito de los últimos 12 meses, sin ITBIS (la ley
  habla de ventas brutas, no de lo cobrado). Si la sugerida cambia, aviso en la pestaña Parámetros y botón «Confirmar» para
  quien tenga `puede_aprobar_nomina`; queda en `nomina.categoria_empresa` con su nombre.
- Permisos: ver con `puede_ver_nomina`; crear o cambiar empleados, salarios y estructura con `puede_calcular_nomina`;
  confirmar el tamaño con `puede_aprobar_nomina`. Todo a la bitácora (la cuenta del banco no sale en ella).
- API: `GET /api/nomina/{resumen, categoria, empleados, empleado, estructura, enlaces, documento}` y `POST` para
  `guardar-empleado, salario, baja, reactivar, eliminar-empleado, dependiente, formacion, quitar-fila, subir-documento,
  quitar-documento, departamento, cargo, centro, eliminar-estructura, importar, confirmar-categoria`.
- Cálculos en shared con su prueba (`packages/shared/test/nomina-empleados.test.ts`): `salarioVigente`, `fueraDeEscala`,
  `antiguedad`, `textoAntiguedad`, `cuentaVisible` y los esquemas de la ficha.

## Cierre de nom-1 (9-dic-2026)
- Recorrido E2E con datos ficticios (13 pasos: estructura, alta, salario, familia, documento, datos, importar, baja,
  resumen y tamaño) sin errores de la API. `npm run verificar` en verde; `auditar-kit` 100 %; responsive sin fallas de
  280 a 1440 px (a 240 px el marco se desborda 4 px en todos los módulos, no es de Nómina).
- Las etiquetas de la ficha se unen a su control con `htmlFor` (dentro del `<label>` el nombre del select arrastraba
  sus opciones).
- auditor-seguridad (sin críticos) y auditor-ui: aplicados en el módulo la bitácora sin datos personales al editar,
  documentos de empleados eliminados cerrados, vista previa solo de PDF e imágenes con su tipo fijo, ids actualizados al
  importar, quitar fila con su empleado, corrección de salario sin filas borradas, error visible en Parámetros, ficha de
  solo lectura sin permiso, botones que dicen qué falta en vez de quedar apagados y confirmaciones con aviso.
- Queda para una ronda de estilo: listas de Documentos y Familia con `Filas`, `Fecha` en lugar del selector de
  fecha del navegador y el error junto a su campo en la ficha.
- **Propuestas al kit (aplicadas en nom-2):** K1 `Campo` con `htmlFor` como pieza común; K2 una sola pieza para
  elegir archivo (`ZonaArchivo`, con teclado y táctil); K3 el título de sección pequeño como clase del kit; K4 ¿filtros
  con etiqueta visible?

## nom-2 (13-dic-2026, aprobado: «Si apruebo todo», D1–D7 de `../propuesta-nom2.md`)
- Migración **101** (`sql/pg/101-nomina2-conceptos-prestamos.sql`): `conceptos`, `novedades`, `prestamos`,
  `prestamo_cuotas` y `prestamo_movimientos`. Cuenta **110207 Cuentas por cobrar a empleados** en el catálogo base, con el
  ajuste `nom_cuenta_cxc_empleados_id` (D6).
- **Conceptos** (pestaña Parámetros, D1): 18 de sistema (salario, comisión, vacaciones, horas extra 35 % y 100 %, bono,
  beneficio, reembolso, AFP, SFS, SFS dependientes, ISR, avance, cuota de préstamo, crédito bancario, cuota sindical,
  pensión privada y embargo alimentario) con banderas TSS, ISR y regalía (la comisión no cuenta para la regalía, D2).
  Los de sistema solo cambian su cuenta contable; los propios se crean y editan con `puede_calcular_nomina`.
- **Novedades** (pestaña nueva): una vez o fija con desde/hasta por quincena (`AAAA-MM-01` o `-16`); por cantidad ×
  tarifa (horas extra) o monto. Solo los descuentos del art. 201 (D5): sindical con autorización escrita, crédito
  bancario hasta 1/6 del salario al mes, embargo hasta 1/3 salvo orden de menores (`revisarDescuento` en shared). No se
  registra en una quincena pasada. **Quien registra no aprueba**: aprobar o rechazar (con nota) en lote con
  `puede_aprobar_nomina`; solo se quita lo que sigue por aprobar.
- **Préstamos y avances** (pestaña nueva): sin intereses (D3); el avance se descuenta completo en una quincena (D4).
  Tope del 30 % del neto estimado de la quincena (salario − AFP − SFS − ISR, entre 2) menos las cuotas de sus otros
  préstamos; si no cabe, propone cuántas cuotas hacen falta («Usar N cuotas»). Médicos por honorarios: solo se
  registran (se descuentan en hon-3). Tabla de cuotas iguales con el ajuste de centavos en la última.
- Flujo: registrado → aprobado (otra persona) → **desembolsado** desde una caja o un banco con `puede_pagar_nomina`
  (asiento Debe 110207 / Haber caja-banco; si la tabla empieza en una quincena ya pasada se corre a la siguiente) →
  activo → saldado. **Abono** (lo inverso; reduce las cuotas desde la última), **pausar cuota** (la siguiente pasa al
  final) y **anular** con nota (si está activo: sin cuotas cobradas ni abonos, revierte el asiento y devuelve el dinero).
  Sin cuenta o sin diario configurados, el dinero se mueve y se avisa que falta el asiento.
- Ficha del empleado: pestaña «Préstamos y novedades». Cifras de la página en estas pestañas: por aprobar, préstamos
  activos, saldo prestado y cuotas de esta quincena.
- API: `GET /api/nomina/{conceptos, novedades, prestamos, prestamo, tope, resumen-novedades, catalogo}` y `POST` para
  `concepto, novedad, revisar-novedades, quitar-novedad, prestamo, revisar-prestamo, desembolsar, abonar, pausar-cuota,
  anular-prestamo`; todo a la bitácora.
- Shared con prueba (`packages/shared/test/nomina-prestamos.test.ts`): quincenas, `tablaCuotas`,
  `netoEstimadoQuincena`, `cuotaMaxima`, `cuotasNecesarias`, `revisarDescuento` y los esquemas.
- **Kit (D7):** `kit/Formulario.tsx` con K1 `CampoControl` (etiqueta con `htmlFor`), K2 `ZonaArchivo`, K3
  `TITULO_SECCION` y K4 `Filtro` (etiqueta visible); el nombre de la fila envuelve en el celular en vez de cortarse
  (`09-listas.css`). Las cifras a la derecha ya venían de ui-3 (`Celda num`).
- Prueba de punta a punta con dos usuarios ficticios: aprobar lo propio da 403, topes legales, desembolso, pausa,
  abono, anular con abono (409), saldar y anular un avance con su reverso; asientos revisados en
  `contabilidad.asientos_detalle`.
- **Cierre (auditores de seguridad, finanzas y espaciado):** sin dinero a medias (sin cuenta, diario o período abierto
  no se desembolsa ni se abona, como los gastos); el tope del 30 % se revisa dentro de la transacción con el empleado
  bloqueado y contra la cuota mayor; cuotas en centavos enteros; la devolución al anular lleva el asiento que revierte;
  quien cambia una novedad pendiente pasa a ser quien la registró (no aprueba lo suyo) y no la mueve a una quincena
  pasada; `tope` (salario y neto) solo con `puede_calcular_nomina`; un solo botón principal por vista; filtros a todo el
  ancho en el celular.
- **Separación de funciones (nom-2b, 13-dic-2026; Carlos pidió investigarlo y decidir):** como en las normas de control
  interno (COSO; SUSESO y NTCI separan autorizar, ejecutar, registrar y custodiar; las guías de préstamos de cooperativas
  separan aprobar, registrar y desembolsar, y nadie trata sus propios préstamos): **quien aprobó un préstamo no lo
  desembolsa** (autorizar ≠ entregar el dinero) y **nadie registra, aprueba, desembolsa, abona ni anula un préstamo a su
  nombre, ni registra o revisa sus propias novedades** (el empleado enlazado con su usuario). Quien lo registró sí puede
  desembolsarlo: entre los dos pasos ya hubo otra persona que lo aprobó. Superadmin no se salta la regla. Con dos
  personas basta (una registra y desembolsa, la otra aprueba).

## nom-3 (13/14-dic-2026, aprobado: «Aprobado las 8», D1–D8 de `../propuesta-nom3.md`)
- **Motor en shared** (`packages/shared/src/nomina-calculo.ts`, prueba `test/nomina-calculo.test.ts`): salario de la
  quincena (D1: mensual ÷ 23.83 × días laborables, sábado ½, tope la mitad); novedades aprobadas; AFP y SFS con topes
  del mes; dependientes adicionales del SFS (D7, parámetro `sfs_dependiente_adicional`; sin él la línea sale en 0 con
  aviso); ISR = escala anual sobre (gravable − TSS) × 12 ÷ 12; **D2:** la 1.ª retiene la mitad y la 2.ª ajusta al mes
  (si la 1.ª retuvo de más, la línea «ISR (devolución del ajuste del mes)» sale negativa); **D4:** ley → embargo → cuotas
  (la que no cabe pasa al final de su tabla) → otros del art. 201 (en parte; el resto va a la quincena siguiente como
  novedad aprobada); costo del empleador (AFP 7.10, SFS 7.09, SRL 1.10, INFOTEP 1 %). Cada línea lleva el texto que la
  explica y su origen (novedad o cuota).
- **Datos:** migración **102** (`nomina.periodos`, `recibos`, `recibo_lineas`; `novedades.aplicada_periodo_id` y
  `origen_periodo_id`; `prestamo_movimientos.periodo_id` y `cuota_id`).
- **Flujo y permisos:** calcular o recalcular = `puede_calcular_nomina` (hasta la quincena siguiente a la actual);
  aprobar = `puede_aprobar_nomina`, **otra persona** que no la calculó y que no cobra en ella, con la anterior ya
  aprobada y el cálculo sin cambios (firma; si algo cambió, pide recalcular). Bloquean: escala «Por confirmar» (D3),
  neto negativo y 1.ª quincena sin aprobar (D2); el salario bajo el mínimo pide nota (D6). Aprobar cobra las cuotas
  (movimiento «cuota», saldo y «saldado»), marca las novedades únicas aplicadas y deja el resto parcial en la
  siguiente. **Reabrir** (D5) = `puede_aprobar_nomina` + nota, solo aprobada y sin otra posterior aprobada; devuelve las
  cuotas y las novedades (la cuota que se corrió se queda al final). Si la 1.ª del mes no está en Ecognia, la 2.ª la
  simula con aviso. Una novedad única de una quincena ya aprobada no se puede aprobar (se registra en la siguiente).
- **API:** `GET quincenas | quincena | recibo | exportar-quincena` (CSV con bitácora) y `POST calcular-quincena |
  aprobar-quincena | reabrir-quincena | parametro | escala`; todo a la bitácora.
- **Pantalla:** pestaña **Quincenas** entre Empleados y Novedades: lista con la que sigue y «Calcular/Recalcular»;
  detalle con bruto, descuentos, neto y costo de la clínica, avisos, tabla por empleado (TSS, ISR, otros, neto) y
  acciones (Aprobar o Recalcular; ⋯ Reabrir y Exportar a Excel); recibo de cada empleado en el panel lateral, línea por
  línea. **Parámetros:** quien aprueba la nómina agrega «Nuevo valor» con su vigencia y fuente (incluye el costo del
  dependiente adicional) y «Cargar la oficial» de la escala del ISR (D3: reemplaza la «Por confirmar»).
- nom-4 (volante, pago y asiento) y nom-6 (banco de cada centro): ver el traspaso §6.

## nom-7d · Declaraciones (15-dic-2026, `docs/propuesta-nom-declaraciones.md`, D1–D8 aprobados)
- **Migración 106:** `nomina.declaraciones` (tipo, período, estado exportada → presentada → pagada, monto, huella del
  archivo, novedades quitadas, confirmación, pago con su asiento). Permiso nuevo `puede_declarar_nomina`.
- **Pestaña Declaraciones** (en el celular, «Fiscal»): el mes que se declara (por defecto el anterior) con TSS ·
  Autodeterminación, TSS · Novedades, IR-3 y DGT-4, más IR-13 y DGT-3 del año; vencimiento, empleados, monto y estado;
  «Próximo vencimiento» arriba. Acciones: bajar el archivo (IR-13 en Excel y PDF), marcar presentada con su número,
  pagar (TSS e IR-3). Debajo, las **Novedades de la TSS** del mes, que salen solas de la ficha y del historial de
  salarios; se quitan con motivo y se vuelven a incluir.
- **Reglas:** no se declara un mes con quincenas sin aprobar; el IR-3 no lleva archivo (D3); el archivo pasa por la
  bitácora estricta (SEG-7); pagar pide `puede_pagar_nomina`, una declaración presentada y que la pague otra persona
  (D8). El asiento salda TSS por pagar e INFOTEP por pagar (o ISR retenido por pagar) contra el banco o la caja, más el
  0,20 % de las transferencias.
- **Parámetros › Declaraciones:** formato de cada archivo (de fábrica «por confirmar» o ajustado con el mismo editor de
  columnas del banco, con códigos de documento y novedad) y los vencimientos (TSS 3.er día hábil, IR-3 día 10, DGT-4
  día 15, IR-13 15-mar, DGT-3 15-ene, aviso 5 días antes), en `nom_decl_config`.
- **Pendiente:** confirmar los formatos con el instructivo vigente de la TSS y del SIRLA.

## nom-8v · Vacaciones, licencias y permisos (15-dic-2026, `docs/propuesta-nom-vacaciones.md`, D1–D8 aprobados)
- **Migración 107:** `nomina.ausencias` (tipo, desde, hasta, horas, días laborables, días de pago, con o sin goce,
  hospitalizado, subsidio esperado y cobrado, estado pendiente → aprobada / rechazada / anulada, quincena del pago,
  ausencia del médico) y los parámetros con vigencia de vacaciones (14 tras 1 año, 18/18 tras 5, escala del primer año de
  6 a 12) y del subsidio del SFS (60 %, 40 % hospitalizado, 100 % maternidad, «prensa»). Las líneas del recibo pueden
  venir de una ausencia.
- **Pestaña Ausencias:** calendario del mes (quién está fuera; domingos, feriados y sábados sin servicio en gris) y la
  lista con filtros por estado, tipo y mes. «Nueva ausencia» muestra el saldo por período y cuenta solos los días
  laborables (sin domingos ni feriados de la Agenda y los oficiales; el sábado si el centro abre). Las licencias de ley
  sugieren el último día (matrimonio 5, fallecimiento 3, paternidad 2, maternidad 14 semanas; ◐ por confirmar).
- **Ficha del empleado › Vacaciones:** saldo por período (derecho, tomados, quedan, vence) y su historial; avisa los
  períodos vencidos con días sin tomar.
- **Reglas:** registra `puede_calcular_nomina`; aprueba, rechaza o anula `puede_aprobar_nomina` y nunca lo suyo (D7);
  anular pide nota y quita la ausencia de la Agenda. El saldo no se pasa. Lo que mueve dinero no entra en una quincena
  ya aprobada. Si el empleado es médico, aprobar crea su ausencia en la Agenda y antes muestra sus citas de esos días (D8).
- **Quincena:** «Vacaciones» (diario × días de pago) en la quincena anterior a la salida, o en la que empieza si esa ya
  está aprobada (D4); «Vacaciones ya pagadas», «Permiso sin goce» (diario o diario ÷ 8 por hora, D6) y «Licencia
  cubierta por el SFS» (desde el 4.º día, si el centro no completa el salario, D5) restan del salario, nunca más que él.
  Aviso si una ausencia pendiente toca la quincena. El cobro del subsidio de la SISALRIL se anota en la ausencia.
- **Declaraciones:** las licencias aprobadas (enfermedad y maternidad) pasan solas a las Novedades de la TSS del mes
  (código «LM» ◐ por confirmar, editable en el formato).

- **Auditorías de cierre (14-dic):** guardian-espaciado (ESP-1…5 aplicados; ESP-6 `CAMPOS` de Empresas espera a
  Carlos), seguridad (SEG-1…6, 8 y 9 aplicados; SEG-7 es patrón del CRM) y finanzas (FIN-1 salida en la 1.ª cierra el
  mes, FIN-2 INFOTEP sobre lo cotizable, FIN-4 la 1.ª simulada pide nota, FIN-5 dependientes ajustan al mes, FIN-7 el
  saldo del préstamo no se recorta, escala vacía bloquea). **Quedan para la próxima ronda:** FIN-2b (bonificación del
  INFOTEP al empleado), FIN-3 (aviso por parámetro que falta o de prensa; categoría a la fecha de la quincena), FIN-6
  (id de la cuota en la línea) y FIN-8 (más pruebas e integración de aprobar y reabrir). Lista en el traspaso §6.

## nom-7 · Regalía pascual y bonificación (15-dic-2026, `docs/propuesta-nom-regalia.md`, D1–D8 aprobados)
- **Regalía (D1–D4):** corrida aparte «Regalía AAAA» en Quincenas. Base = lo devengado en las quincenas aprobadas del año (salario, ausencias pagadas y conceptos «entra en regalía»); lo que no está en Ecognia se estima con el salario de entonces. ÷ 12, tope de 5 salarios mínimos (`regalia_tope_minimos`), sin descuentos, ISR ni TSS. Quien salió en el año: «se paga en la liquidación». Honorarios no.
- **Corregir base:** por empleado, con nota (≥ 10 letras), solo con la corrida sin aprobar; «Volver a la base calculada». Todo a la bitácora.
- **Bonificación (D5–D6):** «Bonificación AAAA» (año fiscal anterior). Utilidad del estado de resultados de Contabilidad o escrita con nota. 10 % (`bonificacion_pct`) en proporción a salario × días; tope 45 días (< 3 años) o 60 (≥ 3), proporcional a los días; lo que sobra no se reparte. ISR = diferencia del ISR anual (◐) y 0,5 % de INFOTEP; sin TSS. Va en la quincena en que se paga.
- **Contabilidad y aprobación (D7–D8):** asiento al aprobar (610102 Regalía pascual / 610103 Bonificaciones contra lo por pagar, ISR e INFOTEP); pago, volante, correo y archivo del banco iguales a la quincena. Uno calcula, otro aprueba, quien aprueba no paga.
- **Avisos:** plazo del 20 de diciembre (regalía) y del 30 de abril (bonificación) en la lista; meses estimados, sin salario mínimo, topes alcanzados.
- **Reporte:** «Imprimir el reporte» (carta, con bitácora) y «Exportar a Excel». Ficha › Salario: regalía estimada del año.
- **Pruebas:** `packages/shared/test/nomina-regalia.test.ts` (14) y `apps/api/test/nomina-especiales.test.ts` (8).

## nom-8 · Salidas y liquidación (15-dic-2026, `docs/propuesta-nom-salidas.md`, D1–D9 aprobados)
- **Registrar salida (D1):** Empleados › ⋯ › «Registrar salida» (honorarios siguen con «Dar de baja»). Causa (desahucio, renuncia, despido, dimisión, mutuo acuerdo), fecha del aviso, último día, preaviso dado, monto pactado con nota (mutuo) y motivo. Crea la corrida «Liquidación de X» en Quincenas, calculada; el empleado pasa a baja al aprobarla. Las quincenas lo dejan fuera desde la quincena de la salida.
- **Cálculo (D2–D6):** salario diario = promedio del último año ÷ 23.83 (quincenas aprobadas; lo demás estimado con el salario de entonces). Preaviso 7/14/28 días (art. 76) y cesantía 6/13 días, 21 por año o 23 si pasa de 5 años, la fracción por su tramo (art. 80) solo en desahucio y dimisión; renuncia sin preaviso se anota y no se descuenta; mutuo acuerdo = adquiridos + pactado, con lo legal como referencia. Salario pendiente y vacaciones no disfrutadas cotizan y pagan ISR; regalía, preaviso, cesantía y pactado van exentos. Préstamos solo de los derechos adquiridos (D4); lo que no alcance queda como aviso. La bonificación se paga en su corrida, proporcional a los días (D6).
- **Corrida (D8–D9):** volante, banco, pago y asiento como la quincena; prestaciones a 610106. Uno calcula, otro aprueba; antes de aprobar se corrige («Corregir los datos de la salida») o se anula con nota (vuelve a activo). El desglose queda guardado al calcular.
- **Documentos (D7):** «Comunicación a Trabajo» (desahucio y despido) y «Recibo de descargo», media carta, con bitácora; «Anotar la comunicación a Trabajo» con su fecha. Avisos en la lista: plazo de pago de 10 días (art. 86 en desahucio y dimisión) y de Trabajo (3 días desahucio, 48 h despido). Ficha: etiqueta «Liquidación calculada/aprobada».
- **Pruebas:** `packages/shared/test/nomina-liquidacion.test.ts` (16) y `apps/api/test/nomina-liquidacion.test.ts` (9).

## nom-9 · Reportes y cierre (15-dic-2026, `docs/propuesta-nom-reportes.md`, D1–D8 aprobados)
- **Dónde (D1):** pestaña «Reportes» en Nómina (en celular, dentro de «Más secciones») y la misma pieza en Reportes › «RR. HH. y nómina» (carga aparte; sin la barra de períodos, que no aplica).
- **Costo de la nómina (D2, D3):** de los recibos de corridas aprobadas o pagadas, por el mes de cada corrida; rango de hasta 24 meses; agrupar por departamento, centro de costo, médico o empleado. Costo total = bruto + aportes de la clínica (AFP, SFS, SRL e INFOTEP), su parte del total y el desglose por mes; gráfica de barras 2D · 3D con burbuja. Honorarios por médico: cuando exista el módulo de honorarios.
- **Provisiones (D4):** al cierre del mes elegido: regalía acumulada (devengado del año ÷ 12, lo anterior a Ecognia estimado con el salario de entonces, tope de la regalía; 0 si ya se pagó), vacaciones ganadas y no tomadas, y preaviso y cesantía de referencia con el salario vigente. Solo reporte, sin asiento.
- **Vacaciones y vencimientos:** por empleado activo; vencimientos de la formación a 60 días (D6) con «Abrir la ficha».
- **Permisos (D5):** `puede_ver_nomina` ve totales por departamento y centro, y las provisiones sin nombres; por médico, por empleado, vacaciones y vencimientos solo con calcular o aprobar (la API responde 403).
- **Salida (D7):** «Exportar a Excel» (CSV) e «Imprimir» (carta), los dos a la bitácora antes de entregarse.
- **Cuadre «N»:** C98–C104 en `tools/cuadre.sql` (líneas = recibo, corrida con asiento, pago con asiento, totales de la corrida, liquidación y estado del empleado, IR-3/TSS presentado = retenido, mínimo con nota).
- **D5 en toda Nómina (Carlos, 15-dic-2026):** con solo `puede_ver_nomina` no se ven salarios ni recibos de nadie: la lista
  de empleados sin columna «Salario», la ficha sin la sección «Salario», la corrida con sus totales pero sin recibos ni
  Excel, y recibo, volante y regalía estimada con 403. Los recibos los ven calcular, aprobar y pagar. El Resumen da cuántas
  habilitaciones vencen, sin nombres; los departamentos o centros de menos de 3 personas se juntan en «Otros».
- **Separación de funciones:** nadie pausa la cuota de su propio préstamo ni quita una novedad a su nombre; el archivo del
  banco no lo baja quien aprobó la corrida; «Reabrir», «Editar» y «Pagar» declaración no se muestran a quien después
  recibiría 403.
- **Frenos de cierre:** el mes se declara con sus dos quincenas aprobadas; al presentar la TSS se recalcula; con el IR-3
  o la TSS presentados no se aprueba ni se reabre nada de ese mes; la regalía o la quincena que una liquidación aprobada
  usó no se reabre. El 0,5 % de INFOTEP de la bonificación se declara y se paga con la TSS.
- **Seguridad:** el CSV de los reportes escapa fórmulas (`nomina/csv.ts`); las citas que chocan con una ausencia (con
  nombres de pacientes) solo las ve quien aprueba.
- **Pruebas:** reportes (shared 7, API 5 + CSV 1), frenos de cierre (6), y las de calcular, aprobar, reabrir, novedades y
  préstamos (87, API); e2e `e2e/flujos/14-nomina.spec.ts`.

## nom-9b · Pendientes de la auditoría (15-dic-2026, Carlos: «Apruebo lo recomendado»)
- **Kit (todo el CRM):** pestañas de sección en 3 columnas bajo 360 px; la cifra de `TarjetaCifra` baja un paso cuando la
  tarjeta mide menos de 13rem (`--container-cifra`) y la minigráfica baja de línea; el nombre de cada fila tiene una zona
  táctil invisible de 48 px en pantallas táctiles (lo demás ya medía 48 px); relleno igual en el encabezado de las listas.
- **Recalcular:** si la corrida ya está calculada pide confirmación (en Quincenas y en la corrida; la bonificación no).
- **Bitácora:** al imprimir la liquidación nombra el documento («el recibo de descargo», «la comunicación a Trabajo»).
- **Textos:** lo interno de Nómina en «tú»; el volante y su correo, que lee el empleado, siguen en «usted».
- **FIN-6 (migración 110):** la cuota que una quincena aprobada pasó al final del préstamo guarda de qué quincena salió;
  al reabrir esa quincena vuelve a su lugar y las cuotas se renumeran.
- **FIN-7:** cada pago usa la referencia de su propia corrida (`refCorrida` en shared), igual que su asiento.

## pon-1 · Ponche: horarios (15-dic-2026, `docs/propuesta-ponche.md`, D1–D14 aprobados)
- **Dónde (D7):** pestaña «Ponche» en Nómina (Horarios; Hoy y Marcas desde pon-2a) y «Reglas del ponche»
  al final de Parámetros. Lo ve quien ve Nómina; lo cambia `puede_gestionar_ponche` (API `/api/ponche/*`, con bitácora).
- **Turnos (D1, D9):** fijo (lunes a domingo), rotativo (ciclo de 2 a 28 días) o guardia de 12 o 24 h con sus días de
  descanso; cada día con entrada, horas y almuerzo; puede cruzar la medianoche. El ciclo exige un día de descanso (36 h,
  CT art. 163) y avisa si pasa de la jornada semanal. No se borra un turno que alguien tiene.
- **Quién trabaja cuándo:** cada persona activa con su turno, horario y sede; asignar otro turno cierra el anterior el
  día antes (en rotativos y guardias se elige el día 1 del ciclo). Un médico sin turno muestra su horario de la Agenda.
- **Sedes (D3):** ubicación y radio (150 m por defecto) de cada sucursal, con «Usar mi ubicación»; sin ubicación no se
  marcará desde el teléfono.
- **Reglas (D2, D10, D11):** tolerancia 10 min, nocturno 21:00–07:00 con 15 %, jornada 44 h, extra 35 % y 100 % pasada la
  68, aviso a las 80 por trimestre, feriado 100 %. Todo configurable: la ley está por confirmar en el texto oficial.
- **Feriados:** los de la Agenda (`sistema.feriados`), sin cargarlos dos veces.
- **Migración 111:** `nomina.turnos`, `nomina.empleado_turnos`, `nomina.ponche_config` y la geocerca en `finanzas.sucursales`.
- **Pruebas:** shared 6 y API 7 (`ponche-horarios.test.ts`).

## pon-2a · Ponche: marcar desde el teléfono (15-dic-2026, D4, D6–D9, D12)
- **Ponchar (`/ponchar`, botón «Ponchar» en el Inicio):** la persona unida a un empleado activo marca entrada, salida a
  almuerzo, vuelta y salida; solo se ven los botones que tocan. Basta la sesión (API `/api/ponchar/*`): la API exige el
  empleado del usuario y solo toca lo suyo.
- **Un solo teléfono (D4):** la llave queda en el navegador y la API guarda su huella. El primer teléfono se aprueba
  solo; otro queda pendiente y RR. HH. lo aprueba en Ponche › Hoy (aprobarlo revoca el anterior).
- **Geocerca (D3, D6):** la sede del turno o la más cercana con ubicación; fuera del radio o con precisión peor de 100 m
  no marca. Foto opcional (JPEG de 640 px), privada: se ve con `puede_gestionar_ponche` y queda en la bitácora.
- **Inmutables (D8):** hora del servidor, orden de la jornada, la repetida en 2 min se descarta; la base impide borrar o
  cambiar una marca (disparador). **Sin internet (D9):** espera en el teléfono, se envía sola hasta 72 h después y queda
  «por revisar» en Marcas.
- **Correcciones (D12):** la persona pide la marca con hora real y motivo; la aprueba otra persona con
  `puede_gestionar_ponche` y se agrega como marca «Corrección» que reemplaza la original (nadie revisa lo suyo; rechazar
  pide nota).
- **Nómina › Ponche:** Alternar Hoy · Marcas · Horarios. Hoy: estado de cada persona (tolerancia de Reglas), teléfonos y
  correcciones por revisar. Marcas: por fechas, «solo sin internet por revisar», evidencia (sede, distancia, precisión,
  foto), 50 por página.
- **Migración 112:** `nomina.marcas`, `nomina.dispositivos_ponche`, `nomina.ajustes_marca`. **Pruebas:** shared 5, API 11.

## pon-2b · Ponche: kiosco de recepción (16-dic-2026, D5; Carlos eligió «Permiso nuevo kiosco»)
- **Permiso nuevo «Kiosco de ponche» (`puede_usar_kiosco_ponche`):** se da solo al usuario de la tableta de recepción y no
  da acceso a la nómina; nunca viene por la plantilla del rol. La tableta abre `/kiosco-ponche` (también en «Más acciones» del Inicio).
- **Flujo:** la tableta elige su sede una vez; cada persona toca su nombre, pone su PIN de 6 números en el teclado grande,
  se toma la foto (obligatoria) y marca lo que toca (mismas reglas que el teléfono: orden, repetida en 2 min, inmutable).
  Sin actividad por un minuto vuelve sola a la lista. «No soy yo» vuelve de inmediato.
- **PIN:** cada persona lo pone o cambia en «Ponchar» (6 números, no iguales ni seguidos; se guarda con bcrypt). Cinco
  errados bloquean a esa persona 15 minutos y cada error queda en la bitácora. RR. HH. lo borra en Ponche › Horarios.
- **Migración 113:** columnas del PIN en `nomina.empleados`. **Pruebas:** API 6 (`ponche-kiosco.test.ts`) y shared 1.

## pon-4a · Ponche: asistencia, horas extra y cierre (16-dic-2026, propuesta §5 A1–A10, «Apruebo lo recomendado»)
- **Las marcas no se tocan:** el cálculo solo lee marcas y turnos (la marca reemplazada por una corrección aprobada no cuenta).
  Motor puro en `packages/shared/src/nomina-asistencia.ts`; minutos de Santo Domingo (UTC−4 todo el año).
- **A1 Jornada:** entrada → salida menos el almuerzo real; la que cruza la medianoche es del día en que empezó.
- **A2 Tardanza:** minutos pasada la entrada más la tolerancia (igual que Ponche › Hoy). Se registra y se ve en el cierre; solo
  se descuenta si se enciende «Descontar tardanzas» en Parámetros › Reglas del ponche (apagado por defecto).
- **A3 Falta:** día de turno sin marcas, sin ausencia aprobada ni feriado. Va como permiso sin goce de 8 h (un día de salario,
  diario ÷ 8 × 8) **pendiente** en Ausencias, para que baje el salario de la TSS y el ISR como cualquier permiso sin goce.
- **A4 Incompleta:** entrada sin salida o almuerzo sin regreso: frena el cierre hasta que se corrija.
- **A5 Horas extra:** por semana de lunes a domingo sobre la jornada semanal (44 h); hasta la hora 68 al 35 % y luego al
  100 %; la hora vale el diario ÷ 8 (diario = mensual ÷ 23.83) y se paga completa con su recargo. La semana es del cierre que
  tiene su domingo (la que termina en la quincena siguiente se cuenta allá).
- **A6 Nocturno:** solo el recargo (15 %) sobre la hora, aparte y sin multiplicarse con el de horas extra. Concepto nuevo «Recargo nocturno».
- **A7 Feriado o descanso trabajado:** el recargo de feriado (100 %) sobre la hora; esas horas no suman a la semana (no se pagan
  dos veces). Concepto nuevo «Feriado o descanso trabajado». Ambos por confirmar en el Código (todo es parámetro).
- **A8 Tope trimestral:** aviso al 80 % y al llegar a las 80 h extra del trimestre, en Ponche › Hoy y en el cierre. No bloquea.
- **A9 Cierre:** Nómina › Ponche › Cierre, por quincena, una fila por persona (días, tardanzas, faltas, extra 35/100,
  nocturnas, feriado o descanso). El corte se elige (hasta ayer o el fin de la quincena); el cierre siguiente empieza al día
  siguiente del corte si es de la quincena inmediatamente anterior. No cierra con jornadas incompletas, correcciones pendientes,
  marcas sin internet sin revisar, alguien sin salario o la quincena ya aprobada. Al cerrar crea las novedades y ausencias
  **pendientes**. **Calcular la quincena se frena** mientras quien tiene turno no tenga su asistencia cerrada. Reabrir (solo el
  cierre más reciente, con motivo) quita solo lo pendiente; lo ya aprobado se resta en el cierre siguiente (no se paga dos veces).
  Cierra y reabre quien tiene `puede_gestionar_ponche`; lo ve quien ve Nómina (solo horas y días, sin montos).
- **A10 Quién cuenta:** solo los días con turno asignado; los honorarios y el médico sin turno no generan extra ni faltas.
- **Migración 114** (`descontar_tardanzas`, 2 conceptos, `nomina.asistencia_cierres`, `cierre_asistencia_id` en novedades y
  ausencias). **Pruebas:** shared 7 (`nomina-asistencia.test.ts`) y API 6 (`ponche-cierre.test.ts`).

## pon-4b · Ponche: avisos, la Agenda y el reporte (16-dic-2026, propuesta §5 A11–A12)
- **A11 Campana:** quien tiene `puede_gestionar_ponche` ve en la campana (pestaña Sistema) tres tipos de aviso:
  - **tardanza:** 30 min pasada la entrada sin haber llegado, o si llegó 30 min tarde o más;
  - **falta:** el turno de hoy o de ayer terminó sin ninguna marca;
  - **jornada sin cerrar:** la de ayer sigue abierta 4 h después del fin del turno.

  Cómo se comportan los avisos:
  - Sale un aviso por persona, día y tipo; una vez leído no vuelve. No hay avisos de feriados ni de ausencias aprobadas.
  - Se calculan con las marcas cada vez que se carga el marco, así que no hace falta una tarea programada.
  - Tocar el aviso abre Nómina › Ponche (`/nomina?pestana=ponche`).
  - Sin correo ni WhatsApp por ahora.
- **A12 Agenda:** en la vista «Médicos» de hoy, bajo el médico que también es empleado (ficha › Datos › médico), aparece
  «En el centro desde las 8:05 a. m.» desde su primera entrada hasta que marca la salida. Solo la hora: sin ubicación ni foto.
- **A12 Reporte:** en Ponche › Cierre, «Exportar a Excel» descarga un CSV con una fila por persona y día con turno: primera
  entrada, horas, tardanza, nocturnas, falta y jornada sin terminar. Abarca hasta 62 días y queda en la bitácora (si no se puede
  registrar, no sale).
- **Pruebas:** API 3 (`ponche-avisos.test.ts`).

## pon-3a · Ponche: relojes de cualquier marca (16-dic-2026, propuesta §6 R1–R10)
- **Parámetros › Relojes:** agregar, editar y quitar relojes de cualquier marca. Cada uno lleva nombre, sede, conexión,
  serie, marca y modelo (solo para reconocerlo), zona horaria, IP permitida, «El reloj indica el tipo con sus teclas» y
  «Activo». El estado muestra cuándo habló por última vez, las marcas de hoy y si su hora va adelantada o atrasada. La
  ventana dice qué escribir en el reloj según la conexión, con botón de copiar.
- **Conexiones:**
  - **ADMS (ZKTeco y compatibles):** el reloj llama solo a `/iclock/cdata` y `/iclock/getrequest` del sitio. Se reconoce por
    su número de serie (obligatorio) y, si se anota, por su IP.
  - **API de Ecognia:** `POST /api/reloj/marcas` con `Authorization: Bearer <llave>`. La llave se ve una sola vez y se puede
    cambiar.
  - **Archivo:** el `attlog.dat` de ZKTeco u otro TXT o CSV, con el mapeo de columnas (se recuerda por reloj) y una muestra
    antes de subir.
  - **Eventos HTTP (Hikvision, Dahua):** desde pon-3b (abajo).
- **Código de cada persona (R2):** hay un código general y, si hace falta, uno propio para un reloj. Los ceros a la izquierda
  no cuentan. Un código desconocido queda en «Marcas con código sin dueño»: se asigna (sus marcas pasan a la persona) o se
  descarta.
- **Marcas (R3–R5):**
  - Entran a `nomina.marcas` con `origen = 'reloj'`, inmutables, y pasan por todo pon-4.
  - El tipo se deduce con el turno y la marca anterior. La tecla del reloj solo vale si se marcó; en la API vale siempre.
  - Dos marcas de la misma persona en menos de «Marcas repetidas del reloj» (Reglas, 2 min) cuentan como una.
  - Reenviar o volver a subir el mismo archivo no duplica.
  - En vivo, la marca que llega más de 5 min tarde queda para revisar.
  - Las de una quincena con la asistencia cerrada no entran: se reabre el cierre y se sube otra vez.
- **Seguridad (R6, R8):** un reloj desconocido, desactivado o de otra IP se rechaza y se anota en la bitácora (una vez por
  hora). Ecognia no le manda datos al reloj; las huellas y caras se quedan en el aparato. Cambiar relojes y subir archivos
  pide `puede_gestionar_ponche`.
- **Arreglos de la prueba completa del ponche (probador-botones, 16-dic):**
  - **BTN-001:** una salida olvidada ya no bloquea la entrada del día siguiente. La jornada sigue abierta solo durante su
    turno más 4 h (16 h sin turno), igual en el teléfono, el kiosco y el reloj.
  - **BTN-002:** sin internet, la marca vuelve a guardarse en el teléfono y la cola no la pierde por un corte.
  - **BTN-003:** en las Reglas del ponche, un campo vacío ya no se guarda como 0.
- **Migración 115.** Pruebas: shared 7 (`nomina-relojes.test.ts`), API 5 (`ponche-relojes.test.ts`) y web 2
  (`ponche-cola.test.ts`).

## pon-3b · Ponche: eventos HTTP, reloj callado y mejoras de la prueba (16-dic-2026, Carlos: «Apruebo las mejoras sigue pon-3»)
- **Eventos HTTP (R1, R9):** Hikvision («Escucha HTTP»), Dahua («Subir eventos») y cualquier reloj con webhook mandan cada
  marca a `POST /api/reloj/eventos/<llave>` (para los que solo piden dirección, puerto y ruta) o a `/api/reloj/eventos`
  con la llave en `Authorization: Bearer` o `X-Reloj-Llave`.
  - Acepta JSON o multipart. La foto de la cara no se lee ni se guarda (R6).
  - En el JSON se busca el código (`employeeNoString`, `UserID`, `pin`…), la hora (con zona, texto local o epoch) y la
    tecla (`attendanceStatus`, `Type`…). No se mira la marca del reloj.
  - Los latidos, las puertas y los accesos fallidos responden 200 sin guardar, para que el reloj no reintente.
  - Lo demás es igual que la API: rebote, sin duplicados, sin dueño, cierre, bitácora del rechazo y IP permitida.
  - La ventana del reloj dice dónde se configura en Hikvision y Dahua. La ruta con la llave se ve al crearlo o con «Nueva
    llave».
- **Reloj callado (R7):** si un reloj en vivo (ADMS, eventos o API) no habla en 2 horas mientras alguien de su sede está
  en su turno, sale en la campana. Es un aviso por reloj y día, y abre Parámetros.
- **Mejoras de la prueba completa del ponche (probador-botones):**
  - **BTN-004:** un turno asignado para más adelante ya no se ve como el vigente. Sale debajo, como «Desde el …».
    «Quitar turno» borra el que viene y reabre el de hoy; si no hay uno que venga, el vigente termina hoy (o se borra si
    empieza hoy o después). Pide confirmación y va a la bitácora.
  - **BTN-005:** aprobar o rechazar un teléfono pide confirmación.
  - **BTN-006:** la pestaña de Nómina queda en la dirección (`?pestana=`) y recargar la conserva.
  - **BTN-007:** «Mis marcas» muestra el día de las que no son de hoy.
  - **BTN-008:** «En el centro desde» muestra al médico que llegó fuera de su horario.
  - **BTN-009:** en Hoy, «El de la Agenda» sale solo para los médicos; los demás dicen «Sin turno».
- **Sin migración.** Pruebas: shared 6 (`nomina-eventos.test.ts`) y API 10 (`ponche-eventos.test.ts` y
  `ponche-quitar-turno.test.ts`). Se probó simulando un Hikvision (multipart con foto), un Dahua (JSON), un latido y
  una llave mala, más la campana con un ZKTeco callado.

## hon-1a · Honorarios › Acuerdos (16-dic-2026, propuesta `docs/propuesta-hon1.md`, H1–H12 aprobadas)
- Pestaña **Honorarios** (solo con `puede_ver_honorarios`) con `Alternar` Acuerdos · Simulador (el simulador llega en
  hon-1b). Tarjetas: con acuerdo propio, con la tabla de la clínica, no cobran y reglas vigentes.
- **Tabla de la clínica:** reglas por todo, especialidad, familia o servicio; rol (realiza, informa, asiste); modelo
  porcentaje, fijo por estudio o fijo más porcentaje; «Descontar insumos».
- **Médicos:** acuerdo por médico (cobra o no, persona física o sociedad con RNC, mínimo garantizado al mes, comprobante
  propio, escalonado por volumen hasta 5 tramos, ARS a las que factura él mismo) y **excepciones** por familia o servicio.
- Gana la regla más precisa (7 niveles, `reglaAplicable` en shared). Cada cambio es una versión «desde» una fecha: el
  mismo día corrige, otra fecha cierra la anterior el día antes; nada hacia atrás. Historial por médico y de la clínica.
- Permiso nuevo `puede_gestionar_honorarios` (fuera de la plantilla de admin). Bitácora con antes y después.
- Migración **116** (`nomina.honorario_acuerdos`, `nomina.honorario_reglas`). Pruebas: shared 13, API 8.

## hon-1b · Simulador y el acuerdo en la ficha del médico (16-dic-2026, H1 y H10 de `docs/propuesta-hon1.md`)
- **Simulador** (Honorarios › Simulador, solo con `puede_gestionar_honorarios`): médico, período ya pasado (por
  defecto la quincena anterior; hasta 3 meses) y una **regla de prueba** (todo, familia o servicio; porcentaje, fijo o
  fijo más porcentaje). Cifras: estudios cobrados, con sus reglas de hoy, con la regla de prueba y la diferencia («la
  clínica paga más/menos»). Tabla por estudio: base sin ITBIS, regla actual, regla de prueba y diferencia.
- La prueba gana en su nivel, pero una excepción más precisa del médico le sigue ganando. Escalonado por volumen en el
  orden de los estudios; si el médico no cobra, lo actual es 0. **No guarda nada.**
- Base: el mismo dinero del recibo de cierre (`CTE_DINERO`), repartido por línea o estudio y sin ITBIS.
- «Exportar a Excel» (CSV con total) va a la bitácora (`exportar_simulacion_honorarios`, estricta: si no se anota, no sale).
- **Ficha del médico › Perfil:** caja «Honorarios» de solo lectura (con `puede_ver_honorarios`): cómo cobra, persona o
  sociedad con RNC, mínimo, escalonado, ARS que factura él y excepciones, con enlace a Nómina › Honorarios.
- Aún no entran la parte de la ARS, los insumos ni el mínimo del mes: llegan con hon-2. Sin migración. Pruebas: shared 8
  (`honorarios-simular.test.ts`) y API 4.

## hon-2a · Quién le factura a la ARS (16-dic-2026, A1, A2, A4 y A6 de `docs/investigacion-honorarios-ars.md`)
- **A1 · ARS y códigos:** por médico y ARS, su código de prestador y quién le factura (la clínica o el médico); sin fila,
  la clínica. Caja «ARS y códigos» en la ficha del médico (ver con `puede_ver_honorarios`, cambiar con
  `puede_gestionar_honorarios`). Reemplaza «ARS que factura él mismo» del acuerdo: la migración **117**
  (`clinico.medico_ars`) copió lo anotado y la columna vieja queda sin uso.
- **A2 · Honorarios › Quién factura** (tercera opción del `Alternar`, solo quien gestiona): citas completadas con ARS y
  cobertura de los últimos 6 meses, por médico × ARS. Como Ecognia crea el reclamo de cada cita al completarla, la señal es
  si la clínica lo **envió** a la ARS (reclamado, pagado o glosado) o lo dejó «por reclamar» más de 45 días. Con 3 citas o
  más y el 80 % hacia un lado, sugiere; «Confirmar» lo anota. Nada cambia solo.
- **A4 · Choques**, en la lista y en la campana (abre `?pestana=honorarios&vista=ars`): **posible cobro doble** (factura
  el médico y la clínica también envió) y **citas sin enviar a la ARS** (factura la clínica y quedaron sin enviar).
- **A6:** la retención de 15 % desde el 1-jul-2026 ya era un parámetro con fecha (Reglas de ley); se usa en hon-3.
- Bitácora `medico_ars` y `quitar_medico_ars` con antes y después. Pruebas: shared 5 y API 5.

## hon-2b · Producción del médico (16-dic-2026, A3 de `docs/investigacion-honorarios-ars.md`)
- **Honorarios › Producción** (lo ve quien ve los honorarios): período (por defecto la quincena anterior, hasta hoy y 3
  meses como máximo), tabla por médico (pagó el paciente, pagó la ARS, insumos, honorario) y el detalle de cada uno.
  **Exportar a Excel** (todos o uno) con bitácora estricta `exportar_produccion_honorarios`. No guarda nada.
- Lo del paciente cuenta el día que pagó, sin ITBIS. Lo de la ARS cuenta **el día que la ARS pagó el lote**, por lo
  cobrado **menos la glosa**, repartido entre los estudios de la cita. Si el médico le factura a esa ARS (hon-2a), esa
  parte sale con su motivo y no se le liquida.
- **Insumos (H5):** si la regla dice «Descontar insumos», se resta la receta del estudio × costo, **una sola vez** aunque
  el estudio se pague en dos partes (paciente y ARS). La regla y el acuerdo son **los vigentes el día de cada cobro**; el
  escalonado y el fijo cuentan cada estudio una vez.
- El Simulador usa el mismo cálculo (`calcularPartes` en shared), ahora con la parte de la ARS y los insumos.
- Pruebas: shared 6 y API 3. **Sigue hon-3:** liquidación con el mínimo del mes, retención de 15 %, comprobante y pago.

## hon-3a · Liquidaciones de honorarios (16-dic-2026, L1–L7 y L12 de `docs/propuesta-hon3.md`)
- **Honorarios › Liquidaciones** (la ven quienes ven los honorarios): mes (por defecto el anterior), **Calcular el mes**
  (quien gestiona), lista por médico con estado, bruto, retención y neto, y el detalle debajo. Migración **118**:
  `honorario_liquidaciones`, `honorario_liq_partes` (la foto de cada parte) y `honorario_liq_lineas` (ajustes y objeciones).
- **L1–L3:** una por médico y mes; antes de que termine el mes queda en **borrador**. Cada parte se congela y no vuelve a
  entrar en otra. Lo que llega tarde a un mes ya liquidado (o cambia de monto, como una glosa) entra como **ajuste** en la
  siguiente; el estudio ya contado no repite el fijo ni el escalonado, y de los insumos solo se descuenta lo que faltó.
- **L4:** complemento al mínimo del acuerdo sobre lo del mes. **L7:** ajustes manuales con motivo. **L6:** objeciones
  del médico, que se resuelven («se mantiene» o con un ajuste) antes de aprobar.
- **L5:** Borrador → Calculada → Aprobada (otra persona con «Aprobar nómina», sin objeciones pendientes y con total
  positivo) → Pagada (hon-3b) o Anulada (libera sus partes). Recalcular conserva los ajustes y objeciones.
- **L8 (parte):** retención estimada con la tasa vigente al calcular (15 % a persona física, 0 a sociedad); hon-3b la
  confirma el día del pago. **L12 (parte):** PDF media carta de la liquidación, con bitácora estricta.
- Producción marca las partes que ya están en una liquidación. Pruebas: shared 7 y API 5.
- **Sigue hon-3b:** comprobante (NCF del médico o B11/E41), la compra con su asiento, el pago, «Pagada», el comprobante
  de pago, el envío al médico y la sección «Honorarios» de Configuraciones.

## hon-3b1 · Comprobante, compra y pago de la liquidación (17-dic-2026, L8–L10 de `docs/propuesta-hon3.md`)
- **Aprobar** abre una ventana: si el médico emite su comprobante se escribe su NCF (B01 o E31, con la validación y el
  aviso de repetido de Compras); si es persona física sin comprobante, la clínica toma un **B11** de Fiscal › NCF con la
  cédula del médico. Sin B11 activo no se aprueba. Una sociedad sin comprobante marcado no se aprueba.
- Al aprobar se crea **la compra del médico** en Compras (servicios = bruto, ISR tipo 02, cuenta y concepto de
  Configuraciones › Honorarios cuando existan, vencimiento por el día de pago sugerido) con su asiento. Migración **119**
  (`ncf_origen`, `ncf_tipo_id`, `secuencia_id`, `pagada_en`, llave a la compra).
- **Pagar** (permiso «Pagar nómina») desde la liquidación o desde Compras, caja o banco, parcial o total, con el mismo
  pago de Compras (`registrarPagoCompra`). Antes del primer pago se confirma la retención con la tasa del día del pago:
  si cambió, se avisa y al confirmar se rehacen el neto y la compra. Saldada la compra, la liquidación pasa sola a
  **Pagada**; anular un pago la devuelve a Aprobada.
- **Anular** una aprobada anula su compra (si no tiene pagos) y manda el B11 al 608 (motivo 04). Compras no deja editar
  ni anular la compra de una liquidación (solo pagarla).
- **E41:** queda para cuando el envío del e-CF 41 exista; hoy se usa B11. Pruebas: API 6 nuevas.
- **Sigue hon-3b2:** comprobante de pago con la constancia de retención, envío al médico, Configuraciones › Honorarios.

## hon-3b2 · Comprobante de pago, envío al médico y Configuraciones › Honorarios (17-dic-2026, L6, L11 y L12)
- **L12 Comprobante de pago** (media carta): bruto, ISR retenido, neto, cada pago (fecha, forma, banco o caja, referencia),
  total pagado, saldo y la **constancia de retención** (a una sociedad dice «Sin retención de ISR»). Sale después del
  primer pago, con el botón de recibo del detalle; cada impresión va a la bitácora (estricta).
- El PDF de la liquidación muestra ahora el NCF y la línea de firma de quien la aprobó.
- **Envío al médico (L6):** botón de correo del detalle. Antes del pago manda la liquidación (pide gestionar honorarios);
  con pagos manda el comprobante de pago (gestionar o «Pagar nómina»). Usa el correo de la ficha del médico. El enlace
  es personal, de **un solo uso** y vence en 7 días; solo se guarda su huella (migración **120**,
  `nomina.honorario_enlaces`). Si el correo no sale, el enlace se borra. El médico lo abre en `/honorario` (página
  pública con origen revisado y freno de intentos) y puede imprimirlo o guardarlo en PDF. Todo queda en la bitácora.
- **L11 Configuraciones › Nómina y personal › Honorarios:** cuenta de gasto y concepto de la compra del médico, y el día de
  pago sugerido (vencimiento de la compra; 0 = sin vencimiento; si el mes es más corto, el último día).
- Pruebas: shared 6 y API 7 nuevas. Espaciado revisado (ESP-1, ESP-2 y ESP-4 aplicados).
- **Honorarios queda completo hasta hon-3.** Sigue **hon-4** según la propuesta.

## hon-4a1 · IR-17 y aviso del 606 (17-dic-2026, P1–P5 de `docs/propuesta-hon4.md`)
- **IR-17 en Nómina › Declaraciones**, junto al IR-3 (migración **121**): suma **todas** las retenciones de ISR de
  Compras cuyo **primer pago** cae en el mes (la retención nace al pagar), honorarios incluidos, agrupadas por tipo de
  retención (01 alquileres, 02 honorarios…). Vence el día 10 del mes siguiente (o el próximo hábil), configurable en
  Banco y declaraciones.
- **Bajar:** Excel (Resumen por concepto + Detalle por compra) y PDF carta para copiar en la Oficina Virtual; las
  casillas se confirman con el contador. Va a la bitácora estricta.
- **Presentar** sin archivo con el número de confirmación (el total queda fijo). **Pagar** con Tesorería y asiento: Debe
  ISR retenido de Compras (`cmp_cuenta_ret_isr_id`) · Haber banco o caja (+ 0,20 % si es banco). No lo paga quien lo
  presentó ni quien aprobó una liquidación de honorarios cuya retención entra en ese mes (P4).
- **606:** la liquidación aprobada sin pagar sale con el aviso «la retención se declara cuando se pague» (P5).
- Reportes › Contables: IR-17 e IR-3 abren Nómina › Declaraciones. La columna «Empleados» pasa a «Cantidad».
- Pruebas: API 4 nuevas, shared 2. **Sigue hon-4a2** (constancia anual de retención).

## hon-4a2 · Constancia anual de retención (17-dic-2026, P6 de `docs/propuesta-hon4.md`)
- **Honorarios › Liquidaciones › «Constancias de retención»**: ventana con el año (por defecto el anterior) y los médicos
  con liquidaciones pagadas en él, su ISR retenido, si tienen correo y cuándo se les envió. Cada liquidación cuenta en el
  año de su **primer pago**, como en el IR-17.
- **Constancia** media carta: cédula (o RNC de la sociedad), cada liquidación con su mes, fecha de pago y NCF, lo bruto,
  lo retenido y el neto, el total del año, el texto de constancia y la **firma de quien la emite**. Imprimirla va a la
  bitácora estricta; la emite quien gestiona los honorarios.
- **Envío** por el enlace privado de un solo uso de hon-3b2 (migración **122**: el enlace admite `constancia` con médico y
  año). Si el correo no sale, el enlace se borra. El médico la abre en `/honorario`.
- **Aviso de enero** en la tarjeta del mes: «Toca emitir las constancias de AAAA».
- Pruebas: shared 5 y API 5 nuevas. **Sigue hon-4b** (portal «Mis honorarios»).

## hon-4b · Portal «Mis honorarios» (17-dic-2026, P7–P9 de `docs/propuesta-hon4.md`)
- **Permiso nuevo `puede_ver_mis_honorarios`** («Ver mis honorarios»). No lo da la plantilla de ningún rol: se concede
  **al vincular el usuario en la ficha del médico** (campo «Usuario de acceso», P9). Quitar el vínculo no lo retira
  solo (sin médico vinculado el portal no muestra nada); se quita a mano en Usuarios.
- **/mis-honorarios** (menú Módulos clínicos, debajo de Médicos). El médico sale siempre del usuario conectado; una
  liquidación de otro responde «no existe». De cada paciente solo las **iniciales** (de la ficha, o del nombre escrito en
  la cita). Pestañas:
  - **Este mes**: lo cobrado del día 1 a hoy con las reglas y el acuerdo vigentes, con el aviso «Es un estimado» (el
    mínimo, los ajustes y la retención van al liquidar).
  - **Liquidaciones**: las suyas (sin borradores), con estado, objeciones suyas y «Conforme». El detalle trae el resumen,
    cada estudio, ajustes y objeciones, imprimir la liquidación y el comprobante de pago.
  - **Constancias**: un renglón por año con liquidaciones pagadas; imprime la constancia (la emite «Administración»).
- **Objetar (P8)**: antes de aprobar, un estudio (bandera en la fila) o toda la liquidación. Queda como objeción
  pendiente marcada «del médico» (migración **123**: `por_medico`, `parte_id`), bloquea la aprobación como siempre y sale
  en la **campana** de quien gestiona los honorarios (abre Honorarios › Liquidaciones).
- **Conforme (P8)**: «Estoy conforme» guarda `conforme_en`. No hace falta para aprobar; no se puede con objeciones suyas
  pendientes; **se borra solo** si después cambian las cifras (ajuste o resolución) o si objeta. La administración ve la
  etiqueta «Conforme» en la lista.
- Todo a la bitácora: objetar, conforme e imprimir (estricta).
- Pruebas: shared 4 y API 7 nuevas. **Sigue hon-4c** (reportes y cierre de Nómina).

## hon-4c1 · Reportes de honorarios y margen con honorarios reales (17-dic-2026, P10 de `docs/propuesta-hon4.md`)
- **Honorarios médicos** (pieza `nomina/honorarios/ReportesHonorarios.tsx`) en **Nómina › Reportes** y en **Reportes ›
  RR. HH. y nómina**, solo con «Ver honorarios médicos» (la pestaña RR. HH. de Reportes se abre también con ese permiso).
  Rango de meses (hasta 24) y dos reportes, de las liquidaciones calculadas, aprobadas o pagadas:
  - **Por médico**: liquidaciones, bruto, retención, neto, pagado (pagos de su compra) y saldo, con barras **2D · 3D**.
  - **Por estudio**: veces, cobrado, honorario y % del cobrado.
  - «Exportar a Excel» (CSV con BOM) queda en la bitácora estricta. API `GET /api/honorarios/reporte|exportar-reporte`.
- **Producción por médico** (Reportes › Producción y caja) suma **Honorario** y **Para la clínica** (cobrado − insumos −
  honorario); **Margen por estudio** resta los honorarios: KPI «Honorarios médicos» y «Margen para la clínica».
  El honorario de lo ya liquidado (calculada, aprobada o pagada) es el de la liquidación; lo demás (o lo de un borrador) es
  **estimado** con la regla vigente y sale «Con estimado». Solo cuenta lo cobrado en caja (lo que paga la ARS está en
  Nómina › Honorarios) y los insumos son la misma receta de Inventario en los dos, para que cuadren. Sin el permiso, el
  margen sale «antes de honorarios» como hasta ahora.
- Pruebas: shared 3 nuevas. **Sigue hon-4c2** (cierre de Nómina: probador, pruebas, contratos, espaciado y ficha).

## cfg-nom · La configuración pasa a Configuraciones (16-dic-2026, `docs/propuesta-cfg-nomina.md`, C1–C7 aprobadas)
- Área nueva **Configuraciones › Nómina y personal** con 7 secciones: Reglas de ley, Conceptos, Estructura, Banco y
  declaraciones, Ponche: turnos y sedes, Ponche: reglas y Relojes. Son las mismas pantallas, con sus permisos.
- En Nómina se quitaron las pestañas **Parámetros** y **Estructura**; Ponche › Horarios queda con «Quién trabaja
  cuándo». Botón **«Configurar»** en el encabezado. `?pestana=parametros|estructura` lleva a su sección. Entra a esa área
  quien ve Configuración o quien ve Nómina. La campana del reloj callado abre Configuraciones › Relojes.
- Lo que en esta ficha dice «Parámetros › …» o «pestaña Estructura» hoy está en Configuraciones › Nómina y personal.

## Pendiente de datos de Carlos
- Tabla actual de acuerdos de honorarios (hon-1 se hizo con datos ficticios; se cargan cuando la envíe).
- Médicos que facturan directo a la ARS (antes de hon-2).
- Modelo del reloj ZKTeco, con ADMS y de preferencia HTTPS (antes de pon-3).

## hon-4c2 · Cierre de Nómina: COMPLETO (18-dic-2026, Carlos: «Apruebo lo recomendado»)
- **hon-4c2a (#471):** `probador-botones`, `escritor-pruebas-modulo`, `auditor-contratos` y `guardian-espaciado` sobre toda
  Nómina (ponche y honorarios incluidos). Informes en `docs/auditoria/hon-4c2-*.md`. Arreglados con prueba BTN-001, 002 y
  004, CON-001…006, 010 y 011.
- **hon-4c2b:**
  - Espaciado ESP-001…007 y ESP-1: Honorarios con `PestanasGoo`; tarjetas con relleno de 24 px (16 en el celular y dentro
    del modal); kiosco con botones de 48 px y una sola acción principal; vacío de Empleados con botón suave; separaciones
    de 8/16 px en Pulso e Importar; en Familia, un formulario a la vez.
  - BTN-003 (kit): el `Panel` lleva el foco adentro al abrir (`[data-autofocus]` o el botón de cerrar). **Toca a todos los
    módulos que usan `Panel`.**
  - BTN-005: Familia valida con el esquema de shared antes de enviar y avisa junto al formulario.
  - BTN-006: «Nueva ausencia» no ofrece a uno mismo (`propio` en la lista de empleados).
  - BTN-007: Ponchar avisa «Tu sede todavía no tiene ubicación» y desactiva Marcar (`sin_ubicacion`).
  - BTN-008: el detalle de la corrida dice qué falta en Contabilidad › Catálogo base y desactiva Aprobar (solo las cuentas
    que el asiento va a usar; `faltaCatalogo`).
  - CON-007: esquemas en `shared/nomina-revisiones.ts` (revisar novedades y préstamos, anular préstamo, revisar teléfono,
    quitar fila, eliminar estructura). CON-008: cuerpos de la web tipados con `z.input`. CON-009: salario mayor que cero en
    pantalla y API, con la fecha de Santo Domingo. CON-012: tipos de shared usados o quitados; los demás que quedan
    exportados forman parte de firmas públicas.
  - Pruebas: `hon-4c2b-revisiones`, `hon-4c2b-falta-catalogo` y BTN-007 en `ponche-marcar`.
- Quedan fuera (esperan a Carlos): el `gap` global de `.ck-apilado` y K-1…K-4 del kit.

## Cierre de nom-0 (9-dic-2026)
- `npm run verificar` en verde; `auditar-kit` 100 %; responsive sin fallas de 240 a 1440 px en `/nomina`.
- auditor-ui y auditor-seguridad: aplicados los arreglos del módulo (grupo «Otros», topes en RD$, tarjeta del kit,
  `EsqueletoModulo`, precarga, export con nombre, escala ISR con «hasta», nombres claros, permisos de nómina fuera de
  la plantilla del rol `admin` con su prueba, `Object.hasOwn` en la ruta, llaves foráneas y límites de ventas 2025).
- Regla de tamaño confirmada: Ley 187-17 art. 2 párr. I, predomina la variable superior.

## Propuestas al kit
1. ~~`Filas` corta con «…» el nombre de la fila en el celular~~: hecho en nom-2 (envuelve).
2. ~~Cifras a la derecha en `Celda` y la cabecera~~: hecho en ui-3 (`num`).
3. Fila de `Filas` en el celular más compacta (Valor y Desde en dos columnas).
4. ~~Nómina con la plantilla completa~~: hecho en nom-1.

## Parte B · M0 · Línea base (23-dic-2026, `docs/plan-ui-por-modulo.md`)

Medido en local con datos ficticios (8 empleados, 7 con salario), pantalla Empleados:

| Medida | Valor |
|---|---|
| Hojas CSS propias · `style={{}}` | 0 · 0 |
| Clases `ck-*` en los TSX (89 archivos) | 764 (`ck-fila` 183, `ck-input` 128, `ck-tag*` 184, `ck-apilado` 77, `ck-select` 75, `ck-lista` 41, `ck-card` 31) |
| `auditar-kit` | 91 % (⚠ Listas: 2 `<table>` propias en la vista previa) |
| Capturas 390 y 1440, claro y oscuro | sin página más ancha, saltos 0,001–0,003, sin errores de consola ni peticiones fallidas |
| `medir.cjs` (perfil modesto) | esqueleto 2 840 ms · título 2 985 · listo 3 422 · 589 KB (2.ª 106) · cambio 416 ms · 0 saltos · 38 fps |

Lo que se ve y se propone para M1 (se le muestra a Carlos antes de tocarlo):
1. En el celular, los filtros cortan su texto («Todos los tipo», «Todos los departan»). Cada filtro debe ir a todo el ancho o en dos columnas sin cortes.
2. «Tamaño de la empresa: Sin confirmar» ocupa una tarjeta de cifra con letra grande sin ser una cifra. Puede pasar a un `Aviso` con su acción o a una insignia en la cabecera.
3. En la tabla, el código del empleado va en una pastilla bajo el nombre y aprieta la fila (dos líneas en 36 px). Puede ir en gris pequeño junto al nombre, con la fila de 48 px en táctil.
4. Las 764 clases `ck-*` pasan a las piezas de la Parte A (`Tabla`, `Campo`, `Seleccion`, `Insignia`) y a Tailwind con tokens, sin cambiar la vista (el puente ya las iguala).

## Parte B · M1 · parte 1 (23-dic-2026, Carlos: «Los cuatro como propongo»)

- Filtros de Empleados con `Seleccion` y `BarraLista`: en el celular cada control ocupa el ancho y nada se corta.
- «Tamaño de la empresa» deja de ser tarjeta de cifra: `AvisoCategoria` (aviso con «Confirmar») solo cuando falta confirmarla o va a cambiar. Quedan 3 cifras.
- El código del empleado va en gris junto al nombre (`CeldaPrincipal junto`); Socio, Médico y «Salió el…» como `Insignia` debajo.
- Piezas nuevas del kit para no escribir `ck-*` en los módulos: `Pagina`, `CabeceraPagina`, `Apilado` (`kit/Pagina.tsx`) y `Lista`, `BarraLista`, `Buscador`, `Fila`, `CeldaPrincipal`, `CeldaAcciones` (`kit/Lista.tsx`), con muestra en `/kit` › Piezas comunes. Por dentro usan las mismas clases (mismo aspecto); `tw-fin` las pasa a Tailwind.
- Pantalla Empleados, cabecera y panel de Nómina pasados. Quedan 731 clases `ck-*` en las demás pestañas (parte 2 en adelante). Falta una pieza para el panel «Resumen» (`ck-pulse`), que usan varios módulos.

## Parte B · M1 · parte 3c (23-dic-2026)

- Piezas nuevas del kit en `kit/Lista.tsx`: `CeldaTitulo` (celda principal de solo texto) y `BarraHerramientas` (barra de la
  lista sin búsqueda); `BarraLista` acepta `clase`. Con ellas pasan 51 celdas de texto y 19 barras.
- Los mensajes que eran pastillas largas (`ck-tag` con frases: errores de los modales, plazos, vencimientos, avisos del
  recibo) pasan a `Aviso`, con su ícono en la pieza; los estados con tono calculado pasan a `Insignia` (mapas `TONO_*`
  con el tipo `Tono`). Las pastillas pulsables del calendario de Ausencias siguen con `ck-tag` por ahora.
- Clases `ck-*` en Nómina: 438 → 178.

## Parte B · M1 · parte 3d (23-dic-2026)

- `Apilado` acepta `como="form"` o `"section"` (con `onSubmit`, `noValidate`…) y `Lista` acepta `etiqueta` (aria-label).
  Con ellas y `Fila` pasan las 51 filas, los 39 apilados (formularios de los modales incluidos) y las 11 listas que
  quedaban. El componente local `Fila` de Ponche › Cierre pasa a `FilaCierre`.
- Los 21 campos sueltos (fecha, texto largo) pasan a `Campo` y `CampoArea`.
- Clases `ck-*` en Nómina: 178 → 51 (tarjetas con relleno propio, panel Resumen, chips del calendario y unos pocos más).

## Parte B · M1 · parte 3e: cierre del punto 4 (23-dic-2026)

- Piezas nuevas en `kit/Marcas.tsx`: `Tarjeta` (sección con su relleno; `apilada`), `Codigo`, `BotonNombre`,
  `ConteoElegidos`, `CajaGrafica` (con `vacia` y `textoVacio`), `Resumen` y `CeldaResumen` (panel Resumen).
- La casilla de Honorarios › Aprobar pasa a `Casilla`; las pastillas pulsables del calendario de Ausencias, a un botón
  con `Insignia`.
- **Clases `ck-*` escritas en Nómina: 764 → 0.** Lo que queda de `ck-*` vive dentro de las piezas del kit.

## Parte B · M3 · Formularios (24-dic-2026)

- `auditor-formularios-validacion`: 1 crítico y 8 importantes. Arreglados aquí: doble envío (FRM-001: `Boton ocupado`
  ahora también queda `disabled` en todo el CRM y cada guardar revisa `ocupado`), errores bajo su campo con foco al
  primero (FRM-002/003/004: piezas nuevas `useErrores` y `CampoControl error`, misma regla Zod que la API, revisión al
  salir del campo), «¿Descartar los cambios?» al cerrar con cambios (FRM-005: `useCambios` en el `antesDeCerrar` y en
  Cancelar), cédula y correo revisados también en shared (FRM-006/007) y el «neutro» pegado a las quincenas (FRM-009).
- «Nuevo empleado» es un asistente en 3 pasos: Persona → Puesto y pago → Revisar y crear (vista previa con «Cambiar»
  por bloque); Siguiente revisa solo los campos del paso. Editar sigue en un solo formulario. Lo eligió el
  coordinador siguiendo el plan; Carlos puede pedir el formulario de siempre. La ficha pregunta antes de cerrar o de
  cambiar de pestaña con datos sin guardar. Bloques en `ficha/SeccionesDatos.tsx` y la vista previa en `ResumenEmpleado.tsx`.
- RNC de la sociedad en honorarios con su dígito verificador (FRM-008). Pruebas: `shared/test/nomina-formularios.test.ts`.

## Parte B · M4 · Rapidez (24-dic-2026, Carlos: «cero CSS viejo en cada módulo y la rapidez»)

- Cada pestaña (Quincenas, Declaraciones, Novedades, Ausencias, Préstamos, Ponche, Honorarios y Reportes) baja aparte,
  cuando se abre (`lazy` + `Suspense` con el esqueleto de lista). Los modales de ficha, baja, salida e importar bajan la
  primera vez que se abren y quedan montados para cerrar con su animación (`useYaAbierto`, pieza nueva del kit).
- `cifrasHonorarios` pasa a `honorarios/cifras.ts` para que las tarjetas de arriba no arrastren toda la pestaña.
- `medir.cjs nomina` (perfil modesto, mediana de 5): título 3288 → **2642 ms**, listo 3679 → **3077 ms**, primera
  visita 600 → **491 KB**, tareas largas 287 → 300 ms, saltos 0. Frente a la línea base M0: título 2985 → 2642 ms.
## Parte B · M2 · Gráficas (24-dic-2026)

- Reportes › Costo: gráfica nueva de **área apilada** con el costo mes a mes (salario bruto + aportes de la clínica),
  como pide la tabla M2 del plan para Nómina. Sale con dos o más meses en el rango; con uno, un texto lo explica.
  Shared: `FilaCosto.meses` trae `bruto` y `aportes` por mes (prueba en `nomina-reportes.test.ts`).
- Las barras (salarios por departamento, costo por grupo, honorarios por médico) siguen con `GraficaBarras` (2D·3D y
  burbuja); la de departamentos ahora escribe moneda en la burbuja. Si una lista pasa de 12, la etiqueta dice «los 12 primeros».
- `CajaGrafica vacia` ya no dibuja la gráfica debajo del aviso (kit). `auditor-graficas`: 0 críticos.

## Parte B · M5 · Textos (24-dic-2026)

`auditor-textos`: 0 críticos, 7 importantes y 14 mejoras. Se aplicaron los importantes y las mejoras baratas:

- **De tú en todo lo interno** (TXT-001): pantallas, mensajes de `packages/shared` (honorarios) y de la API de Nómina.
  El portal y los impresos del médico siguen de usted (marca: «de usted con externos»).
- **Mensajes en español** en los esquemas que caían en el texto genérico de Zod (TXT-002): salario, notas, foto,
  días de vencimiento y aviso.
- **Botones que dicen qué hacen** (TXT-003/018/015): «Eliminar turno», «Quitar ausencia», «Anular liquidación»,
  «Restablecer PIN», «Guardar concepto», «Registrar préstamo», «Cerrar» en vez de «Listo»…
- **Errores con salida** (TXT-007/008/016): «Ese préstamo ya no existe: actualiza la lista.», el archivo de más de 5 MB,
  el equipo sin ubicación, la zona horaria y la hoja de Excel sin encabezados dicen qué hacer.
- **Un término para lo mismo** (TXT-013): «corrida» → «nómina aprobada» o «pago» en lo que se ve; plurales correctos
  (TXT-006/012) y cifras es-DO (20,000).
- Los cambios de texto se le muestran a Carlos en el antes/después de M7.

## Parte B · M6 · Celular, oscuro y accesibilidad (24-dic-2026)

Medido con Playwright: las 9 secciones en 240, 320, 375, 768, 1024 y 1440 px, en claro y oscuro, más axe (WCAG 2.2 AA)
en cada sección y en los formularios de empleado, préstamo, novedad y ausencia con sus errores a la vista.

- **Ponche en 240 px:** el Alternar de 4 vistas sacaba la página 42 px. Arreglo en el kit: `.ck-alt` pasa a fila
  deslizable sin barra cuando no cabe (sirve a todo el CRM).
- **Secciones en el celular (kit, `goo/secciones.ts`):** en menos de 300 px los íconos de 56 px se pisaban y los
  nombres se partían («Em-ple-ado-s»): ahora 2 columnas y letra de 10 px; sin relleno a los lados para que «Novedades»
  quepa en 375 px.
- **Calendario de Ausencias:** `role="grid"` sin filas (axe crítico) → lista con cada día nombrado («3 de diciembre:
  Rosa, Juan»); los encabezados de día quedan solo a la vista.
- Resultado: 0 desbordes de página, axe sin hallazgos en claro y oscuro; el foco va al primer campo con error.
- Los cambios del kit se le muestran a Carlos en el antes/después de M7.

## Parte B · M7 · Cierre (24-dic-2026)

- `guardian-espaciado`: Nómina casi limpia. Arreglado aquí: 8 px entre los botones de ícono de Familia y Documentos,
  entre las insignias de Empleados y entre los días del calendario de Ausencias (ESP-4/5/6). Del kit, para el sí de
  Carlos: radio del modal 24 px (ESP-1), 8 px entre los botones de cada fila (ESP-2) y área táctil de los nombres
  pulsables (ESP-3).
- `probador-botones`: ~145 controles, 0 críticos, un solo envío en los 8 formularios con doble clic. Arreglados:
  «¿Descartar los cambios?» sin cambios en Asignar turno, Acuerdo, Regla, ARS, Ubicación y Turno (BTN-001: la foto se
  toma al abrir cada registro); Declaraciones ya no dice «todo presentado y pagado» con filas pendientes (BTN-002);
  «Bonificación» duplicada en el ⋯ del celular (BTN-003); guardar un acuerdo sin cambios ya no crea otra versión
  (BTN-004); el DGT-3 y el IR-13 se bajan con el año en el nombre (BTN-006). Queda BTN-005 (Eliminar se ofrece a un
  empleado con historia y la API responde 409 con aviso): la lista no trae ese dato.
- `npm run auditar-kit`: Nómina 90 %, sin ✗ (las 5 `<table>` son de impresos).
- PACS: «Avisar hallazgo crítico» se abre aunque la ficha se pinte antes con la copia guardada (arregla el e2e 43 que
  fallaba a ratos en el CI).
- **Cierre aprobado (24-dic-2026, Carlos: «Todo, con los ajustes del kit»).** Se aplicaron en el kit ESP-1 (modal con
  radio de 24 px, `rounded-xl`) y ESP-2 (8 px entre los botones de cada fila, `.ck-fila__acts`). Nómina queda COMPLETA
  en la Parte B; sigue Inicio.

## pon-5 · Enlace de la tableta de ponche (27-dic-2026)
- Ponche › «Enlace para la tableta»: crear, cambiar, quitar, QR y copiar, por sede. La tableta abre `/tableta-ponche` sin sesión.
- El teléfono ya lee la ubicación (`geolocation=(self)`). Detalle en `docs/propuesta-ponche.md` §7.
