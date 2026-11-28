# Plan de pruebas

Define qué significa que algo **funciona**. Hoy el proyecto se protege con **puertas automáticas** y **pruebas manuales o
con scripts de Playwright**; **no hay todavía un ejecutor de pruebas unitarias ni de extremo a extremo en el CI** (no
existe `npm test`). Esa brecha está anotada al final como trabajo pendiente.

## 1. Puertas automáticas (corren solas en cada PR)
`npm run verificar` = lo mismo que el check **«revisar»** de GitHub (`.github/workflows/calidad.yml`).

| Puerta | Comando | Qué garantiza |
|---|---|---|
| Límite de líneas | `npm run limite-lineas` | Ningún TS/TSX/CSS pasa de 300 líneas |
| Rutas protegidas | `npm run revisar-rutas` | Toda ruta de `app/api` tiene `conAuth` (o está en la lista de públicas) |
| Tipos | `npm run typecheck` | `packages/shared`, API y web compilan sin errores |
| Secretos | `npm run escanear-secretos` | Ni claves, ni `.env`, ni datos de pacientes en el repo |
| Compilación | `npm run build` | Producción compila |
| Peso | `npm run presupuesto-peso` | Ningún módulo se come el presupuesto de carga |
| Kit | `npm run auditar-kit` | Escribe `docs/auditoria-kit.md`; ningún módulo se cierra con ✗ |
| Dependencias | `npm audit --omit=dev --audit-level=high` | Informativo |

## 2. Pruebas por módulo (antes de cerrarlo)
Se marcan en la ficha `docs/modulos/<clave>.md` y en el checklist de [`flujo-migracion.md`](flujo-migracion.md) §8.

- [ ] **Paridad**: cada acción, botón, validación, cálculo, impreso, exportación y correo del PHP funciona igual.
- [ ] **Permisos**: con un usuario sin el permiso la ruta da 403 **y** la pantalla no muestra el botón.
- [ ] **Estados**: skeleton de carga con la forma del contenido, vacío, error con reintento, sin conexión.
- [ ] **Responsive**: `tools/qa-responsive.cjs` en 240, 375, 768 y 1440 px, claro y oscuro, menú abierto y cerrado, sin
  texto cortado ni ancho de más (§1g).
- [ ] **Impresos**: tamaño de papel configurado; saltos de página (`tools/qa-saltos.cjs`); iguales al mPDF del CRM.
- [ ] **Seguridad**: lista de [`seguridad.md`](seguridad.md) «de cada módulo nuevo»; `node tools/probar-inyeccion.mjs`.
- [ ] **Datos**: migración `sql/pg/NNN-*.sql` aplicada; `deleted_at` respetado en las listas.
- [ ] **Impeccable**: `critique` + `audit` + `polish` hechos y anotados en la ficha.

## 3. Pruebas de rol (recorridos mínimos)
Con usuarios **ficticios**, cada rol recorre el menú y lo suyo; nada de más, nada de menos.

| Rol | Debe poder | No debe poder |
|---|---|---|
| Recepción | Agenda, Pacientes, sala de espera | Finanzas, Configuración, exportar historias |
| Médico | Historia, consultas, documentos médicos | Caja, contabilidad |
| Caja / facturación | Ventas, cobros, cierre de caja | Historia clínica |
| Contabilidad | Asientos, reportes | Agenda clínica |
| Administrador | Usuarios y configuración de su alcance | Funciones solo de superadmin |
| Superadmin | Todo | — |
| Sin sesión | Solo enlaces públicos con token (QR, reserva, TV) | Cualquier otra ruta |

Las matrices completas las genera el agente `auditor-roles`.

## 4. Flujos críticos de punta a punta (Playwright)
Cada uno se recorre desde la interfaz y se verifica **recargando** y mirando la base:

1. Login con 2FA → cierre de sesión → ruta protegida sin sesión redirige.
2. Registrar paciente → duplicado detectado → ficha → carnet con QR.
3. Agenda: nueva cita → sala de espera → atención → cierre.
4. Consulta → receta/orden → PDF → verificar QR público.
5. Venta con e-CF → cobro → asiento contable → anular y que **todo** se revierta (una venta = una factura, un cobro = una
   entrada de dinero, NCF sin repetir): [`plan-auditoria-flujos.md`](plan-auditoria-flujos.md).
6. PACS: nuevo estudio → subir imágenes → informe firmado → verificación pública.
7. Exportación CSV/Excel/ZIP → queda en la bitácora.

## 5. Auditorías con agentes (`.claude/agents/auditor-*`)
Etapas y orden en [`plan-auditoria-agentes.md`](plan-auditoria-agentes.md). Los informes quedan en `docs/auditoria/`.
Úsalos al cerrar un módulo y antes de publicar; **solo leen**, los arreglos se aprueban con Carlos.
`auditor-humo` hace la prueba de humo de todas las rutas después de cada fusión a `main`.

## 6. Después de desplegar
Lista de [`pendientes-produccion.md`](pendientes-produccion.md) y prueba en `medicrm.ecomedicc.do`: URL directa, refrescar,
sin sesión, entradas inválidas, red lenta, base vacía y credenciales erróneas, en celular y escritorio.

## 7. Brecha conocida (trabajo pendiente)
- No hay pruebas unitarias de los servicios críticos (cálculos de facturación, ITBIS, nómina, NCF, permisos).
- Los recorridos de §4 son scripts sueltos del agente `auditor-pruebas`, no una suite en el CI.
- Propuesta: añadir **Vitest** para `packages/shared` y los cálculos de los servicios, y **Playwright** con `--trace off` para
  los flujos de §4, corriendo contra una base de datos ficticia en el CI. **Aprobado** (ADR-017 en
  [`decisiones.md`](decisiones.md)); falta implementarlo en las rondas `pruebas-1` y `pruebas-2`.
