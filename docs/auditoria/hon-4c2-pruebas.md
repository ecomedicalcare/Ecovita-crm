# hon-4c2 · Pruebas de Nómina (escritor-pruebas-modulo, 18-dic-2026)

Cierre del módulo Nómina (`docs/modulos/nomina.md`). Antes había 101 archivos de pruebas y 33 eran de Nómina, Ponche y
Honorarios, con buena cobertura por ronda. Los huecos estaban en tres lugares: el permiso **por ruta** (ninguna prueba
miraba las rutas), los **bordes de dinero** (casi todo eran casos sueltos) y un **e2e de Honorarios** (no había).
Todo usa datos ficticios. No se cambió código de la aplicación.

## Qué se agregó

| Archivo | Qué protege | Casos | Estado |
|---|---|---|---|
| `apps/api/test/nomina-rutas-permisos.test.ts` | Permiso por ruta. `/api/nomina`, `/api/ponche`, `/api/honorarios`, `/api/mis-honorarios` y `/api/kiosco-ponche` exportan solo GET y POST, y los dos van enteros dentro de `conAuth('<su permiso>')`, así que ninguna acción queda fuera. `conAuth` (el real) responde 403 `sin_permiso` sin correr la acción. El permiso de una parte no abre otra: Nómina no abre Honorarios ni el portal, y el portal no abre Honorarios ni Nómina. Sin sesión o con la cuenta inactiva responde 401. | 14 | verde |
| `apps/api/test/honorarios-permisos-acciones.test.ts` | Permiso por acción en Honorarios: quitar un ajuste, objetar, resolver una objeción, cambiar la configuración, enviar la constancia y anular una calculada. Quien solo ve, o quien tiene toda la Nómina sin gestionar honorarios, recibe 403 y no se escribe nada ni va nada a la bitácora. Anular una aprobada pide «Aprobar nómina» aunque se gestionen los honorarios. | 13 | verde |
| `apps/api/test/honorarios-portal-aislado.test.ts` | «Mis honorarios» solo ve lo del médico vinculado. Cada consulta filtra con `medico_id = :m` usando el médico 9001. El detalle se busca por id y por médico. La constancia y el estimado usan solo el médico vinculado. La ruta solo le pasa `{ uid }` al servicio, nunca un médico que venga en la petición. | 4 | verde |
| `packages/shared/test/nomina-invariantes.test.ts` | Revisa el mes de la quincena (D2) con 12 salarios, del mínimo a más del tope: AFP y SFS del mes = tasa × min(salario, tope); ISR del mes = escala anual ÷ 12 (±2 centavos); neto = bruto − descuentos; todo a centavos; costo del empleador con sus topes; salario 0; una cuota más grande que el neto. También `finQuincena` en febrero (2028, 2100 y 2000 bisiestos o no), los días laborables ≈ 23.83, los bordes de `salarioQuincena` y que la escala del ISR no baje ni salte. | 51 | verde |
| `packages/shared/test/honorarios-invariantes.test.ts` | Liquidación de honorarios (L4, L7, L8, L10) con 12 brutos y tasas de 10 y 15 %: neto + retención = bruto; la retención del **pago** (`retencionNueva`) es igual a la de la **liquidación** (`totalesLiqHonorario`); a la sociedad no se le retiene; con bruto ≤ 0 no hay retención; el mínimo completa solo lo del mes y desde 0 si la producción es negativa; con bruto 0 no se aprueba; separación de funciones; `mesAnterior` y `finDeMes`. | 62 | verde |
| `packages/shared/test/nomina-bordes-salida.test.ts` | Preaviso en cada borde (0, 2, 3, 5, 6, 11, 12 meses) y cesantía el día antes y el día del tramo (3 y 6 meses, 1 año, 5 años justos = 21/año, más de 5 = 23/año). Ingreso un 29 de febrero. Bonificación con 6 utilidades: lo repartido no pasa del fondo, cada monto no pasa de su tope ni de su parte, y quedan fuera quien no cobra salario o no trabajó ese año (2024 bisiesto = 366 días, tope proporcional del art. 225). El ISR de la bonificación no baja. Horas extra al 35 % y al 100 %, nocturno solo con el recargo y tope trimestral al 80 % y al 100 %. | 22 | verde |
| `e2e/flujos/15-honorarios.spec.ts` | Recorrido de punta a punta con la API: regla del médico (40 %) → cita del médico 9001 cobrada → producción → estimado de «Mis honorarios» (RD$ 1,200) → liquidación del mes en borrador, con neto = bruto − retención → aprobar da 409 (mes abierto / otra persona) → el borrador no sale en el portal → limpieza (anula la liquidación y quita la regla). También lo que la API rechaza: un mes futuro o mal escrito, un id que no existe, objetar una liquidación ajena o una acción desconocida. Y en pantalla: Nómina › Honorarios recorre las 5 vistas, y «Mis honorarios» muestra el estimado del médico vinculado. | 3 | verde (dos corridas seguidas) |
| `e2e/semilla.sql` | Médico FICTICIO 9001 «Marta Prueba Ficticia» vinculado al usuario `e2e` (no estaba en la base e2e). Se aplicó también a la base e2e actual con `ON CONFLICT DO NOTHING`, sin recrearla. | — | — |

Corridas: `npx vitest run` da **101 → 107 archivos, 864 pruebas, todas en verde**. `playwright 14-nomina + 15-honorarios`
da 5/5. `limite-lineas`, `lint`, `typecheck`, `revisar-rutas` y `escanear-secretos` salen en verde. No corrí
`npm run verificar` entero porque pide parar la API y la web, y otros agentes las están usando.

## Fallas encontradas

**Ninguna en la aplicación.** No hizo falta marcar ninguna prueba con `it.fails` ni con `skip` (PRU-hon4c2-…).

Observaciones, que no son fallas:
- **PRU-hon4c2-OBS-1.** La escala del ISR de 2026 salta unos RD$ 1.20 al año al entrar al tramo del 25 %. Pasa porque la
  DGII publica el fijo redondeado: 79,776 en vez de 79,774.80. Es el valor oficial, así que la prueba acepta un salto
  menor de RD$ 2. `packages/shared/test/nomina-invariantes.test.ts`, «la escala del ISR no salta».
- **PRU-hon4c2-OBS-2.** La base e2e solo tiene un usuario (`e2e`, superadmin). Por eso el e2e no puede aprobar ni pagar
  una liquidación con «otra persona» (L5) ni probar un 403 de verdad contra el servidor. Eso queda cubierto con vitest
  (`honorarios-liquidacion.test.ts`, `nomina-rutas-permisos.test.ts` y `honorarios-permisos-acciones.test.ts`). Para
  cubrirlo de punta a punta habría que agregar a la semilla un usuario `e2e2` con permisos limitados (propuesta, sin hacer).
- **PRU-hon4c2-OBS-3.** Vitest no tiene el alias `@/` de la API. Por eso las rutas de Next no se pueden cargar enteras en
  una prueba, y el permiso por ruta se comprueba en dos partes: leyendo la ruta y probando el `conAuth` real.

## Cobertura del módulo (flujos de la ficha con prueba)

| Flujo de la ficha | Antes | Después |
|---|---|---|
| Quincena: calcular, aprobar, pagar, reabrir (nom-3) | unit + API + e2e de lectura | + invariantes del mes (TSS, ISR, neto, costo) |
| Novedades, préstamos, ausencias y vacaciones (nom-2, nom-8v) | unit + API | igual |
| Regalía y bonificación (nom-7) | unit | + bordes de la bonificación y del ISR |
| Salidas y liquidación (nom-8) | unit + API | + bordes de preaviso y cesantía |
| Declaraciones, IR-17 y reportes (nom-7d, nom-9, hon-4a1) | unit + API | igual |
| Ponche: horarios, marcar, kiosco, relojes y cierre (pon-1 a pon-4b) | unit + API | + horas extra, nocturno y tope trimestral |
| Honorarios: acuerdos y reglas (hon-1a) | unit + API | + e2e |
| Producción (hon-2b) | unit + API | + e2e |
| Liquidación: calcular, ajustar, objetar, aprobar, anular (hon-3a) | unit + API | + permisos que faltaban, invariantes y e2e |
| Comprobante, pago y envío (hon-3b) | unit + API | + la retención del pago = la de la liquidación |
| Constancia anual (hon-4a2) | unit + API | + permiso de envío |
| «Mis honorarios» (hon-4b) | unit + API | + aislamiento por médico y e2e (pantalla y API) |
| Permiso por ruta en las 5 rutas de Nómina | **sin prueba** | prueba de cada ruta |
| e2e de Honorarios | **sin prueba** | `15-honorarios.spec.ts` |

Antes: 12 de 14 flujos con prueba. Ahora: 14 de 14. Lo único que falta de punta a punta es aprobar y pagar con una segunda
persona (OBS-2).
