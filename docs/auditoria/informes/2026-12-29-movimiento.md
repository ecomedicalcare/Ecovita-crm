# Movimiento y estilo · 1.ª ronda (29-dic-2026)

Rondas mov-0, mov-1, mov-5 y la primera tanda S de mov-4 de `docs/plan-auditoria-estilo-movimiento.md`. Datos
ficticios, 1366 px, tema claro, CPU normal y sin GPU (los milisegundos salen inflados; valen las comparaciones).

- Inventario del código: `docs/auditoria/movimiento-inventario.md` (`node tools/auditoria/movimiento-inventario.mjs --md`).
- Medición en el navegador: `docs/auditoria/movimiento-navegador.md` (`MD=1 node tools/auditoria/movimiento-navegador.cjs`), 45 rutas.
- Catálogo oficial: `apps/web/src/kit/movimiento.ts`, con su muestra viva en /kit › Movimiento.
- Candado: `npm run movimiento-tope` en `verificar` y en el CI: los contadores del inventario solo pueden bajar.

## Lo que se arregló en esta ronda (kit)

| Qué | Antes | Ahora |
|---|---|---|
| Filas de lista (`.ck-fila`): cada una subía 0,3 s con 22 ms de escalón, además de la entrada de la pantalla (MOV-4) | Contactos 41 animaciones al entrar, ARS 30, Inventario 33 | 13, 13 y 16 |
| Modal: entraba en 350 ms y se desmontaba a los 260 ms (la salida se cortaba) | 350 ms, fondo 300 ms | 250 ms (`--ck-dur-panel`), fondo 250 ms; hoja del celular 280 ms |
| Panel lateral (`.ck-drawer`) | 380 ms, fondo 300 ms | 250 ms |
| Hoja de shadcn (`sheet`) | entra 500 ms, sale 300 ms | entra 250 ms, sale 200 ms |
| `transition-all` en chips, segmentos, filtros, acordeón, interruptor, pestañas, barra de progreso y pasos | 49 | 40 (solo las propiedades que cambian) |
| Duraciones escritas a mano | 297 | 294 |

## Hallazgos para las próximas tandas

| ID | Regla | Dónde | Qué pasa | Tanda |
|---|---|---|---|---|
| MOV-H1 | MOV-7, MOV-8 | `marco/eco/EsferaLienzo.tsx` | El orbe de Eco pide un cuadro en cada refresco aunque esté quieto o con Movimiento apagado: ~50 cuadros por segundo en reposo en todas las rutas, ~110 con Movimiento apagado. Pinta una sola vez, pero el bucle no se detiene. | S (Eco lo lleva su hilo) |
| MOV-H2 | MOV-7 | botón de Eco (`animate-eco-f`) | `eco-flota` corre sin fin en las 45 rutas: es lo único que se mueve en reposo en 40 de ellas. | Decide Carlos (identidad) |
| MOV-H3 | MOV-10 | /agenda | Salto de diseño 0,179 al cargar (el resto de las rutas, menos de 0,02). | M |
| MOV-H4 | MOV-11 | 23 módulos | 106 de los 169 `@keyframes` están en hojas de módulo (Agenda 29, Médico-legales 26, Pacientes 17). | L |
| MOV-H5 | MOV-1 | todo el CRM | 294 duraciones escritas a mano, 48 valores distintos; solo 31 usos de los tokens. | M, módulo por módulo |
| MOV-H6 | MOV-3 | 40 lugares | `transition-all` que quedan, casi todos en módulos (Pacientes 15, Configuración 6). | S al pasar por cada módulo |
| MOV-H7 | MOV-3 | kit | 8 transiciones de ancho o alto: barras `ck-meter` / `ck-bar` (1 s y 0,9 s), indicador de `Alternar` y de la pastilla goo, submenú del menú lateral (`max-height`). | M |
| MOV-H8 | MOV-1 | avisos (Sonner) | El aviso usa la animación propia de Sonner (≈ 400 ms) en vez del token de panel. | S |
| MOV-H9 | MOV-4 | Médicos | 56 animaciones al entrar (44 `pulse` del esqueleto). | M |

Lo bueno: con Movimiento apagado, ninguna ruta sigue con animaciones de CSS ni de Web Animations (la regla global de
`41-shell-v2.css` llega a todo); la entrada de la pantalla termina en ~1,7 s en todas (el aviso `crmShPulse` de los
atajos es lo que termina a los ~9 s, a propósito); ningún salto salvo la Agenda.

## Cierre (mov-6, 29-dic, rondas en #643–#648)

Medido con `tools/auditoria/movimiento-inventario.mjs` y `movimiento-navegador.cjs` (45 rutas a 1366 px, datos
ficticios), antes de la 1.ª ronda y después de la 6.ª:

| Medida | Antes | Después |
|---|---|---|
| `@keyframes` en total / de módulo | 169 / 106 | 143 / 87 |
| Animaciones infinitas escritas | 25 | 23 (las que quedan: carga, «en vivo», alertas, kiosco, TV) |
| Duraciones escritas a mano (CSS) | 297 | 133, más 98 de pantallas a `dur-*` |
| `transition-all` | 49 | 3 (submenú del marco y pie de Agenda, a propósito) |
| Animaciones de JS sin «sin movimiento» | 3 | 0 |
| Animaciones al entrar a una pantalla (promedio) | 16,9 | 14,3 (Médicos sigue con 56) |
| Rutas con algo infinito en reposo | 45 de 45 | 4 (indicadores en vivo de Inicio, Agenda, Tareas e Historia) |
| Cuadros por segundo en reposo (promedio) | 49 | 21 |
| Cuadros por segundo con «sin movimiento» | 111 | 3 |
| CLS peor / rutas sobre 0,05 | 0,179 (Agenda) / 1 | 0,019 / 0 |

La «última animación» sube de 6,7 s a 9,1 s de media porque el botón de Eco ahora flota una sola vez (7 s) y termina;
antes no terminaba nunca y no contaba. Queda para otra ronda: las 87 `@keyframes` únicas de módulo (MOV-H4), las 56
entradas de Médicos (MOV-H9) y mov-2 (los auditores de movimiento con estas cifras como base).
## mov-2 (29-dic, tarde): auditores de movimiento (MOT) y carga visual (VIS)

Medido con datos ficticios en 1366 y 390 px (táctil, CPU 4×), claro y oscuro; además `movimiento-navegador-390.json`.
Hechos en el PR de esta ronda (S): VIS-1 sin `ckRise` doble en el pulso de dinero; VIS-2/3 punto «en vivo» quieto
(`ck-live`, `IndicadorVivo`) y sin `pac-entra` en Historia; VIS-3 pista de desplazamiento 1 vuelta; VIS-4 la campana no se
mece con lo que llega al cargar; VIS-5/MOT-11 barras de Pacientes sin crecer; VIS-7 relojes de «Por firmar» quietos;
VIS-8 ondas de Agenda, verificado y línea de Tareas 3 vueltas; MOT-4 estrella de favoritos visible en táctil; MOT-5
modal sale en 150 ms sin rebote; MOT-6 desmonte de capas a 280 ms y 0 sin movimiento; MOT-8 menú ⋯ y popover con la
curva del kit; MOT-10 ícono de botón y Alternar a 250 ms. Infinitas 23→20, `@keyframes` 143→141.

Para la ronda siguiente (M): MOT-1 Alternar de Pacientes 111 ms (1,2 s a 4×) por dibujar la lista antes que el
indicador; MOT-2 abrir modal a 390 px 4× 0,8–1 s; MOT-3 PestanasGoo 209–653 ms; MOT-7 tiempos y curvas de `kit/goo`
(se conserva el efecto líquido); MOT-9 punto de luz ~1,3 s por navegación; VIS-6 `ckTabIco` al montar; VIS-9 aviso de
privacidad como tercera ola; MOT-12 avisos que salen igual que entran.
