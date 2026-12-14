---
description: Aplica UNA corrección aprobada de la auditoría (por ID), en una rama nueva, y vuelve a correr su auditor
argument-hint: "<ID>   ej.: TOK-003"
---
Corrige el hallazgo **$ARGUMENTS** de la auditoría «CRM moderno». Responde en español.

1. Busca el ID en `docs/auditoria/informes/latest.json` y en el informe más reciente. Si no existe, dilo y para.
2. **Aprobación:** si el hallazgo toca algo ya migrado, Carlos lo tiene que haber aprobado (regla Impecable,
   `docs/revision-impecable.md`). Si en esta conversación no lo aprobó, muéstrale qué se ve hoy, qué cambiaría y por qué,
   y **espera**.
3. **Rama nueva** desde `main` actualizado: `correccion/<id-en-minusculas>`. Nunca en `main`.
4. Si es de funcionalidad (BTN, CON, código, flujos, finanzas), encárgaselo a `reparador-funciones` (prueba que
   falla → arreglo → verificar) y revisa su entrega. Si no, aplica **solo** ese hallazgo, con piezas y tokens del kit, en archivos de 300 líneas o menos. Sin cambios de más.
5. Corre `npm run verificar` y, si toca la pantalla, las capturas de la ruta en los anchos y temas del hallazgo.
6. Vuelve a correr el auditor del área (`/auditar-area <agente> <ruta>`) y confirma que el ID ya no sale.
7. Haz commit «Corrige <ID>: …» y abre un PR hacia `main` con el antes y el después, con fusión automática (traspaso §4.3).
8. Actualiza el estado del ID en el informe (resuelto, con el número de PR).
