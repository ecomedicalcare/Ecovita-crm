# Plan · Identidad Ecognia, login y validaciones públicas (Carlos, 7-dic-2026)

Ecognia va a ser un SaaS multiempresa. Hoy el CRM usa la marca de la clínica en varios sitios y no tiene una identidad
propia. Este plan:

- define la identidad corporativa de Ecognia y su línea gráfica;
- agrega la paleta **Ecognia** delante de Aurora;
- pone la **Red neuronal Ecognia** como fondo por defecto, delante de la corriente de viento;
- mejora esa red;
- audita el estilo del login sin perder ninguna función;
- migra el login y las páginas públicas de validación a Tailwind + shadcn.

Las maquetas de las propuestas están en `docs/identidad/propuestas-red.html` y `docs/identidad/paleta-ecognia.html` (se abren en el navegador).

Nada se aplica sin que Carlos lo apruebe. Cada ronda va en `modulo/<clave>` con su PR y capturas.

## 1. Lo que hay hoy (auditoría)

### 1.1 Marca

- **Logo** (`public/marca/logo-ecognia*.svg`): degradado aguamarina `#0D9488` → índigo `#4F46E5`, letras en noche `#0F1D3A`.
  La versión blanca usa menta `#5EEAD4`; el ícono, `#A7F3D0`. El manifiesto usa `theme_color #0EA5A4` y
  `background_color #0B1530`.
- **La paleta por defecto no es la del logo.**
  - Aurora va de violeta `#7C3AED` a aguamarina, y el violeta no aparece en la marca.
  - «Marca Ecomedicc» es la paleta de una clínica, no la de Ecognia.
- **El nombre de la clínica hace de marca por defecto.** Cuando no hay datos, se escribe «ECOMEDICC» o «Ecomedicc»:
  - en el login: `PaginaLogin.tsx:41` y `:114`, y `TarjetaAcceso.tsx:31`;
  - en las validaciones: certificados, PACS y reporte de salud, en el título de la pestaña, la cabecera y el pie.

  En un SaaS, el respaldo es **«Ecognia»** y el nombre de la empresa sale de la empresa elegida.
- **Letra.**
  - El login usa `Plus Jakarta Sans` (`50-login-parte1.css:54`).
  - El CRM usa `--font-family-base` de `tokens.css`.

  Hay que confirmar que es la misma familia y dejar una sola.

### 1.2 Login (15 componentes, 4 hojas CSS, 501 líneas)

- **Funciones que no se pueden perder:**
  - entrar con usuario y contraseña, con mostrar u ocultar la contraseña;
  - el captcha (`Captcha.tsx`);
  - la verificación en dos pasos (`PaginaVerificar2fa`);
  - recuperar, restablecer y cambiar la contraseña, con el medidor de fuerza;
  - verificar el correo;
  - la solicitud de acceso (`FormSolicitud`);
  - elegir la empresa al entrar (`PaginaEmpresa`; «Crear nueva empresa» solo para el superadministrador);
  - la hoja de acceso en el celular (`useHojaAcceso`);
  - los mensajes de error y el bloqueo por intentos.
- **Estilo propio, fuera del kit:**
  - variables `--au-*`: el panel de marca en azul marino `#061630`/`#0F2F57` y los acentos verdes `#0F9F77`;
  - 37 colores fijos y 42 clases `au-*`;
  - botones, campos y el segmento `.au-seg` hechos a mano, no con `ck-btn`, los campos del kit ni `Alternar`.
- **Contradicción en el fondo.**
  - `90-fondo-corriente.css` dice que el login muestra la corriente del CRM.
  - Desde el PR #311 se oculta (`html:has(.au-shell) .crm-bg-flow { display: none }`).

  Se decide en la ronda id-4.

### 1.3 Validaciones públicas (7 páginas)

- Las páginas son:
  - `certificados/validar`
  - `docmed/validar`
  - `evaluaciones/validar`
  - `medicolegal/validar`
  - `pacs/validar`
  - `reporte-salud/validar`
  - `ventas/validar`
- Comparten las clases `vc-*` de `certificados/validar/validar.css` (129 líneas), salvo `docmed`, que tiene su
  propia hoja (30 líneas).
- No usan el kit ni Personalizar, porque son públicas y no hay sesión. Deben verse como Ecognia en claro y oscuro,
  según el sistema.

## 2. Identidad corporativa de Ecognia

| Pieza | Propuesta |
|---|---|
| **Concepto** | *Eco + cognición*: un sistema clínico que entiende y conecta. La red neuronal es su símbolo vivo. |
| **Personalidad** | Clínica, serena, precisa, cercana. Nada estridente: el color se usa en lo que importa. |
| **Logo** | Igual que hoy. Versiones: color (fondos claros), blanca con menta (fondos oscuros) e ícono (favicon, app, avatar). Zona libre alrededor igual a la altura de la «e»; tamaño mínimo 20 px de alto el ícono y 88 px de ancho el logo. |
| **Colores** | La familia aguamarina → índigo del logo (§3), con neutros fríos (niebla `#F5F8FB`, noche `#0F1D3A`, fondo oscuro `#0B1530`). |
| **Letra** | Una sola familia para todo, la de `tokens.css`, con números tabulares en cifras. |
| **Íconos** | El juego de íconos del kit, de trazo, sin emojis. |
| **Movimiento** | Suave y lento: la red respira, los pulsos viajan. Siempre se pausa con movimiento reducido, con la pestaña oculta o con la corriente apagada. |
| **Voz** | Español claro, verbos en los botones, sin jerga. Términos únicos de `auditor-textos`. |

### 2.1 Dos capas de marca (multiempresa)

1. **Plataforma, siempre Ecognia.**
   - El login, la pantalla de elegir empresa y el favicon.
   - El pie «con tecnología de Ecognia» en las validaciones públicas.
   - Los correos del sistema (contraseñas, 2FA).
2. **Empresa (cada clínica).**
   - Su logo y su nombre en los impresos, el portal, las validaciones y la cabecera del CRM.
   - Su paleta, si la elige en Personalizar.

   Si falta un dato de la empresa, se muestra el de Ecognia, nunca el de otra clínica.

El documento de marca (`docs/marca-ecognia.md`) recoge esto con ejemplos de uso correcto e incorrecto.

## 3. Paleta Ecognia (primera, delante de Aurora)

Captura de la propuesta: claro y oscuro con pestañas, insignia, enlace, KPI, botón principal y menú activo.

| Papel | Claro | Oscuro |
|---|---|---|
| Degradado de botones y menú activo (`--eco-g1` → `--eco-g2`) | `#0D9488` → `#4F46E5` | `#0D9488` → `#4F46E5` |
| Acento de texto, enlaces, pestaña y foco (`--eco-acc`) | `#0F766E` (≈ 5,5:1 sobre blanco) | `#5EEAD4` |
| Acento 2 (`--eco-acc2`) | `#4F46E5` | `#A5B4FC` |
| Tinte (`--eco-tint`) | aguamarina al 10 % | menta al 12 % |
| Corriente y red (`--eco-cur-*`) | aguamarina, cielo `#38BDF8` e índigo, muy suaves | los mismos al 8–14 % |

- El blanco sobre `#0D9488` da ≈ 3,7:1. Vale para el texto en negrita de los botones (≥ 3:1), igual que en Aurora.
- **Familia de paletas «delicadas» relacionadas (opcional):**
  - **Ecognia Bruma**: aguamarina suave `#5BB8B0` → azul gris `#7C9FD6`.
  - **Ecognia Marea**: aguamarina `#0D9488` → cielo `#0EA5E9`.

  Se muestran con capturas antes de agregarlas.
- **Cambios en el código** (ronda id-1):
  1. `kit/estilos/ecovita/paleta-ecognia.css`, con la misma estructura que `paleta-aurora.css`.
  2. `'ecognia'` en la unión de `packages/shared/src/preferencias.ts` y en sus listas de permitidas. El valor
     por defecto de `paleta` y de `paleta_defecto` pasa a ser `'ecognia'`.
  3. El fondo de Ecognia en `preferencias-colores.ts`.
  4. `['ecognia', 'Ecognia', ['#0D9488', '#38BDF8', '#4F46E5']]` como primera entrada de la lista de `TemaEfectos.tsx`.
  5. `usePaleta()` y las gráficas toman la serie de Ecognia.
- **Decisión de Carlos:** ¿los usuarios que ya eligieron Aurora la conservan? La recomendación es que sí: solo cambia
  el valor por defecto de quien nunca eligió.

## 4. Red neuronal Ecognia como fondo por defecto (ronda id-2)

1. En `packages/shared/src/preferencias-corriente.ts`:
   - `CORRIENTE_DEF.estilo` pasa a `'neuronal'`;
   - `neuronal` va primero en `ESTILOS_CORRIENTE`, delante de `flujo`;
   - `sanearCorriente` cae en `'neuronal'`.
2. Los colores de la red salen de la paleta activa (`--eco-acc`, `--eco-acc2` o las `--eco-cur-*`), no de los grises
   `--cur-a`/`--cur-b`. Así la red toma el color de cada paleta.
3. La red pasa a su propio archivo, `marco/corriente/neuronal.ts`, para no pasar de 300 líneas.
4. Queda igual lo que ya funciona: 30 cuadros por segundo, densidad de pantalla limitada a 1,5 y menos nodos en el
   celular. También la pausa con movimiento reducido, con la pestaña oculta y con `data-motion` o `data-current` en `off`.
5. La misma decisión que en §3: quien ya eligió otro fondo lo conserva.

## 5. Propuestas para mejorar la red neuronal

Están en capturas, en claro y oscuro, con los colores de la marca. Todas están hechas con canvas 2D, sin librerías.

| | Propuesta | Cómo se ve | A favor | En contra |
|---|---|---|---|---|
| — | **Hoy** | Nodos al azar que flotan, líneas grises, pulsos sueltos. | Liviana. | Sin color de marca, se ve genérica. |
| A | **Constelación afinada** | La de hoy con halo suave en cada nodo, líneas en degradado aguamarina → índigo y pulsos que **encadenan** 3–4 nodos (un «pensamiento» que recorre la red). | Cambio pequeño; no compite con el contenido. | Sigue siendo abstracta. |
| B | **Cerebro de nodos** | La red forma la silueta de un cerebro que respira despacio; los pulsos recorren sus conexiones y encienden los nodos al llegar. | Es la imagen de la marca (IA clínica); se reconoce al instante. | Detrás de tablas distrae: mejor en el login, la portada y los vacíos que de fondo en todo el CRM. |
| C | **Capas sinápticas** | Red por capas, como un diagrama de IA; ondas de activación de izquierda a derecha, cada capa con un tono de la familia. | Muy «inteligencia artificial»; ordenada. | Muy esquemática como fondo general. |
| D | **Árbol dendrítico** | Ramas que nacen abajo; la luz sube por ellas y enciende las puntas. | Orgánica, «crecimiento». | Ocupa un punto fijo de la pantalla. |
| E | **Esfera en profundidad** | Nodos en 3D que giran despacio; los lejanos se ven pequeños y tenues. | Elegante, con profundidad. | Más cálculo (orden por profundidad en cada cuadro); compacta. |

**Recomendación:**

- **A como fondo por defecto** de todo el CRM: discreta y de marca.
- **B en el panel de marca del login** y en la pantalla de elegir empresa, como firma visual de Ecognia.
- C, D y E pueden quedar como estilos extra en Personalizar si Carlos los quiere.

**Detalles técnicos comunes:**

- El grafo de vecinos se recalcula cada 40 cuadros, no en cada cuadro (hoy es O(n²) por cuadro).
- La red va con opacidad menor en claro.
- La red nunca va encima del contenido (`z-index -1`, `pointer-events: none`) y se oculta en impresión.

## 6. Auditoría de estilo del login (ronda id-4)

Se hace con `ecovita-diseno` (`critique` + `audit`), `antislop-ui` y `unslop-ui --surface`, más el kit.

1. **Inventario de funciones.** Se escribe la lista del §1.2 como prueba de Playwright (`docs/plan-pruebas.md`)
   *antes* de tocar el estilo, para comprobar después que nada se perdió.
2. **Comparación con el CRM.** Pieza por pieza:
   - `.au-seg` → `Alternar`;
   - botones → `ck-btn`;
   - campos → los del kit;
   - tarjeta → `ck-card` o `.ck-vidrio`;
   - colores fijos → tokens.

   Cada pieza queda con su captura de hoy y la propuesta.
3. **Panel de marca.** El logo Ecognia, una frase corta y la red B, sobre noche `#0B1530` → `#0F1D3A`, en lugar de los
   azules propios del login.
4. **Fondo.** Se decide si la red A va detrás del formulario o el fondo queda liso, y se corrige la contradicción
   del §1.2.
5. **Responsive y accesibilidad.**
   - Se revisa de 240 a 1440 px, en celular apaisado, en claro y en oscuro.
   - Con axe, sin hallazgos.
   - Objetivos de 44 px.
   - Foco visible.
   - Autocompletar (`username`, `current-password`, `one-time-code`).
6. **Textos.** «Ecognia» como respaldo, sin «ECOMEDICC»; los errores tienen salida.
7. Se le muestra a Carlos el antes y el después, y se aplica solo lo aprobado.

## 7. Migración a Tailwind + shadcn (login y validaciones)

Esto se agrega a `docs/plan-css-propio.md` como parte de su alcance: el login y las páginas públicas también se migran,
con las reglas R1–R14.

- **id-5 · Login.**
  - Las 15 pantallas y piezas pasan a las primitivas de `components/ui` y `components/ecognia`.
  - Se borran `50-login-parte1/2.css`, `60-empresa.css` y `90-fondo-corriente.css`.
  - `css-tope` baja unas 500 líneas.
  - Se conservan el CSP (sin JS en línea) y el captcha.
- **id-6 · Validaciones.**
  - Una sola pieza `TarjetaValidacion` con cabecera (logo y nombre de la empresa), estado (válido, anulado o no
    encontrado), datos y el pie «con tecnología de Ecognia».
  - La usan las 7 páginas; se borran `vc-*` y la hoja de `docmed`.
  - Claro y oscuro según el sistema.
  - Nunca se muestran datos clínicos de más ni firmas: solo lo que hoy ya es público.

## 8. Orden de las rondas

| Ronda | Qué | Entrega |
|---|---|---|
| **id-0** | Este plan, las capturas de las propuestas y las decisiones de Carlos. | PR de documentación. |
| **id-1** | Paleta Ecognia, primera y por defecto. | Capturas de 6 pantallas en claro y oscuro, contraste medido y `auditar-kit` sin ✗. |
| **id-2** | Red neuronal por defecto y primera; colores de la paleta; la propuesta elegida (A). | Capturas, medición de cuadros por segundo y pausa con movimiento reducido. |
| **id-3** | Documento de marca `docs/marca-ecognia.md`, respaldo «Ecognia» en lugar de «ECOMEDICC» en el login y las validaciones, y una sola letra. | Lista de textos cambiados. |
| **id-4** | Auditoría de estilo del login (§6) y prueba de funciones. | Informe con el antes y el después para aprobar. |
| **id-5** | Login a Tailwind + shadcn, con lo aprobado en id-4 y la red B en el panel de marca. | Prueba de funciones en verde, `qa-responsive` y axe. |
| **id-6** | Validaciones públicas a Tailwind + shadcn (`TarjetaValidacion`). | Capturas de las 7 páginas en claro y oscuro. |
| **id-7** | Cierre: `unslop-ui --surface`, `critique`, `polish`, «Dónde quedamos» en el traspaso y la ficha en `docs/modulos/`. | — |

## 8b. Hecho (8-dic-2026)

- **id-1** (paletas Ecognia, Bruma y Marea) e **id-2** (red neuronal A como fondo predeterminado) están hechas.
- También se hizo el pulso de entrada: telón → punto a la «i» → onda por la red, el menú y las tarjetas, con el menú abierto o colapsado.
- El selector de empresa quedó con la inicial, el punto fugaz y el telón.
- «Ecognia» es ahora el nombre de respaldo.
- La red B en el login queda para id-5.
- **id-4** está hecha (#320 y #321): auditoría L1–L9 aprobada; hilo neuronal en lugar del ECG (en vez de la red B, que
  queda descartada para el login); lema «Tu clínica, conectada.».
- **id-5** está hecha: login y pantallas de acceso en Tailwind + shadcn con las piezas del kit; se borraron
  `50-login-parte1/2.css`, `60-empresa.css` y `90-fondo-corriente.css` (−489 líneas); de fondo, la red neuronal de Ecognia en todas las pantallas de acceso (L7).
- **id-6** está hecha: las 7 validaciones públicas usan una sola pieza, `components/ecognia/Validacion.tsx` (`PaginaValidacion`,
  `TarjetaValidacion`, `EstadoValidacion`, `SeccionValidacion`, `DatoValidacion`, `FirmasValidacion`, `AnilloVigencia`…): cabecera de la
  clínica (su logo o su nombre), estado con sello, datos y el pie «con tecnología de Ecognia»; paleta Ecognia, tema del sistema y
  la red neuronal de fondo. Se borraron `vc-*`, `val-*`, `vl-*` y `vp-*` (4 hojas, −205 líneas). Prueba `e2e/flujos/7-validaciones.spec.ts`.
- **id-7** está hecha: el repaso final dio «liviano» (el estilo pasa limpio). Quedan 4 propuestas de texto (P1–P4 en
  `docs/modulos/identidad-ecognia.md`) que se aplican solo si Carlos las aprueba.
- **id-3** está hecha: la guía `docs/marca-ecognia.md` y una sola letra, la del sistema (opción A de Carlos). El login ya no carga Plus Jakarta de Google y la CSP no permite sus dominios. Las plantillas SMS con «ECOMEDICC» esperan la respuesta de Carlos.

## 9. Decisiones que necesita Carlos

1. ¿Se aprueba la paleta Ecognia (§3) tal como se ve en la captura? ¿Se agregan también Bruma y Marea?
2. ¿Qué propuesta de red usa el fondo? La recomendación es A, con B en el login. ¿Se dejan C, D y E como estilos extra?
3. ¿Los usuarios que ya eligieron paleta o fondo los conservan? La recomendación es que sí.
4. En el login, ¿la red va detrás del formulario o el fondo queda liso, con la red solo en el panel de marca?
