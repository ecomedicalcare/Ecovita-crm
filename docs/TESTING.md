# Pruebas · Cómo sabemos que funciona

> Que compile y que la página cargue no significa que funcione. Una tarea está hecha cuando cumple este documento.
> Plan de pruebas: `docs/plan-pruebas.md`; agentes de funcionalidad: `docs/plan-auditores-crm-moderno.md` (Fase 8).

## Lo que no puede fallar nunca
1. **Cita → cobro → factura con NCF/e-CF** sin duplicar venta, factura ni asiento (`2-cita-cobro-factura`, `4-ecf`).
2. **El paciente correcto en lo firmado y lo enviado**: informe PACS firmado inmutable y envío completo (`24-pacs-firma`,
   `25-pacs-envio-imagenes`).
3. **Nadie ve lo de otro**: login, permisos e IDOR (`1-login`, `10-idor`, `9-acceso-externo`).
4. Cierre de caja que cuadra (`5-cierre-caja`) y reserva en línea (`12-reservar`, `13-reservar-pasos`).

## Qué se prueba y con qué
| Tipo | Qué | Herramienta | Cuántas hoy |
|---|---|---|---|
| Unitarias | Cálculos de `shared` (dinero, ITBIS, NCF, nómina, PACS) | Vitest | 131 archivos `*.test.ts` |
| Integración | Servicios y permisos de la API con PostgreSQL | Vitest (`apps/api/test`) | incluidas arriba |
| De punta a punta | Recorridos críticos con datos ficticios | Playwright | 25 flujos en `e2e/flujos/` |
| Visual | Responsive 240–1440, claro y oscuro | `tools/qa-responsive.cjs` | por ronda |

## Órdenes
- Todo junto (lo que corre el CI «revisar»): `npm run verificar`
- Pruebas: `npm run probar` · E2E: `npm run e2e` (base ficticia: `npm run e2e:base`)
- Linter: `npm run lint` y `npm run lint-css` · Tipos: `npm run typecheck` · Compilar: `npm run build`
- Guardas: `limite-lineas`, `revisar-rutas`, `css-tope`, `sin-anterior`, `presupuesto-peso`, escaneo de secretos.

## Prueba a mano de cada recorrido crítico
- Recorrido: cita → cobro → factura. Pasos: crear cita, marcar atendido, cobrar en POS, emitir e-CF. Tiene que pasar:
  una venta, una factura con NCF nuevo, una entrada de caja y un asiento cuadrado.
- Recorrido: informe PACS. Pasos: subir imágenes, collage, informar, firmar, enviar. Tiene que pasar: el PDF y las
  imágenes del paciente correcto, la versión firmada no cambia, la bitácora lo registra.

## Una tarea está hecha cuando
- [ ] `npm run verificar` pasa sin errores (y el CI «revisar» en verde).
- [ ] Lo nuevo tiene su prueba (cálculo → Vitest; flujo → Playwright).
- [ ] Los recorridos críticos siguen en verde.
- [ ] `probador-botones` sin fallas en las pantallas tocadas; `guardian-espaciado` en rondas de interfaz.
- [ ] La IA enseñó qué cambió y Carlos aprobó lo visual.

## Qué falta por reforzar
1. **Faltan e2e en módulos grandes:** el CI corre los 25 flujos de Playwright en cada PR, pero Configuración,
   Médico-legales (fuera del diseño), Evaluaciones, Inventario y Tesorería no tienen recorrido propio. Antes de cada
   ronda twm-* conviene sumarle el suyo (`escritor-pruebas-modulo`), para que la migración a Tailwind no rompa nada.
2. **`docs/plan-pruebas.md` está viejo** (no lista los 25 flujos que hay).
3. **Cobertura**: no se mide; agregar `vitest --coverage` como informe.
4. Sin pruebas de carga ni de servicios externos caídos (SMTP, DGII).
