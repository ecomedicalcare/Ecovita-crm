# Finanzas (`finanzas`)

Bloque nuevo (no se migra tal cual): se construye por rondas según `docs/plan-finanzas.md`. Cada ronda deja su
módulo y la sección de Configuraciones › Finanzas que ese módulo usa.

## Origen en el CRM PHP
- **Secciones en MAPA-CRM.md:** `facturacion`, `finanzas`, `contabilidad`, `gasto_express`, `reportes`.
- **Tablas ya en PostgreSQL:** `finanzas.items`, `finanzas.ncf_tipos`, `finanzas.ncf_secuencias`, `finanzas.facturas`
  (+ ítems y pagos), `finanzas.caja_sesiones`, `finanzas.contactos`, `contabilidad.*`.

## Avance por ronda
### fin-0 · Plan — hecho
- [x] `docs/plan-finanzas.md`: lo que hay hoy, menú del bloque, qué sección de Configuraciones nace en cada ronda,
      rondas fin-1 → fin-12, permisos y decisiones para Carlos.

### fin-1 · Perfil tributario e Impuestos — hecha
- [x] Configuraciones › Finanzas sale de «en espera» con dos secciones nuevas (y Contabilidad pendiente para fin-8).
- [x] **Perfil tributario** (`fis_*` en `sistema.configuracion`): tipo de contribuyente (jurídica, física, RST por
      ingresos o compras), mes de cierre, actividad económica, empleados, agente de retención, anticipos ISR, pagos al
      exterior y régimen de ITBIS (normal, exento, mixto). RNC y razón social se leen de Mi empresa.
- [x] **Obligaciones que se derivan**, en vivo: 606, 607, 608, 609, IT-1, IR-17, IR-3, TSS, anticipo, IR-13, IR-2,
      IR-1 y RST, con su vencimiento y el porqué (las usará el calendario fiscal de fin-10).
- [x] **Impuestos** (`finanzas.impuestos`, migración 040): ITBIS 18 / 16 / exento, propina legal, ISC y retenciones de
      ITBIS (30 %, 100 %) e ISR (2 %, 10 %, 27 %) sembrados; crear y editar (código único, tasa 0–100 %), activar /
      desactivar, predeterminado de ventas y de compras (uno de cada uno; «Exento» en ventas porque los servicios de
      salud no pagan ITBIS), eliminar con borrado lógico; cada cambio en la bitácora con antes y después.
- [x] Permiso: el de Configuraciones › Contabilidad (`puede_cfg_contabilidad`) hasta que haya permisos fiscales propios.

## Corregido / mejorado
- Arreglo transversal hallado en esta ronda: con «Encabezado fijo» (Personalizar › Página de listado) el título de las
  listas quedaba fijo dentro de su contenedor y tapaba la primera fila; ahora se fija a la página (pantallas anchas).
