---
description: Auditoría completa «CRM moderno» de Ecognia (capturas una vez, auditores por fase en paralelo y el orquestador con puntaje)
argument-hint: "[ruta…]  (por defecto: contactos)"
---
Corre el sistema de auditores «CRM moderno y limpio» (`docs/plan-auditores-crm-moderno.md`) sobre: **$ARGUMENTS**. Si no
hay argumentos, usa `contactos`. Responde en español. **No corrijas nada**: solo se reporta.

1. **Entorno:** si `curl -sf localhost:5173/login` falla, corre `npm run build` (si no hay `apps/web/dist`) y
   `npm run auditoria:levantar` **en segundo plano**, como dice `docs/auditoria/README.md` («Dentro de un chat»). Todo con datos ficticios.
2. **Capturas, una sola vez:**
   `SALIDA=<scratchpad>/capturas AXE=1 node tools/auditoria/capturas.cjs <rutas>`.
3. **Auditores**, por fase y en paralelo dentro de cada fase. A cada uno pásale el alcance, la carpeta de capturas y que
   escriba su salida, con el bloque JSON, en `<scratchpad>/salidas/<agente>.md`:
   - **Fase 1:** `auditor-tokens-paleta`, `auditor-tipografia-jerarquia`, `auditor-modo-oscuro`
   - **Fase 2:** `auditor-estados`
   - **Fase 3:** `auditor-rendimiento`
   - **Fase 4:** `auditor-layout-espaciado`, `auditor-responsive`, `auditor-componentes`, `auditor-tablas-listados`
   - **Fase 5:** `auditor-textos`, `auditor-graficas`, `auditor-formularios-validacion`, `auditor-patrones-crm`, `auditor-navegacion-ia`
   - **Fase 6:** `auditor-accesibilidad`, `auditor-privacidad-ui`, `auditor-microinteracciones-motion`
   - **Fase 7 (CRM moderno y homogéneo, 3-dic):** `auditor-marco`, `auditor-homogeneidad`, `auditor-carga-visual`,
     `auditor-precarga`, `auditor-referentes`
   - **Fase 8 (funcionalidad, 14-dic):** `probador-botones` (clic en todo) y `auditor-contratos` (web ↔ API ↔ shared)
   - **Extra:** `auditor-seguridad-paciente` (solo si el alcance es clínico), `auditor-consistencia-twenty`
   - **Al final:** `auditor-estandar-modulo`, con las salidas de todos los anteriores como evidencia: da la nota por
     módulo y la lista de módulos fuera del estándar.

   Dile a cada auditor que revise también la marca con `docs/marca-ecognia.md` §10.

   Los auditores son de solo lectura y no escriben en el repo: pídeles que te **devuelvan** el texto y guárdalo tú en
   `<scratchpad>/salidas/`.
4. **Orquestador:** llama a `auditor-orquestador` con la carpeta de salidas, la de capturas y el alcance. Escribe
   `docs/auditoria/informes/AAAA-MM-DD.md` y `latest.json`.
5. **A Carlos:** un resumen de 5 líneas con el puntaje general, los 3 hallazgos más graves, las tandas propuestas y qué
   decisión hace falta. Haz commit del informe en la rama de la ronda (nunca en `main`). Las capturas no se suben.
