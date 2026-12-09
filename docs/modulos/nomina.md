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
- Queda para una ronda de estilo: listas de Documentos y Familia con `Filas`, `CampoFecha` en lugar del selector de
  fecha del navegador y el error junto a su campo en la ficha.
- **Propuestas al kit (a Carlos, sin aplicar):** K1 `Campo` con `htmlFor` como pieza común; K2 una sola pieza para
  elegir archivo (`ZonaArchivo`, con teclado y táctil); K3 el título de sección pequeño como clase del kit; K4 ¿filtros
  con etiqueta visible?

## Pendiente de datos de Carlos
- Tabla actual de acuerdos de honorarios (antes de hon-1).
- Médicos que facturan directo a la ARS (antes de hon-2).
- Modelo del reloj ZKTeco, con ADMS y de preferencia HTTPS (antes de pon-3).

## Cierre de nom-0 (9-dic-2026)
- `npm run verificar` en verde; `auditar-kit` 100 %; responsive sin fallas de 240 a 1440 px en `/nomina`.
- auditor-ui y auditor-seguridad: aplicados los arreglos del módulo (grupo «Otros», topes en RD$, tarjeta del kit,
  `EsqueletoModulo`, precarga, export con nombre, escala ISR con «hasta», nombres claros, permisos de nómina fuera de
  la plantilla del rol `admin` con su prueba, `Object.hasOwn` en la ruta, llaves foráneas y límites de ventas 2025).
- Regla de tamaño confirmada: Ley 187-17 art. 2 párr. I, predomina la variable superior.

## Propuestas al kit (esperan a Carlos; tocan todos los módulos)
1. `Filas` corta con «…» el nombre de la fila en el celular (`kit/estilos/09-listas.css`): una variante que envuelva el
   texto, porque la regla es que nada se corte.
2. Una variante de `Celda` y de la cabecera para cifras a la derecha (plan §0.4).
3. Fila de `Filas` en el celular más compacta (Valor y Desde en dos columnas).
4. ~~Nómina con la plantilla completa~~: hecho en nom-1.
