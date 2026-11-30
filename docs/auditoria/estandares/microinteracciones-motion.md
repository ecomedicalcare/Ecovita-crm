# Estándar · Microinteracciones y movimiento (MOT)

Lo usa el auditor de esta área. Los hallazgos siguen `_formato.md`; cada regla se cita como `microinteracciones-motion.md §N`.

1. Duraciones: 120–200 ms para respuestas de controles y 200–350 ms para entradas de paneles y modales. Nada pasa de 500 ms salvo el telón de marca.
2. Easing del kit (`--ck-ease`, `--ck-spring`). Se animan `transform` y `opacity`, no `width`, `top` ni `box-shadow` en bucle.
3. `prefers-reduced-motion` y `data-motion` apagan lo decorativo (goo, revelado circular, parallax) y dejan solo los cambios de estado.
4. Cada acción tiene respuesta visible en menos de 100 ms (presionado, cargando u optimista).
5. Nada depende del hover en una pantalla táctil.
