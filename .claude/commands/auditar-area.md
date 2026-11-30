---
description: Corre un solo auditor de Ecognia sobre unas rutas
argument-hint: "<agente> [ruta…]   ej.: auditor-tokens-paleta contactos ventas"
---
Corre solo el auditor indicado en **$ARGUMENTS**: la primera palabra es el agente (`auditor-…`) y el resto, las rutas. Si
no hay rutas, usa `contactos`. Responde en español y **no corrijas nada**.

1. Si el entorno no está arriba (`curl -sf localhost:5173/login`), levántalo en segundo plano como dice `docs/auditoria/README.md` («Dentro de un chat»), con datos ficticios.
2. Llama al agente con el alcance. Si necesita capturas, córrelas antes con lo mínimo: `ANCHOS`, `TEMAS` y `ESTADOS` de
   `tools/auditoria/capturas.cjs`, y pásale la carpeta.
3. Muestra su resumen: hasta 10 hallazgos graves, con su ID, severidad y esfuerzo. Guarda la salida completa en el
   scratchpad. Si Carlos quiere que quede en el repo, va a `docs/auditoria/informes/`.
