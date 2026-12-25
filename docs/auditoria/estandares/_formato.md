# Formato único de hallazgos (sistema de auditores «CRM moderno», `docs/plan-auditores-crm-moderno.md`)

Todos los auditores entregan sus hallazgos así. El orquestador (`auditor-orquestador`) los junta, quita los duplicados y
los puntúa.

## Reglas
- **Solo se reporta.** Corregir es otro paso: `/corregir <ID>`. En lo ya migrado, solo lo que Carlos apruebe (regla
  Impecable, `docs/revision-impecable.md`).
- **Evidencia siempre:** `archivo:línea`, la ruta, el ancho y el tema, y la captura (en el scratchpad; no se sube).
  Sin evidencia no hay hallazgo.
- **Datos ficticios.** Nunca se copian datos de pacientes en un hallazgo, una captura o un informe.
- **Manda la marca:** cada auditor revisa también la identidad Ecognia con la lista de `docs/marca-ecognia.md` §10
  (paleta, capas de marca, logo, sin ECG ni «ECOMEDICC», una sola letra, voz y movimiento). Lo de la columna «Antes» del
  §9 es Importante.
- **Manda el kit:** la corrección sugerida usa piezas y tokens del kit (`apps/web/src/kit/`, `--ck-*`, `PestanasGoo`,
  `.ck-lista`). Nunca propone un estilo suelto.
- En el resumen van **máximo 10 hallazgos** Crítico o Importante por agente. El resto va al anexo.

## Ficha de cada hallazgo
```md
### TOK-001 · Importante · Contactos
- **Dónde:** `apps/web/src/modulos/contactos/Lista.tsx:42` · `/contactos` · 375 px · oscuro · captura `contactos-375-oscuro-normal.png`
- **Qué pasa:** el encabezado usa `color: #1f2937`, fijo.
- **Por qué importa:** en oscuro casi no se lee (contraste 1.8:1) y no sigue la paleta de Personalizar.
- **Estándar:** `docs/auditoria/estandares/tokens-paleta.md` §2 (colores solo con `var(--ck-*)`); WCAG 1.4.3.
- **Corrección sugerida:** `color: var(--ck-tx)`.
- **Esfuerzo:** S
```

## Campos
| Campo | Valores |
|---|---|
| ID | `<ÁREA>-<NNN>`. El número es correlativo por área y no se reusa. Las áreas y su agente están en la tabla de abajo |
| Severidad | **Crítico**: rompe una tarea, pierde datos, expone datos o deja algo inusable. **Importante**: se nota, confunde o rompe el kit. **Mejora**: pulido |
| Esfuerzo | **S**: menos de 1 h, un archivo. **M**: medio día, varios archivos. **L**: más de un día, o cambia una pieza del kit |

## Áreas
| Prefijo | Agente | Prefijo | Agente |
|---|---|---|---|
| TOK | auditor-tokens-paleta | GRA | auditor-graficas |
| TIP | auditor-tipografia-jerarquia | FRM | auditor-formularios-validacion |
| OSC | auditor-modo-oscuro | CRM | auditor-patrones-crm |
| SKE / EST | auditor-estados | NAV | auditor-navegacion-ia |
| REN | auditor-rendimiento | A11 | auditor-accesibilidad |
| LAY | auditor-layout-espaciado | PRI | auditor-privacidad-ui |
| RES | auditor-responsive | MOT | auditor-microinteracciones-motion |
| CMP | auditor-componentes | SPA | auditor-seguridad-paciente |
| TAB | auditor-tablas-listados | TWN | auditor-consistencia-twenty |
| TXT | auditor-textos | ORQ | auditor-orquestador |
| MAR | auditor-marco | HOM | auditor-homogeneidad |
| VIS | auditor-carga-visual | PRE | auditor-precarga |
| REF | auditor-referentes | STD | auditor-estandar-modulo |
| BTN | probador-botones | CON | auditor-contratos |

## Puntaje (lo calcula el orquestador)
Cada área y cada módulo empiezan en 100. Se resta 10 por cada hallazgo Crítico, 3 por cada Importante y 1 por cada Mejora,
con un mínimo de 0.

## Salida de cada agente
1. Un bloque Markdown con el resumen (máximo 10) y el anexo.
2. Un bloque JSON con la lista, que el orquestador lee:
   `{"agente","fecha","alcance","hallazgos":[{"id","severidad","modulo","ruta","archivo","linea","que","porque","estandar","correccion","esfuerzo","captura"}]}`
