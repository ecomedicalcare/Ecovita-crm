# Reportes (`reportes`) — rep-1

Fuente en el CRM PHP: `reportes.php`, `reportes-data.php`, `reportes-export.php`, `includes/reportes-datos.php`,
`assets/js/reportes.js` y `assets/css/components/reportes.css` (Rondas 15 y 16). Plan del módulo reestructurado:
[`../plan-reportes.md`](../plan-reportes.md); rep-1 es la migración de lo que ya tenía el CRM.

En Ecognia:
- **API:** `apps/api/src/modulos/reportes/` (`rango.ts`, `citas.ts`, `pacientes.ts`, `finanzas.ts`, `datos.ts`) y
  `/api/reportes/:accion`.
- **Pantalla:** `apps/web/src/modulos/reportes/`, en `/reportes` (Finanzas › Reportes).

## Paridad
| Función del CRM | Ecognia |
|---|---|
| Permiso «Ver reportes»; cada bloque con el permiso de su módulo (Citas, Pacientes, Médicos o Citas, Finanzas = Contabilidad) | ✅ igual (`permisosRep`); sin permiso de ningún bloque, Resumen lo explica |
| Encabezado con Actualizar, Excel, Exportar PDF y menú ⋯ (Excel, PDF, Actualizar, Imprimir esta pestaña, Panel financiero, Contabilidad) | ✅ |
| Pulso de 4 cifras (Citas, Atendidos, Ingresos o Asistencia, Nuevos) con su variación, que lleva a su pestaña | ✅ |
| Período: Hoy, 7 días, 30 días, Este mes, Mes anterior, Trimestre, Año, Personalizado (hasta 1,100 días) | ✅ mismas reglas (`rangoRep`), en la URL |
| Comparación con el período anterior (mismos días del mes, trimestre o año anterior; o la misma cantidad de días antes) | ✅ |
| Serie por día (≤ 62 días), semana (≤ 200) o mes | ✅ |
| Resumen: 8 KPI con mini serie y variación, hallazgos, tendencia por estado, dona de estados, embudo, mapa de calor | ✅ |
| Citas: KPI, barras apiladas por estado, día de la semana (área polar), estudios más pedidos, origen, anticipación, mapa de calor y próximas 7 días | ✅ |
| Pacientes: activos, nuevos (y su serie), atendidos, recurrentes, edad, sexo | ✅ |
| Médicos: ranking con anillo de asistencia, citas y atendidas por médico, citas sin médico | ✅ |
| Finanzas: ingresos, gastos, utilidad, ticket, ingresos contra gastos, margen, descuentos, atendidas sin cobrar, métodos, gastos por concepto, ingresos por servicio | ✅ con la fuente corregida (ver abajo) |
| Hallazgos automáticos (día con más pacientes, hora pico, cancelaciones, recurrentes, sin cobrar, gasto más alto) | ✅ |
| Excel con membrete: una hoja por pestaña, comparación, totales con fórmula, pie con páginas; en la bitácora | ✅ (`excel.ts`, se arma en el navegador con los mismos datos) |
| PDF: todas las pestañas en la vista de impresión («Guardar como PDF») | ✅ y ahora queda en la bitácora |
| Tema claro/oscuro, reducir movimiento, 390–1520 px | ✅ con el kit, 240–1440 px, y la paleta de Personalizar › Gráficos |

## Corregido (no se replica el error del CRM)
- **Ingresos:** el CRM sumaba el costo de las citas confirmadas o completadas, aunque no se hubieran cobrado, y no veía
  lo facturado en Ventas ni el POS. Ahora son **lo cobrado de verdad** (Agenda, Ventas y POS, por movimiento): la misma
  fuente que el recibo de cierre y la producción por médico (`agenda/dinero.ts`). En la prueba, los ingresos del mes dan
  RD$ 41,981, igual que el recibo de cierre.
- **Ingresos por médico:** su producción cobrada (repartida por estudio), no el costo de sus citas.
- **Ingresos por servicio:** la producción por estudio. Los métodos de pago salen del catálogo único.
- **Estados:** «No asistió» se cuenta aparte; el CRM lo mezclaba en «otros».
- **Zona horaria:** explícita (Santo Domingo) en todas las consultas. El CRM dependía de la sesión de MySQL.
- **Ejes de conteos** sin decimales.
- **Nombres largos** de médico: bajan de línea en la gráfica, no se cortan.

## Probado (27-nov-2026, datos ficticios)
- La API responde en los 8 períodos, con su comparación.
- Los permisos por bloque se cumplen: una cajera con solo «Ver citas» ve Citas y Médicos, sin montos.
- Sin «Ver reportes» la API responde 403, y el Excel sin su permiso también.
- El Excel trae sus 5 hojas y el PDF sus 5 pestañas, y los dos quedan en la bitácora.
- Capturas a 375 y 1280 px, en claro y oscuro, sin ancho de más.
- `npm run auditar-kit`: Reportes al 100 %.

## rep-2 · Comerciales (27-nov-2026)
Pestaña **Comerciales** (como los «Reportes comerciales» de Kontab). Seis vistas en fichas, que quedan en la URL:
- **Ventas:** 8 KPI con su variación (facturas, neto, total facturado, por cobrar, costo, ganancia, margen, ITBIS),
  la gráfica de lo facturado y las notas de crédito, y la tabla por fecha.
- **Compras:** facturas, subtotal, ITBIS, retenciones, total y por pagar; gráfica de lo comprado contra lo pagado.
- **Por cliente:** facturas, neto, total, cobrado, debe y margen, con su estado de cuenta.
- **Por proveedor:** facturas, subtotal, ITBIS, total, pagado y lo que se debe, con su estado de cuenta.
- **Productos y servicios:** cantidad, neto, costo, ganancia y margen.
- **Antigüedad:** cuentas por cobrar y por pagar en tramos (corriente, 1–30, 31–60, 61–90 y +90 días), por cliente y
  proveedor.

**Reglas de cálculo y permisos:**
- **Notas de crédito:** restan.
- **Otras monedas:** van en pesos, con la tasa de su documento.
- **Costo de productos:** cantidad × costo promedio. En los estudios, el costo de insumos y honorarios llega con rep-4.
- **Permisos:**
  - ventas, clientes, productos y cuentas por cobrar piden «Ver facturas»;
  - compras, proveedores y cuentas por pagar piden «Ver contabilidad».
- **CSV** de cada vista, en la bitácora.

**Tablas:** la lista del kit con «Acciones». En celular y tableta, cada fila pasa a tarjeta: el nombre arriba y cada cifra
en su línea.

**Probado:**
- El total facturado del mes da RD$ 47,400, igual que en la base.
- Con 2 compras ficticias, lo que se debe sale en el tramo correcto: RD$ 6,800 vencidos de 1 a 30 días y RD$ 4,104
  corrientes.
- Capturas a 375 y 1280 px.

## rep-3 · Inventario (28-nov-2026)
- **Pestaña Inventario** en `/reportes` (pide «Ver inventario»). Corte por fecha (`?corte=`, hasta hoy) y CSV en la bitácora.
- **Conciliación de inventario** (como Kontab), API `GET /api/reportes/inventario`:
  - **valor del almacén al corte (kardex):** existencia × costo promedio de hoy, menos lo que entró o salió después del
    corte a su costo. Las transferencias entre almacenes no cambian el total. Un artículo sin existencia vale 0.
  - **saldo contable al corte:** saldo de apertura más los asientos confirmados de las cuentas de inventario elegidas.
    Por defecto son las de activo que se llaman «inventario»; se cambian con un clic (`?cuentas=`). Pide «Ver contabilidad»;
    sin él, solo se ve el lado del almacén.
  - **diferencia:** «Cuadra» si es menor de RD$1.
  - **avisos que explican la diferencia:** artículos sin costo, existencias negativas y movimientos posteriores al corte.
  - **detalle:** por almacén y por artículo, con el botón «Kardex».
- **Más reportes del inventario:** lotes por vencer, valorizado, consumo, reposición, movimientos y hoja de conteo. Se
  abren en Inventario ya elegidos (`/inventario?reporte=…`): no se copian.
- **Probado con datos ficticios:**
  - al corte del 1-nov: almacén RD$25,509.99 contra contabilidad RD$25,000;
  - la compra posterior de RD$750 queda fuera del corte;
  - las capturas de 300 a 1280 px, en claro y oscuro, no se cortan.

## rep-4 · Producción y caja (28-nov-2026)
- **Pestaña «Producción y caja»** en `/reportes`, con fichas de vista en la URL (`?vista=`), el período de arriba y CSV en
  la bitácora. API `GET /api/reportes/produccion`.
  - **Producción por médico:** lo cobrado repartido por médico y estudio, con un gráfico de reparto. Pide «Ver facturas».
  - **Margen por estudio:** cobrado menos los insumos según la receta del estudio en Inventario (costo promedio). Los
    honorarios quedan en «—» hasta hon-1, y se avisa qué estudios no tienen receta. Pide «Ver facturas».
  - **Cierres de caja:** cada turno con lo esperado, lo contado, la diferencia, «fuera de tolerancia» (Configuraciones ›
    Caja), los reconteos y quién aprobó. Quien supervisa caja ve todos los turnos; el resto, solo los suyos.
  - **Cobros por método:** los mismos movimientos del recibo de cierre, más lo cobrado en otra moneda (en pesos) y las
    devoluciones (notas de crédito).
- **Una sola fuente:** `agenda/dinero.ts`. **Probado con datos ficticios:** el total del mes es RD$41,981, igual que el
  recibo de cierre de la Agenda, en Producción por médico, Margen y Cobros por método.
- **Enlaces nuevos:** `/inventario?insumos=1` abre la receta de insumos y `/medicos/:id` abre la ficha del médico.

## rep-5 · Contables y fiscales (28-nov-2026)
- **Pestaña «Contables y fiscales»** en `/reportes`. Pide «Ver contabilidad». API `GET /api/reportes/contables`.
- **Resumen comparado con el período anterior**, hecho con los **mismos** reportes de Contabilidad (no calcula nada
  propio): ingresos, costos y gastos, utilidad, margen, ITBIS a pagar y flujo neto. Debajo, una gráfica mensual y una
  tarjeta de balance y efectivo (si cuadra, el efectivo al final y el ITBIS).
- **Reportes contables** (Resultados, Balance comparado, Balanza, Flujo, ITBIS, Centros de costo, Mayor y Libro diario):
  se abren en Contabilidad con el mismo período, sin copiarlos.
- **Reportes fiscales:** el 606 (Compras), el ITBIS y el 608 (anulados en Configuraciones › Comprobantes) se abren. El 607,
  609, IT-1, IR-17, IR-3 y el calendario fiscal se marcan «fin-10» hasta que existan.
- **Arreglo en Contabilidad › Reportes › ITBIS:** daba error 500 en cuanto había facturas de compra, porque restaba
  `itbis_costo`, que es un sí/no, como si fuera un monto. Ahora, si el ITBIS va al costo, no se adelanta (igual que el
  606).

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
