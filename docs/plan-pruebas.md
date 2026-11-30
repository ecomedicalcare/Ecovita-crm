# Plan de pruebas automáticas (A1 de `docs/revision-arquitectura.md`)

Desde el 30-nov-2026, el check «revisar» del CI corre dos tipos de prueba. Si una falla, el PR queda en rojo. Las dos
usan solo **datos ficticios**: nunca una copia de la base real ni datos de pacientes.

## 1. Cálculos (Vitest) · `npm run probar`
- Viven en `packages/*/test/*.test.ts` (y `apps/*/test/` si hace falta). Se configuran en `vitest.config.mjs`. Tardan menos de 1 s.
- Hoy cubren (56 pruebas):
  - `redondear2`, el redondeo único;
  - `calcularLinea` y `calcularTotales`: ITBIS 18 % y 16 %, exento, descuentos, cantidades fraccionadas, desglose por tasa
    y que todo cuadre;
  - caja: `esperadoCaja`, `contarEfectivo` y `diferenciaCaja`;
  - Compras: `calcularCompra`, con retenciones de ITBIS e ISR, ISC y propina;
  - NCF y e-NCF: formato, validación, tope de la serie y `estadoSecuencia`;
  - signos de la contabilidad y la tesorería.
- **Regla:** todo cálculo de dinero nuevo va en `packages/shared` como función pura, con su prueba. La pantalla y la API
  usan esa misma función: nunca un cálculo copiado en cada lado.
- **Lo que ya encontró:** `calcularCompra` tenía su propio redondeo, y 1.005 daba 1.00 en vez de 1.01. Ahora usa
  `redondear2`. El cierre de caja contaba el efectivo distinto en la pantalla y en la API; ahora los dos usan `contarEfectivo`.

## 2. Flujos críticos de punta a punta (Playwright) · `npm run e2e`
- **Preparar** (local y CI):
  1. `npm run build`;
  2. `npm run e2e:base`, que **borra y recrea** la base `e2e` con todas las migraciones `sql/pg` y la semilla ficticia
     `e2e/semilla.sql`. Los valores salen de `e2e/entorno.sh` y se pueden cambiar con variables `PG*`.
- **Correr:** `e2e/playwright.config.ts` levanta:
  - la API compilada en el puerto 4000, contra PostgreSQL;
  - la web compilada (`vite preview`) en el 5173, con su proxy `/api`;
  - el simulador de la DGII (`tools/simulador-dgii.mjs`) en el 4500.

  Va de un flujo a la vez, porque comparten el turno de caja.
- **Los 5 flujos** (`e2e/flujos/`):

  | # | Flujo | Qué comprueba |
  |---|---|---|
  | 1 | Login | Con la contraseña mala no entra y avisa. Con la buena entra y la sesión sigue al recargar. Sin sesión, la API responde 401 |
  | 2 | Cita → cobro → factura | Cobrar en la Agenda da **una** factura pagada (B02) y **un** cobro que entra a la caja. Cobrar dos veces no duplica. La factura se ve en `/ventas` |
  | 3 | POS | Total con ITBIS y descuento igual a `calcularTotales`. Lo guardado es igual a lo calculado. Pago en dos métodos. Si los pagos no suman el total, se rechaza. La misma venta reintentada no se duplica. Efectivo y tarjeta van a la caja |
  | 4 | e-CF | Con un certificado `.p12` ficticio (`e2e/certificado.sh`), la verificación sale sin fallos y se activa. El E32 sale firmado con su XML y el simulador lo **acepta**. Al final vuelve al NCF de papel |
  | 5 | Cierre de caja | Esperado = fondo + efectivo. Con una diferencia mayor que la tolerada y sin notas, no cierra. Con el conteo exacto, cierra con diferencia 0 |

- En el CI, si algo falla, las capturas se suben como artefacto `e2e-fallos` y duran 7 días.
- Las pruebas usan la API para preparar y comprobar, y la pantalla para el login y para ver la factura en Ventas. Así son
  rápidas (unos 15 s) y no se rompen con cada cambio de diseño.

## 3. Siguientes rondas
- **test-2:** los flujos 2, 3 y 5 hechos **por la pantalla**: tocar el ítem en el POS, cobrar, contar billetes. Usar el
  agente `auditor-pruebas` para proponerlos.
- **test-3:**
  - anular venta y nota de crédito: todo se revierte y el NCF no se repite (invariantes de `docs/plan-auditoria-flujos.md`);
  - permisos por rol, con un usuario de recepción ficticio que recibe 403.
- **test-4:** asientos contables. Hoy la semilla no tiene el diario ni las cuentas, y la venta sale «sin asiento». Hay que
  sembrar un catálogo mínimo y comprobar que debe = haber.
- Cada módulo de dinero que se toque suma sus pruebas en la misma ronda.
