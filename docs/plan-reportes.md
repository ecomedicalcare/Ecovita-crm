# Plan del módulo Reportes, reestructurado (propuesta, 27-nov-2026)

> **Propuesta para Carlos.** Se construye solo lo que apruebe, fase por fase. Amplía `plan-modulos-nuevos.md` §8.
>
> El módulo **Reportes** del CRM PHP (`reportes.php`, R16) **todavía no está migrado** (⬜ en `docs/modulos/README.md`).
> Carlos (27-nov) mandó los reportes de Kontab: Reportes comerciales, Conciliación de inventario, Lotes por vencer,
> Mayor general, Balance de comprobación, Balance general y Estado de resultados. Pidió reestructurarlo para que ofrezca
> eso y más. Las capturas son referencia de funciones, nunca de diseño.

## 1 · Qué hay hoy (para no hacer nada dos veces)
| Reporte | Kontab | CRM PHP | Ecognia hoy |
|---|---|---|---|
| Ventas, compras, por cliente, por proveedor, productos y servicios con ganancia | ✔ Reportes comerciales | Solo ingresos y gastos de las citas | ✘ **falta** |
| Conciliación de inventario (almacén contra contabilidad al corte) | ✔ | ✘ | ✘ **falta** (hay existencias valorizadas, pero no el cuadre contra la cuenta) |
| Lotes por vencer | ✔ | ✘ | ✔ en Inventario (reporte «vencimientos», FEFO) |
| Existencias, movimientos, reposición, conteo | parcial | ✘ | ✔ en Inventario (con CSV y Excel) |
| Mayor general | ✔ | ✔ contabilidad | ✔ Contabilidad › Mayor |
| Balance de comprobación | ✔ | ✔ | ✔ Contabilidad › Balanza |
| Balance general | ✔ | ✔ | ✔ Contabilidad › Balance general |
| Estado de resultados | ✔ | ✔ | ✔ Contabilidad › Resultados (comparado) |
| Flujo de efectivo, ITBIS, centros de costo | ✘ | ✔ | ✔ Contabilidad |
| Reportes DGII (606, 607, 608, IT-1, IR-17) | ✔ | parcial | En el plan de Fiscal (fin-10) |
| Citas, pacientes, médicos, estudios e indicadores clínicos | ✘ | ✔ **Reportes** (pestañas e «insights») | ✘ **falta migrarlo** |
| Producción por médico y cierre de caja | ✘ | parcial | ✔ Agenda (ag-2d) y Ventas › Caja (ag-2) |

**Conclusión:** lo contable y gran parte de lo de inventario ya existen en Ecognia, pero están repartidos en cada
módulo. Faltan tres cosas:
1. **una sola pantalla de Reportes**;
2. los **comerciales** y la **conciliación de inventario**;
3. **migrar los reportes clínicos del CRM PHP**, con paridad completa (regla de la migración).

## 2 · Cómo queda: una pantalla, grupos con `PestanasGoo`
`/reportes`, en Finanzas › Reportes (ya está en el menú). Arriba van los filtros comunes:
- período: hoy, mes, mes anterior, trimestre, año o rango, como el PHP;
- comparar con el período anterior;
- sede o empresa y médico.

Después, una pestaña por grupo y, en cada una, los reportes del grupo. Cada reporte trae sus KPIs, la tabla (`.ck-lista`)
y el gráfico si sirve. Se exporta en CSV, Excel, PDF o impreso, y **cada exportación queda en la bitácora**.

| Grupo | Reportes |
|---|---|
| **Clínicos** (migrados del PHP) | Citas: estados, no-show, cancelaciones, anticipación, origen web o recepción, mapa de calor día × hora. Pacientes: nuevos, recurrentes, edad, sexo, procedencia. Médicos: citas y estudios por médico. Estudios: los más pedidos y su tendencia. Indicadores («insights»): embudo agendada → llegó → atendida → cobrada |
| **Comerciales** (como Kontab, y más) | Ventas por día o mes (facturas, notas de crédito que restan y de débito que suman, ITBIS, por cobrar). Compras. Por cliente. Por proveedor. Productos y servicios con **costo y ganancia** (costo promedio del inventario). Antigüedad de cuentas por cobrar y por pagar (30, 60, 90, +90) |
| **Producción médica** | Producción por médico y estudio (ag-2d, una sola fuente). Margen por estudio: precio − insumos − honorarios. Honorarios liquidados y por liquidar (cuando exista hon-1) |
| **Caja y cobros** | Cierres de turno, diferencias y aprobaciones, por cajero y caja física. Cobros por método. Moneda extranjera. Devoluciones |
| **ARS** | Facturado, cobrado y glosado por ARS; antigüedad de lo que deben las ARS; las glosas más frecuentes (cuando exista el módulo de ARS) |
| **Inventario** | **Conciliación de inventario** (nueva): existencias × costo promedio al corte contra el saldo de las cuentas de inventario, con la diferencia y su detalle. Lotes por vencer, existencias valorizadas, rotación, consumo por estudio, reposición. Los que ya existen se abren desde aquí, sin copiarlos |
| **Contables** | Resultados, Balance general, Balanza, Mayor, Flujo, ITBIS, Centros de costo: **los de Contabilidad**, abiertos desde aquí (no se duplican) |
| **Fiscales** | Enlace a Reportes DGII: 606, 607, 608, IT-1, IR-17 e IR-3 (fin-10 y Nómina) |
| **RR. HH. y Nómina** | Costo de nómina por departamento, centro de costo y médico; asistencia y horas extra; vacaciones; vencimientos de exequátur y certificaciones (cuando exista Nómina, `plan-nomina.md`) |

**Reglas para todos:**
- **Una sola fuente por cifra:**
  - el dinero cobrado sale de `agenda/dinero.ts`, igual que el recibo de cierre y la producción;
  - lo facturado sale de los documentos de Ventas;
  - lo contable sale de los asientos.

  Ningún reporte calcula lo mismo por otro camino. Cada cifra igual en dos reportes se prueba en el cuadre.
- **Permisos por grupo:** `puede_ver_reportes`, más el permiso del área (citas, facturas, contabilidad, inventario o
  nómina). Los montos por médico piden «Ver facturas» (decisión 5 de ag-2).
- **Rapidez:** consultas con índices y un límite de 2 años por consulta. Los reportes pesados se calculan aparte y
  muestran «actualizado a las …».
- **Diseño:** el kit (`PestanasGoo`, `.ck-lista`, KPIs del kit), 240–1440 px, claro y oscuro, nada cortado.

## 3 · Fases
| Fase | Qué se entrega |
|---|---|
| **rep-1** ✅ (27-nov, ficha `docs/modulos/reportes.md`) | Pantalla `/reportes` con filtros comunes, grupos, exportaciones con bitácora y favoritos. **Migración completa de los reportes clínicos del PHP** (Citas, Pacientes, Médicos, Estudios, Indicadores; Excel y PDF; ficha de paridad `docs/modulos/reportes.md`) |
| **rep-2** ✅ (27-nov) | **Comerciales:** ventas, compras, por cliente, por proveedor, productos y servicios con ganancia, antigüedad de cuentas por cobrar y por pagar |
| **rep-3** ✅ (28-nov) | **Inventario:** conciliación (almacén contra contabilidad al corte), más los de Inventario abiertos desde aquí (lotes por vencer, valorizado, rotación, consumo por estudio) |
| **rep-4** ✅ (28-nov) | **Producción médica y Caja:** producción y margen por estudio; cierres, diferencias, cobros por método |
| **rep-5** ✅ (28-nov) | **Contables y fiscales:** los de Contabilidad y Fiscal en la misma pantalla (sin duplicarlos); comparación de períodos |
| **rep-6** | **ARS y RR. HH.:** cuando existan sus módulos |
| **rep-7** | **Envío programado:** un reporte elegido por correo cada día, semana o mes (por ejemplo, el cierre o la producción). Tablero de Finanzas (fin-11) con las mismas cifras |

Cada fase cierra con:
- capturas a Carlos (375 y 1280 px, claro y oscuro);
- el cuadre: el mismo total en el reporte, en la Agenda y en Contabilidad;
- `npm run verificar` y un PR en verde.

## 4 · Decisiones para Carlos (con la propuesta por defecto)
1. **¿Una sola pantalla de Reportes que también abre los contables y los de inventario?** *(propuesta: sí; los reportes
   siguen viviendo en su módulo y aquí se abren, sin copias)*
2. **Ganancia de productos y servicios:** costo promedio del inventario; en los estudios, además, los insumos y los
   honorarios (margen real por estudio). *(propuesta)*
3. **Orden:** rep-1 primero, porque es la migración pendiente del CRM; luego rep-2 y rep-3, que son los que mostró de
   Kontab. *(propuesta)*
4. **¿Qué reportes quiere recibir por correo** cada día o semana? *(propuesta: el cierre del día y la producción por
   médico de la semana)*
5. **Antigüedad de cobros:** tramos de 30, 60, 90 y +90 días, como Kontab. *(propuesta)*
