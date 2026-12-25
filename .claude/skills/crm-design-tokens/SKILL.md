---
name: crm-design-tokens
description: Tokens y temas de Ecognia (color, radios, sombras, letra, claro y oscuro, paletas de Personalizar). Úsala antes de escribir o revisar cualquier clase de color, radio, sombra, tamaño de letra o tema en apps/web, al crear una pieza del kit o una pantalla nueva y cuando una vista nueva y una vieja no se ven iguales. No crea reglas: resume y apunta a docs/sistema-ecognia.md §1–4, docs/marca-ecognia.md y docs/plan-css-propio.md (R1–R14).
---
# Tokens y temas (Ecognia)

Fuente que manda: `docs/sistema-ecognia.md` §1–4 (C1–C6, L1–L4, I1–I3, F1–F2), `docs/marca-ecognia.md` §2–6 y §10,
`docs/plan-css-propio.md` §6 (R1–R14). Si esta skill y esas fuentes chocan, mandan las fuentes y `CLAUDE.md`.

## Dónde vive cada token
| Qué | Dónde | Cómo se usa |
|---|---|---|
| Colores, superficies, bordes | `apps/web/src/estilos/tokens.css` (+ `tokens-paletas.css`) | Clases de Tailwind mapeadas (`bg-card`, `text-muted-foreground`, `border-border`, `bg-primary`) |
| Acento de la paleta | `var(--ck-acc)` / `usePaleta()` | `bg-primary bg-degradado`, `text-primary`; **nunca** un color fijo de módulo |
| Radios, alturas de línea, elevación | `estilos/tokens-linea.css` | `rounded-md` (8) campo/botón · `rounded-lg` (16) tarjeta/tabla · `rounded-xl` (24) modal/hoja · `elev-1/2/3` |
| Gráficas | `estilos/tokens-graficas.css` + `usePaleta()` | Ver `crm-data-viz` |
| Ícono de cada módulo (excepción C1) | `estilos/tokens-apps.css` | `ico-app app-<clave>` solo en Apps y encabezado del celular |

## Reglas que se revisan siempre
1. **Cero valores sueltos:** nada de `#hex`, `rgb()`, `[13px]`, `shadow-[…]`, `rounded-[…]` en `modulos/` (R1–R10, C3). Si
   falta un token, se agrega en `tokens.css` y se usa desde ahí.
2. **Semánticos fijos** (C2): éxito verde, aviso ámbar, error rojo (`text-destructive`), info azul. El acento nunca
   significa «bien» o «mal».
3. **60-30-10** (C6): superficies neutras, contenedores `ck-card`/`.ck-vidrio`, acento solo en lo elegido o la acción.
4. **Radios en escala** (F1/T4): el contenedor exterior es un escalón mayor que lo de adentro.
5. **Elevación** (F2) solo con `elev-*`; sin sombras sueltas.
6. **Letra** (L1–L4): familia del sistema, escala fija (`display`, `pagina`, `titulo`, `seccion`, `cuerpo`, `etiqueta`,
   `apoyo`, `antetitulo`, `cifra`), máximo 3 pesos, cifras con `tabular-nums`.
7. **Claro y oscuro** (`html[data-theme=dark]`): toda clase de color sale de un token que tiene sus dos valores. Nada de
   `dark:` con un color fijo; los impresos nunca heredan el oscuro.
8. **Personalizar:** paleta, vidrio, densidad y contenedor cambian sin tocar el módulo. Probar con 2 paletas.
9. **Marca:** degradado Ecognia `#0D9488 → #4F46E5` por defecto (solo en tokens), red neuronal como símbolo, sin ECG, sin
   «ECOMEDICC».

## Cómo comprobarlo
- `npm run lint-css` y `npm run css-tope` (el CSS viejo solo baja).
- `grep -rnE "#[0-9a-fA-F]{3,8}\b|\[[0-9]+px\]|rgb\(" apps/web/src/modulos/<clave>` debe salir vacío.
- Agentes: `auditor-tokens-paleta` (TOK) y `auditor-modo-oscuro` (OSC); `auditor-ui-skills-crm` para todo junto.
