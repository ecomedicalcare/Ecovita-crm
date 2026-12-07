# Ecognia — Módulos financieros: documento de traspaso para Claude Code

Preparado para Carlos Cruz (ECOMEDICC) · Diciembre 2026 · Versión 1

> **Cómo se usa hoy (7-dic-2026):** este documento es una **referencia de principios** (§4, §8, §10, §11, §18), no el
> plan. El plan es `docs/plan-finanzas.md`: fin-1 … fin-9 ya están hechas, así que su «Fase 0 desde cero» no aplica.
> Lo que este documento pide y faltaba entra en **fin-14 · Integridad contable**. Ya no aplica:
> - auditar o portar el CRM PHP (`carcopilator`): Ecognia no se relaciona con él (CLAUDE.md, 7-dic);
> - mPDF: Ecognia no lo usa;
> - la skill `ecognia-guidance` y los agentes del §13: no existen; los cubren `auditor-finanzas`, `auditor-flujos`,
>   `auditor-seguridad`, `auditor-datos` y `asesor-legal`.
>
> Preguntas del §19 que ya responde el repo: 5 (DOP, USD con tasa en Tesorería), 7 (Caja con turnos y arqueo, fin-4c1),
> 8 (nómina con plan propio; inventario con costo promedio en fin-8) y 10 (orden de `plan-finanzas.md`). **Abiertas para
> Carlos:** 1 (contador externo), 2 (fecha de e-CF obligatorio), 3 (ITBIS de los servicios de diagnóstico y retenciones),
> 6 (honorarios a médicos) y 9 (multiempresa).

## 1. Instrucciones para Claude Code

Lee este documento completo antes de escribir código. Reglas de trabajo:

- Trabaja por fases (sección 16). No pases a la siguiente fase sin cumplir los criterios de aceptación de la actual.
- Todo lo marcado con ⚠️ requiere confirmación de Carlos antes de implementarse.
- Los datos fiscales de la DGII (tipos de comprobante, tasas, formatos de reportes, fechas de obligatoriedad) están escritos de memoria. Verifícalos contra fuentes oficiales de la DGII antes de codificarlos.
- Los repos de la sección 14 son referencia de diseño. No copies código; revisa la licencia (varios son AGPL/GPL).
- Regla vigente en Ecognia: migración módulo por módulo, con paridad completa antes de avanzar.
- Sigue las convenciones que ya existan en el repo (nombres, estructura, estilo). Documenta y comunica en español.
- Antes de diseñar, audita lo que existe hoy (sección 16, Fase 0). No asumas.

## 2. Contexto

**Negocio:** ECOMEDICC, centro de diagnóstico por imágenes en Gazcue, Santo Domingo, República Dominicana.

**Producto:** Ecognia, el CRM del centro (medicrm.ecomedicc.do). Hoy es de uso interno; a futuro Carlos quiere poder venderlo a otros centros médicos. ⚠️ Decidir temprano si el modelo de datos será multi-tenant (sección 19).

**Stack actual (nuevo):**

- React 19 + Vite + TypeScript (SPA) en `apps/web`.
- Next.js 15 solo como API en `apps/api`.
- PostgreSQL, autenticación con JWT.
- Monorepo con npm workspaces: `apps/web`, `apps/api`, `packages/shared`.
- CI con GitHub Actions; despliegue por FTP a SmarterASP (IIS + iisnode).
- Repos: `ecomedicalcare/Ecovita-crm` (nuevo), `carcopilator` (CRM PHP anterior) y `ecovita-skills`.

**Sistema anterior:** PHP/MySQL hecho desde cero, sin frameworks (MySQLi con prepared statements, mPDF, SweetAlert2, helpers `tienePermiso()` y `verificarCsrf()`). Módulos existentes: agenda, PACS radiológico, certificados, documentos legales, inventario, pacientes, configuración.

**Otras fuentes de reglas de negocio:** el sistema Excel/VBA ECO MEDIC CARE (registro de pacientes, gastos y reportes financieros). Úsalo para descubrir cómo se manejan hoy los ingresos, gastos y reportes.

**Trabajo paralelo en curso:** endurecimiento de seguridad (MFA, normalización del nombre de usuario, auditoría por fases) y la skill propia `ecognia-guidance`. Los módulos financieros deben respetar esas guías.

**Problema:** el CRM tiene deficiencias en el área financiera. Este documento define cómo construir los módulos correctamente.

## 3. Objetivo y alcance

Construir en Ecognia, con calidad contable y fiscal para República Dominicana:

1. **Contabilidad general:** plan de cuentas, asientos de partida doble, periodos, cierres y estados financieros.
2. **Ventas y facturación:** comprobantes con NCF (y luego e-CF), notas de crédito y débito, cobros de contado.
3. **Cuentas por cobrar (CxC):** pacientes, empresas y aseguradoras (ARS), aplicación de pagos, antigüedad de saldos, estados de cuenta.
4. **Cuentas por pagar (CxP):** proveedores, facturas de proveedor, pagos programados, honorarios.
5. **Finanzas y tesorería:** bancos, caja, movimientos, conciliación bancaria, flujo de caja.
6. **Fiscal:** reportes 606, 607 y 608, preparación del ITBIS, retenciones, e-CF.
7. **Reportes y dashboards:** balance, estado de resultados, flujo de caja, antigüedad, indicadores.

⚠️ Fuera de alcance por ahora (confirmar): nómina, activos fijos y depreciación, inventario valorizado.

## 4. Principios de diseño contable (no negociables)

1. **Partida doble:** todo hecho económico genera un asiento donde débitos = créditos. Se valida en la base de datos (trigger o constraint) y en la API.
2. **Inmutabilidad:** un asiento contabilizado no se edita ni se borra. Se corrige con un asiento de reverso. Las facturas y comprobantes emitidos se anulan o se acreditan, no se eliminan.
3. **Dinero exacto:** columnas `NUMERIC(18,2)` en PostgreSQL. En TypeScript usa una librería decimal (decimal.js o big.js), nunca `number` para sumas. Tasas de cambio en `NUMERIC(18,6)`.
4. **Moneda:** DOP como moneda funcional; ⚠️ confirmar si se maneja USD y cómo se registran las diferencias cambiarias.
5. **Periodos:** un periodo cerrado no admite asientos. Reabrir requiere permiso especial y queda auditado.
6. **Idempotencia:** toda operación que genera asientos usa una `idempotency_key` única, para que un reintento no duplique registros.
7. **Trazabilidad:** cada asiento guarda `origen_tipo` y `origen_id` (factura, cobro, pago, etc.) y quién lo creó y cuándo. Log de auditoría de lectura y escritura sensible.
8. **Numeración sin huecos:** NCF y números internos se asignan de forma atómica (transacción con bloqueo o secuencia dedicada) y los huecos se documentan (anulaciones, reporte 608).
9. **Segregación de funciones:** quien registra no es necesariamente quien aprueba o paga. Permisos granulares por acción.
10. **Todo con pruebas:** pruebas de propiedad sobre el libro mayor (siempre cuadra, el balance de comprobación suma cero, el reverso deja saldo neto cero).

## 5. Arquitectura propuesta

- `packages/shared`: esquemas Zod, tipos, utilidades de dinero y fechas, catálogos fiscales (tipos de comprobante, tasas).
- `apps/api`: rutas por módulo (`/finanzas/...`), servicios de dominio (ledger, facturación, cobros, pagos, fiscal), repositorios con consultas parametrizadas y transacciones explícitas.
- `apps/web`: carpeta por feature (`finanzas/contabilidad`, `finanzas/ventas`, `finanzas/cxc`, `finanzas/cxp`, `finanzas/tesoreria`, `finanzas/fiscal`, `finanzas/reportes`), con skeletons de carga, tablas con vista de tarjetas en pantallas pequeñas y tema oscuro.
- Migraciones SQL versionadas y reversibles. Seeds para el plan de cuentas base.
- Regla de dominio: los módulos clínicos (agenda, PACS, certificados) no escriben en el libro mayor directamente; emiten eventos o llaman al servicio de facturación.

## 6. Modelo de datos (esquema inicial, PostgreSQL)

Núcleo del libro mayor (ajustar a convenciones del repo):

```sql
CREATE TABLE cuentas (
  id BIGSERIAL PRIMARY KEY,
  codigo TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('activo','pasivo','patrimonio','ingreso','costo','gasto')),
  naturaleza TEXT NOT NULL CHECK (naturaleza IN ('deudora','acreedora')),
  padre_id BIGINT REFERENCES cuentas(id),
  acepta_movimientos BOOLEAN NOT NULL DEFAULT TRUE,
  activa BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE periodos (
  id BIGSERIAL PRIMARY KEY,
  anio INT NOT NULL,
  mes INT NOT NULL CHECK (mes BETWEEN 1 AND 12),
  estado TEXT NOT NULL DEFAULT 'abierto' CHECK (estado IN ('abierto','cerrado')),
  UNIQUE (anio, mes)
);

CREATE TABLE asientos (
  id BIGSERIAL PRIMARY KEY,
  numero BIGINT NOT NULL UNIQUE,
  fecha DATE NOT NULL,
  periodo_id BIGINT NOT NULL REFERENCES periodos(id),
  descripcion TEXT NOT NULL,
  origen_tipo TEXT,
  origen_id BIGINT,
  estado TEXT NOT NULL DEFAULT 'contabilizado' CHECK (estado IN ('borrador','contabilizado','revertido')),
  revierte_a BIGINT REFERENCES asientos(id),
  idempotency_key TEXT UNIQUE,
  creado_por BIGINT NOT NULL,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE asiento_lineas (
  id BIGSERIAL PRIMARY KEY,
  asiento_id BIGINT NOT NULL REFERENCES asientos(id),
  cuenta_id BIGINT NOT NULL REFERENCES cuentas(id),
  tercero_id BIGINT,
  debito NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (debito >= 0),
  credito NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (credito >= 0),
  moneda CHAR(3) NOT NULL DEFAULT 'DOP',
  monto_origen NUMERIC(18,2),
  tasa_cambio NUMERIC(18,6),
  CHECK ((debito = 0) <> (credito = 0))
);
-- Trigger o función al contabilizar: SUM(debito) = SUM(credito) por asiento.
-- Trigger: bloquear UPDATE y DELETE sobre asientos y líneas contabilizados.
-- Trigger: bloquear inserciones en periodos cerrados.
```

Tablas por módulo (diseñar con la misma disciplina):

- **Terceros:** `terceros` (pacientes, empresas, proveedores, ARS, médicos) con RNC o cédula validados. ⚠️ Decidir si se reutiliza la tabla de pacientes o se crea una vista unificada.
- **Ventas:** `comprobantes`, `comprobante_lineas`, `secuencias_comprobante` (tipo, serie, rango autorizado, vencimiento, próximo número), `notas_credito`.
- **Cobros:** `cobros`, `cobro_aplicaciones` (un cobro puede cubrir varias facturas y un saldo a favor).
- **ARS y seguros:** `aseguradoras`, `autorizaciones`, `reclamaciones` (por lote), `reclamacion_lineas`, `glosas` (rechazos y ajustes).
- **Compras y CxP:** `facturas_proveedor`, `facturas_proveedor_lineas`, `pagos`, `pago_aplicaciones`, `retenciones`.
- **Tesorería:** `cuentas_bancarias`, `movimientos_bancarios`, `conciliaciones`, `conciliacion_items`, `cajas` y `turnos_caja` si hay cobro en el centro.
- **Auditoría:** `auditoria_finanzas` (usuario, acción, entidad, antes, después, IP, fecha).

## 7. Requisitos funcionales por módulo

### 7.1 Contabilidad general

- Plan de cuentas jerárquico con plantilla base editable.
- Asientos manuales con validación de cuadre; asientos automáticos desde los demás módulos.
- Libro diario, mayor por cuenta y balance de comprobación.
- Estado de resultados y balance general por periodo y comparativos.
- Cierre de periodo con checklist (conciliaciones hechas, facturas pendientes, asientos en borrador).
- Reverso de asientos con referencia al original.

### 7.2 Ventas y facturación

- Emisión de comprobante a paciente, empresa o aseguradora desde un estudio o servicio realizado.
- Catálogo de servicios con precio, tratamiento de ITBIS (gravado o exento) y cuenta contable de ingreso.
- Descuentos, convenios y copagos.
- Notas de crédito y débito referenciadas a la factura original.
- Anulación controlada con motivo y registro para el reporte 608.
- PDF con mPDF o equivalente en Node, con los datos fiscales requeridos.

### 7.3 Cuentas por cobrar

- Saldo por tercero y por factura; estado de cuenta imprimible.
- Cobros con aplicación a una o varias facturas, cobros parciales y saldo a favor.
- Antigüedad de saldos (0-30, 31-60, 61-90, más de 90 días).
- Flujo ARS: autorización → servicio → factura o reclamación por lote → pago de la ARS → conciliación contra la reclamación → manejo de glosas y diferencias.
- Recordatorios de cobro (email y WhatsApp, reutilizando la infraestructura de notificaciones de la agenda si aplica).

### 7.4 Cuentas por pagar

- Registro de facturas de proveedor con NCF del proveedor validado, vencimiento y retenciones.
- Programación de pagos, aprobación y registro del pago (cheque, transferencia, efectivo).
- Honorarios de médicos y radiólogos y otros gastos recurrentes (⚠️ confirmar el esquema de pago).
- Antigüedad de saldos por pagar y calendario de vencimientos.

### 7.5 Finanzas y tesorería

- Cuentas bancarias y caja con saldos conciliados.
- Importación de extractos bancarios (CSV) y conciliación asistida.
- Flujo de caja real y proyectado (a partir de CxC y CxP).
- Transferencias entre cuentas propias.

### 7.6 Fiscal

- Ver sección 8.

### 7.7 Reportes y dashboards

- Ingresos por servicio, por modalidad, por aseguradora y por médico referidor.
- Antigüedad de CxC y CxP, flujo de caja, margen por servicio, indicadores de cobranza.
- Exportación a PDF y Excel. Skeletons de carga y estados vacíos claros.

## 8. Fiscal de República Dominicana (verificar todo con la DGII)

- **Comprobantes fiscales:** NCF tradicionales (por ejemplo B01 crédito fiscal, B02 consumo, B04 nota de crédito, B14 regímenes especiales, B15 gubernamental) y comprobantes fiscales electrónicos e-CF bajo la Ley 32-23 (por ejemplo E31 crédito fiscal, E32 consumo, E33 nota de débito, E34 nota de crédito, E41 compras, E43 gastos menores, E44 regímenes especiales, E45 gubernamental, E46 exportaciones, E47 pagos al exterior). ⚠️ Confirmar los códigos y el calendario de obligatoriedad vigente para ECOMEDICC.
- **Secuencias:** control de rangos autorizados, vencimiento y alertas cuando quedan pocos números.
- **Reportes de envío de datos:** 606 (compras y gastos), 607 (ventas), 608 (comprobantes anulados), con generación del archivo en el formato oficial y validaciones previas.
- **ITBIS:** tasa general y tratamiento de exentos. ⚠️ Los servicios médicos y de diagnóstico pueden tener tratamiento especial; confirmarlo con el contador, porque define cómo se modelan los servicios (gravado o exento) y el ITBIS adelantado.
- **Retenciones:** ISR e ITBIS retenidos a proveedores o por terceros. ⚠️ Definir con el contador cuáles aplican.
- **e-CF:** firma XML (XMLDSig), envío, recepción, aprobación comercial y anulaciones, con ambientes de pruebas y certificación ante la DGII. Diseñar la facturación con una capa de emisión intercambiable (NCF hoy, e-CF después) para no rehacer el modelo.
- **Validación de RNC y cédula** contra el padrón cuando sea posible.

## 9. Contexto clínico que afecta el diseño

- Pacientes particulares y asegurados conviven. Un mismo estudio puede generar una parte a cobrar a la ARS y un copago al paciente.
- Las ARS pagan por lotes con rechazos y ajustes (glosas); la conciliación debe poder casar un pago con varias reclamaciones.
- Hay convenios con empresas y descuentos por volumen.
- Los egresos típicos incluyen honorarios médicos, insumos (contraste, placas), mantenimiento de equipos, alquiler y servicios.
- El inventario existe como módulo; ⚠️ decidir si su costo se integra a contabilidad ahora o después.

## 10. Seguridad y auditoría

- Permisos granulares por acción (ver, crear, aprobar, anular, cerrar periodo, reabrir periodo, exportar).
- Respetar MFA y la normalización de usuario del trabajo de seguridad en curso; seguir las guías de `ecognia-guidance`.
- Consultas SQL siempre parametrizadas; validar toda entrada con Zod en el borde de la API.
- Protección frente a CSRF y XSS según el esquema JWT elegido; rate limiting en endpoints sensibles.
- Auditoría inmutable de acciones financieras; datos sensibles (RNC, cuentas bancarias) protegidos y enmascarados en la UI.
- Nunca registrar números de tarjeta ni credenciales en logs.

## 11. UI y experiencia

- Seguir el design system de Ecognia (tokens, paleta, tipografía, responsive, tema oscuro).
- Tablas financieras con totales fijos, alineación numérica a la derecha, formato monetario consistente y vista de tarjetas en pantallas pequeñas.
- Skeletons de carga y estados vacíos en cada pantalla; gráficas con texto alternativo.
- Confirmaciones explícitas en acciones irreversibles (contabilizar, anular, cerrar periodo).
- Mensajes de error en español claro, sin jerga técnica.

## 12. Skill propia: ecognia-finanzas

Sigue el patrón de `ecognia-guidance` (guías con CLI de búsqueda y recuperación, categorías y evals):

```
ecognia-finanzas/
  SKILL.md
  guides/
    libro-mayor.md
    ventas-facturacion.md
    cuentas-por-cobrar.md
    cuentas-por-pagar.md
    tesoreria-conciliacion.md
    fiscal-rd.md
    migracion-php-react.md
    ui-financiera.md
  cli/            (comandos search y retrieve)
  evals/          (casos de prueba por guía)
```

Cada guía incluye: cuándo aplica, reglas obligatorias, ejemplo de implementación en el stack de Ecognia, errores comunes y checklist de revisión. Empezar por `libro-mayor.md` y `fiscal-rd.md`. Cada guía debe tener evals que verifiquen que el agente aplica las reglas (por ejemplo, que nunca use `number` para dinero y que siempre reverse en vez de editar).

## 13. Agentes especializados

Definirlos en `.claude/agents/` con rol, herramientas permitidas y criterio de salida:

1. **arquitecto-contable:** diseña plan de cuentas, esquema y asientos automáticos por tipo de operación. Salida: ADR y migraciones.
2. **agente-fiscal-rd:** valida comprobantes, secuencias, ITBIS, retenciones y formatos 606/607/608 contra fuentes oficiales. Salida: informe de cumplimiento con referencias.
3. **agente-cobranza-ars:** diseña y revisa el flujo de autorizaciones, reclamaciones, glosas y conciliación de pagos de aseguradoras.
4. **agente-cxp-tesoreria:** facturas de proveedor, programación de pagos, bancos y conciliación.
5. **auditor-integridad:** revisa que los asientos cuadren, que no existan huecos de numeración, que los módulos concilien con el mayor y que no haya ediciones sobre registros inmutables. Se ejecuta en cada PR financiero.
6. **auditor-seguridad-finanzas:** permisos, auditoría, inyección, exposición de datos sensibles.
7. **auditor-ui-financiera:** design system, tablas, skeletons, responsive y accesibilidad en pantallas financieras.
8. **agente-migracion:** mapea datos de MySQL y del Excel a PostgreSQL, con scripts de conciliación entre origen y destino.

## 14. Repos de referencia (solo diseño; revisar licencias)

- `bigcapitalhq/bigcapital` (TypeScript): partida doble, facturas, bills, pagos. La referencia más cercana al stack.
- `frappe/books` (TypeScript, archivado): modelo de partida doble e inventario.
- `idurar/idurar-erp-crm` (Node + React): ERP y CRM juntos.
- `akaunting/akaunting` y `Dolibarr/dolibarr` (PHP): flujos maduros de cobros, pagos y facturación.
- `RouxelDev/dgii-ecf-rd` (TypeScript, reciente y con pocas estrellas): guía e-CF con XSD, catálogos y skill para agentes. Validar siempre contra la documentación oficial de la DGII.
- Otros candidatos para evaluar: `glecf/ecf-dgii-para-odoo` (Python) y `dev-fcastro/dgii-ecf` (SDK .NET), solo para entender el flujo de firma y envío.

Tarea para Claude Code: con el conector de GitHub, leer los esquemas y módulos de cobros y pagos de estos repos y extraer patrones para las guías de la skill, sin copiar código.

## 15. Skills existentes que conviene usar

`journal-entry` y `journal-entry-prep` (asientos), `reconciliation` (conciliaciones), `financial-statements` (estados financieros), `close-management` (cierre de periodo), `variance-analysis` (análisis de variaciones), `finance-council` (decisiones de finanzas con varios agentes), junto con las skills de arquitectura de datos y APIs que ya tengas instaladas. Son genéricas: adáptalas con las reglas de este documento.

## 16. Plan por fases

**Fase 0 — Auditoría y descubrimiento.** Inventario de lo que existe hoy en el CRM PHP, en Ecognia y en el Excel; reglas de negocio actuales; mapa de datos. Entregable: informe y ADR con decisiones abiertas. Aceptación: Carlos valida el informe.

**Fase 1 — Fundamentos contables.** Plan de cuentas, periodos, asientos, permisos, auditoría y pruebas de propiedad. Aceptación: todas las pruebas de propiedad pasan; un asiento desbalanceado es imposible de guardar; un periodo cerrado rechaza movimientos.

**Fase 2 — Ventas y facturación.** Catálogo de servicios, comprobantes con NCF, notas de crédito, anulaciones y asientos automáticos. Aceptación: cada factura genera su asiento y los totales cuadran con el mayor.

**Fase 3 — Cuentas por cobrar.** Cobros y aplicaciones, estados de cuenta, antigüedad y flujo ARS. Aceptación: el saldo de CxC en el auxiliar iguala la cuenta de control del mayor.

**Fase 4 — Cuentas por pagar y tesorería.** Facturas de proveedor, pagos, bancos y conciliación. Aceptación: el auxiliar de CxP concilia con el mayor y la conciliación bancaria cierra en cero diferencias.

**Fase 5 — Fiscal.** Reportes 606, 607 y 608, preparación del ITBIS y la integración e-CF (con certificación). Aceptación: los archivos pasan la validación oficial y coinciden con el mayor.

**Fase 6 — Reportes y dashboards.** Estados financieros, flujo de caja e indicadores. Aceptación: los reportes cuadran con el mayor y cargan con skeletons.

**Fase 7 — Migración y operación en paralelo.** Carga de datos históricos y periodo de uso paralelo con el sistema anterior. Aceptación: conciliación origen-destino sin diferencias.

**Fase 8 — Multi-tenant (solo si se decide vender Ecognia).**

En paralelo a las fases 1 a 3: crear la skill `ecognia-finanzas` y los agentes de la sección 13.

## 17. Migración desde PHP/MySQL y Excel

- Mapear tablas de ingresos, gastos, pacientes y cobros del sistema anterior a los nuevos esquemas.
- Scripts de migración idempotentes y con reporte de conciliación (totales por periodo, por tercero, por cuenta).
- No migrar datos sucios sin una lista de excepciones revisada por Carlos.
- Mantener los números de comprobante históricos y respetar la continuidad de las secuencias fiscales.

## 18. Estrategia de pruebas

- Pruebas unitarias del dominio (redondeos, ITBIS, aplicación de pagos, antigüedad).
- Pruebas de propiedad del libro mayor (aleatorias): siempre cuadra, el reverso anula, el balance de comprobación suma cero.
- Pruebas de integración de API con base de datos real de pruebas.
- Pruebas de concurrencia en la asignación de NCF y números de asiento.
- Pruebas end-to-end de los flujos críticos: factura → cobro → conciliación; factura de proveedor → pago.
- CI en GitHub Actions: lint, tipos, pruebas y migraciones en base limpia.

## 19. Preguntas abiertas para Carlos (⚠️)

1. ¿Hoy llevan la contabilidad en otro sistema o con un contador externo? ¿Qué entrega el contador y en qué formato?
2. ¿Ya están obligados a e-CF o siguen con NCF tradicional? ¿Con qué fecha?
3. ¿Los servicios de diagnóstico están exentos de ITBIS en su caso? ¿Hay retenciones aplicables?
4. ¿Con qué ARS y empresas trabajan y cómo se les factura (por estudio o por lote)?
5. ¿Manejan USD o solo DOP?
6. ¿Pagan honorarios o comisiones a médicos lectores o referidores? ¿Con qué regla?
7. ¿Hay caja con cobro directo en el centro (turnos, cuadre diario)?
8. ¿Se incluye ahora el inventario valorizado, la nómina o los activos fijos?
9. ¿Ecognia será multi-tenant desde el inicio?
10. ¿Prioridad: facturación y cobranza primero, o contabilidad general primero?

## 20. Prompt inicial sugerido para Claude Code

Pega esto en la primera sesión:

```
Lee el documento «Ecognia — Módulos financieros: documento de traspaso para Claude Code» completo. Empieza por la Fase 0: audita el repo actual (Ecovita-crm), el CRM PHP anterior (carcopilator) y los datos disponibles del sistema Excel, y entrégame un informe con lo que existe, lo que falta y las decisiones abiertas de la sección 19. No escribas código de producción hasta que yo valide el informe. Crea en paralelo el esqueleto de la skill ecognia-finanzas y de los agentes de la sección 13. Respeta las convenciones del repo, las guías de ecognia-guidance y las reglas de la sección 4.
```
