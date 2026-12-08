# Marca Ecognia · guía de identidad (id-3; Carlos, 8-dic-2026)

Esta guía dice cómo se ve y cómo se comporta Ecognia, el CRM clínico que va a ser un SaaS multiempresa. Vale para la
app, el login, las páginas públicas, los correos del sistema y todo lo que se construya nuevo. Las reglas de diseño del
kit (`CLAUDE.md`, `docs/plan-css-propio.md`) siguen mandando; esta guía añade lo propio de la marca.

Plan y decisiones: `docs/plan-identidad-ecognia.md`.

## 1. Concepto

- **Nombre:** *Eco + cognición*, un sistema clínico que entiende y conecta.
- **Símbolo vivo:** la red neuronal. Aparece en el fondo, en el pulso de entrada y en el punto de luz de la «i».
- **Personalidad:** clínica, serena, precisa y cercana. El color se usa solo en lo que importa: lo principal, lo
  elegido, los indicadores y el foco. Lo demás es neutro.

## 2. Dos capas de marca (multiempresa)

| Capa | Dónde aparece | Qué se ve |
|---|---|---|
| **Plataforma: siempre Ecognia** | Login y pantallas de acceso, selector de empresa, telón, favicon y app instalable, correos del sistema (contraseñas, 2FA, avisos de acceso), pie «con tecnología de Ecognia» en las páginas públicas | Logo, punto de luz y colores de Ecognia |
| **Empresa: cada clínica** | Cabecera del menú, impresos y PDF, portal del paciente, páginas públicas de validación, correos al paciente | Logo, nombre y RNC de la empresa; paleta que elija en Personalizar |

- **Si falta un dato de la empresa** (nombre o logo), se muestra el de Ecognia, nunca el de otra clínica. En el código,
  el respaldo es `MARCA.nombre` (`apps/web/src/marco/marca.ts`) y en la API, `'Ecognia'`.
- **Selector de empresa:** cada empresa se ve con la **primera letra de su nombre** en un cuadro, nunca con su logo.
  El selector es parte de la plataforma.
- **Textos que lee el paciente** (SMS, recordatorios): llevan el nombre de la clínica, no «Ecognia».

## 3. Logo

| Archivo (`apps/web/public/marca/`) | Uso |
|---|---|
| `logo-ecognia.svg` | Logo a color sobre fondos claros |
| `logo-ecognia-blanco.svg` | Sobre fondos oscuros (letras blancas, punto menta) |
| `logo-ecognia-sinpunto.svg`, `logo-ecognia-blanco-sinpunto.svg` | Menú y selector: el punto es una luz aparte que viaja (`PuntoLuz.tsx`) |
| `letra-ecognia.svg`, `letra-ecognia-oscuro.svg` | La «E» sola: telón, menú colapsado, login |
| `icono-ecognia.svg`, `icono-192/512.png`, `favicon*` | Ícono de la app, pestaña y app instalable |

- **Zona libre:** alrededor del logo, el alto de la «e». Nada de texto ni bordes dentro de ella.
- **Tamaño mínimo:** 88 px de ancho para el logo y 20 px de alto para el ícono.
- **No se hace:**
  - estirar o girar el logo;
  - cambiarle los colores;
  - ponerle sombras, contornos o efectos nuevos;
  - poner el logo a color sobre un fondo oscuro (para eso está el blanco);
  - poner el logo de Ecognia junto al de la clínica en el mismo bloque.
- **El punto de la «i»** es la firma: es aguamarina en claro y menta en oscuro, y late despacio cuando está quieto.

## 4. Color

Tokens en `apps/web/src/estilos/tokens-paletas.css`. El acento se usa siempre con `var(--ck-acc)` o `usePaleta()`,
nunca con un color fijo.

### 4.1 Paleta Ecognia (la predeterminada)

| Papel | Claro | Oscuro |
|---|---|---|
| Degradado principal (botones, menú activo, íconos de título) | `#0D9488` → `#4F46E5` | `#0D8F86` → `#4338CA` |
| Acento de texto, enlaces y foco | `#0F766E` (≈ 5,5:1 sobre blanco) | `#5EEAD4` |
| Acento 2 | `#4F46E5` | `#A5B4FC` |
| Cielo (luces de la red y del fondo) | `#38BDF8` | `#7DD3FC` |
| Noche (texto del logo, telón) | `#0F1D3A` | Fondo `#0B1530`, tarjeta `#101D3D` |
| Niebla (fondo claro) | `#F5F8FB` | — |

### 4.2 Paletas de la familia

| Paleta | Claro | Oscuro | Para quién |
|---|---|---|---|
| **Bruma** | `#3F8F89` → `#5A7CC0` | acento `#8FD9D1` | Quien prefiere el color aún más suave |
| **Marea** | `#0D9488` → `#0369A1` | acento `#5EEAD4` / `#7DD3FC` | Aguamarina con azul en lugar de índigo |

Las demás paletas (Aurora, Cielo, Clínica, Salvia, Sereno, Crepúsculo y Marino) siguen disponibles. «Marca Ecomedicc»
es la de una clínica: en el SaaS, cada empresa podrá tener la suya.

### 4.3 Colores semánticos (fijos en todas las paletas)

Éxito en verde, aviso en ámbar, error en rojo e información en azul, del kit. **Nunca** se usa el acento para decir
«bien» o «mal», ni el ámbar como adorno.

## 5. Letra

- **Regla:** una sola familia en todo Ecognia, la de `--font-family-base` (`tokens.css` → `--font-sans`), con números
  tabulares en las cifras.
- **Hoy hay dos:**
  - el CRM usa la letra del sistema: Segoe UI en Windows; en Mac, Tahoma o Verdana;
  - el login descarga «Plus Jakarta Sans» de Google Fonts.
- **Pendiente de Carlos (id-3):** elegir una de dos opciones; el login se ajusta a la que elija.
  - **A.** Todo con la letra del sistema, con la lista moderna `system-ui, -apple-system, 'Segoe UI', Roboto, …`.
    No descarga nada, no hace peticiones a terceros y carga al instante.
  - **B.** Todo con Plus Jakarta Sans, servida desde Ecognia (no desde Google). Le da al CRM una voz propia y se ve
    igual en Windows, Mac y celular, a cambio de unos 60–90 KB de letra.
- Las letras de los editores y de los impresos (Arial, Calibri, Georgia, Times New Roman) son parte del contenido y no
  cambian.

## 6. Íconos

- Los íconos de trazo del kit (`Icono` / lucide), con el mismo grosor en todo el CRM.
- Sin emojis en la interfaz.
- Los íconos de título llevan el degradado de la paleta.

## 7. Movimiento de la marca

| Momento | Qué pasa | Tiempos | Código |
|---|---|---|---|
| **Abrir la app** | El telón (noche) ya viene pintado con la «E» al centro | — | `index.html` |
| **Entrar** (login → selector → sistema) | El telón se cierra en círculo sobre el logo; la «E» va al centro con «ECOGNIA»; vuela al logo del menú y el círculo se abre desde ahí | mínimo 340 ms al centro; vuelo 460 ms; apertura 580 ms; cierre 460 ms | `lib/telon.ts` |
| **Punto de luz** | El punto sale de la «E», viaja en arco hasta la «i» con su estela y destella al llegar; luego late suave | viaje 640 ms; destello 520 ms | `marco/barra/PuntoLuz.tsx` |
| **Pulso de entrada** | Desde la «i» (o la «E» con el menú colapsado), una onda enciende la red; baja una luz por los íconos del menú y brillan los bordes de las tarjetas | onda 1,05 px/ms; menú 950 ms; íconos 520 ms | `marco/entrada.ts` |
| **Red neuronal** (fondo) | Nodos con halo, hilos en el degradado de la paleta y pulsos encadenados | 30 cuadros/s; 70 nodos (34 en el celular) | `marco/corriente-neuronal.ts` |
| **Salir** | El círculo se cierra sobre el logo del menú y la «E» vuelve al login | 460 + 420 ms | `lib/telon.ts` |

Reglas del movimiento:

- **Se pausa** con «reducir movimiento» del sistema, con Movimiento o la corriente apagados en Personalizar y con la
  pestaña oculta. En esos casos todo se resuelve con un fundido corto o aparece en su sitio.
- **El pulso de entrada** sale solo al entrar con el telón, nunca al pasar de un módulo a otro.
- **El fondo nunca va encima del contenido** (`pointer-events: none`) y no se imprime.

## 8. Voz

- Español claro, de tú en el CRM y de usted con el paciente.
- Los botones llevan un verbo («Nueva cita», «Cobrar», «Entrar»).
- Los errores dicen qué pasó y qué hacer, sin jerga técnica. Términos únicos según `auditor-textos`.

## 9. Lista para revisar una pantalla

- [ ] El color de acento sale de la paleta (`var(--ck-acc)` / `usePaleta`); los semánticos, fijos.
- [ ] Si falta el nombre o el logo de la empresa, se ve el de Ecognia, nunca otra clínica ni «ECOMEDICC».
- [ ] El logo respeta la zona libre, el tamaño mínimo y la versión clara u oscura.
- [ ] Una sola letra (la de `--font-sans`); cifras con números tabulares.
- [ ] Se ve en claro y en oscuro, con cada paleta y de 240 a 1440 px.
- [ ] El movimiento se pausa con movimiento reducido.
