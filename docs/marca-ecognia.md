# Marca Ecognia · guía de identidad corporativa (id-3 e id-4; Carlos, 8-dic-2026)

Esta guía dice cómo se ve y cómo se comporta Ecognia, el CRM clínico que va a ser un SaaS multiempresa. Vale para la
app, el login, las páginas públicas, los correos del sistema y todo lo que se construya nuevo. Las reglas de diseño del
kit (`CLAUDE.md`, `docs/plan-css-propio.md`) siguen mandando; esta guía añade lo propio de la marca.

Plan y decisiones: `docs/plan-identidad-ecognia.md`.

**Es obligatoria (Carlos, 8-dic-2026).** Toda pantalla nueva, toda migración y toda auditoría de estilo de un módulo
se revisa con la lista del §10. Vale para las dos cuentas de Claude Code y para todos los agentes de `.claude/agents/`.

## 1. Concepto

- **Nombre:** *Eco + cognición*, un sistema clínico que entiende y conecta.
- **Símbolo vivo:** la red neuronal. Aparece en el fondo, en el pulso de entrada, en el punto de luz de la «i» y, en
  las pantallas de acceso, como el **hilo neuronal** (§7b).
- **Lo que no es la marca:** el electrocardiograma, el pulso cardíaco, la cruz médica y el estetoscopio dicen «CRM de
  salud cualquiera». No se usan como adorno ni como firma de Ecognia (Carlos quitó el ECG del login el 8-dic-2026). Un
  ícono médico solo va donde nombra algo clínico concreto (por ejemplo, signos vitales en la historia).
- **Lema:** «Tu clínica, conectada.» Bajo el nombre va «Gestión médica integral» (antes «CRM clínico»; Carlos, 1-ene-2027).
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
- **Un solo nombre por lugar (Carlos, 10-dic-2026):** nunca «Clínica – Ecognia» ni «Clínica – CRM» juntos (antes salía
  «ECOMEDICC – CRM»). Cada texto lleva el nombre de **su capa**:
  - **Plataforma** (acceso, contraseñas, 2FA, usuarios, pestaña del navegador): «Ecognia». Para hablar de la cuenta se
    dice «tu cuenta de Ecognia», no «usuario del CRM».
  - **Empresa** (correos al paciente, impresos, portal, reserva): solo el nombre de la clínica como remitente y título;
    Ecognia aparece, si acaso, en el pie pequeño «con tecnología de Ecognia».
  - **Dentro de la app** no se nombra el producto: «Crear usuario», no «Crear usuario del CRM».
  - El nombre de la clínica sale siempre de Mi empresa (nunca escrito en el código), porque será un SaaS multiempresa.

## 3. Logo

| Archivo (`apps/web/public/marca/`) | Uso |
|---|---|
| `logo-ecognia.svg` | Logo a color sobre fondos claros |
| `logo-ecognia-blanco.svg` | Sobre fondos oscuros (letras blancas, punto menta) |
| `logo-ecognia-sinpunto.svg`, `logo-ecognia-blanco-sinpunto.svg` | Menú y selector: el punto es una luz aparte que viaja (`PuntoLuz.tsx`) |

**Logo en el menú (Carlos, 12-dic-2026):** el logo de Ecognia **no se quita del menú lateral**, porque Ecognia se venderá
como CRM. Mide 112 × 40 (un 15 % menos que antes) para ganar espacio, y debajo sigue la fila de la empresa (inicial,
nombre y RNC).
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

- **Una sola familia en todo Ecognia: la del sistema** (Carlos eligió la opción A, 8-dic-2026). Está en
  `--font-family-base` (`kit/estilos/01-variables.css`, de ahí sale `--font-sans` en `tokens.css`), con la pila
  `system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif`. Así queda en cada equipo:
  - Windows: Segoe UI, como antes.
  - Mac y iPhone: la letra de Apple.
  - Android: Roboto.
- **Las cifras** llevan números tabulares.
- **Título de página:** 24 px con su ícono de 36 px (`text-pagina`, `size-ico-pagina`; ui-6b, Carlos 12-dic-2026).
- **No se descarga ninguna letra ni se pide nada a terceros.** El login dejó de cargar Plus Jakarta Sans de Google, y la
  CSP (`apps/api/next.config.ts`) ya no permite `fonts.googleapis.com` ni `fonts.gstatic.com`. No se agregan letras
  externas.
- **Las letras de los editores y de los impresos** (Arial, Calibri, Georgia, Times New Roman) son parte del contenido y no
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

## 7b. Pantallas de acceso (id-4, aprobado por Carlos el 8-dic-2026)

Login, solicitar acceso, recuperar y restablecer contraseña, verificar correo, verificación en dos pasos, cambiar
contraseña y elegir empresa. Son la capa de plataforma: **siempre Ecognia**, nunca la clínica.

| Pieza | Cómo es | Código |
|---|---|---|
| Panel de marca | Fondo noche `#0B1530` → `#0F1D3A`; la «E» clara, «Ecognia» y «Gestión médica integral»; arriba a la derecha, la red neuronal fija de la imagen para compartir (`RedMarca.tsx`, más pequeña en el celular); el lema «Tu clínica, conectada.»; el hilo neuronal debajo. El bloque va centrado en el alto, sin huecos en pantallas grandes | `modulos/login/Marca.tsx` |
| Hilo neuronal | 11 nodos unidos por un hilo con 5 ramas cortas. La luz lo recorre de izquierda a derecha; acelera mientras se envía, se pone roja si hay error y verde al entrar | `modulos/login/HiloNeuronal.tsx` (`HiloPanel`, `HiloTarjeta`) y `useEcg` |
| Tarjetas de acceso | El logo Ecognia con su punto de luz y el hilo en la cabecera | `modulos/login/TarjetaAcceso.tsx` |
| Colores | Los de la paleta Ecognia, que se pone sola mientras se ve la pantalla: botón en el degradado aguamarina → índigo, acento `#0F766E` en claro y `#5EEAD4` en oscuro. La noche y la menta del panel son tokens propios | `estilos/tokens-acceso.css` y `marco/hojaPublica.ts` |
| Piezas | Las del kit: `CampoAcceso`, `BotonAcceso`, `AvisoAcceso`, `Alternar`, `Casilla`, `Lista` y `Button` (id-5). De fondo, la red neuronal de Ecognia en todas las pantallas de acceso (todo conectado; Carlos, 8-dic) | `components/ecognia/Acceso.tsx` |
| Validaciones públicas | Cabecera de la **clínica** (su logo o, si no tiene, su nombre; RNC y contacto), estado con sello, datos y el pie «Con tecnología de Ecognia». Paleta Ecognia, tema del sistema y la red neuronal de fondo | `components/ecognia/Validacion.tsx` (id-6) |
| Enlaces | Con al menos 4 px de relleno vertical, para tocarlos bien con el dedo | — |
| Pie | `© año Ecognia` y los enlaces legales | `PaginaLogin.tsx` |
| Textos | De tú, cortos, sin «ECOMEDICC». La contraseña no acepta `ecognia`, `ecognia1` ni `ecognia123` | `apps/api/src/lib/password.ts` |

## 8. Voz

- Español claro, de tú en el CRM y de usted con el paciente.
- Los botones llevan un verbo («Nueva cita», «Cobrar», «Entrar»).
- Los errores dicen qué pasó y qué hacer, sin jerga técnica. Términos únicos según `auditor-textos`.

## 9. Lo que ya no se usa

| Antes | Ahora |
|---|---|
| «ECOMEDICC» como respaldo, en el login o en textos del sistema | «Ecognia» (`MARCA.nombre`); en textos al paciente, el nombre de la clínica (`{clinica}`) |
| Plus Jakarta Sans y otras letras de Google | La letra del sistema |
| El electrocardiograma del login | El hilo neuronal |
| Azules propios del login (`#1e3a8a`, `#2563eb`…) | La paleta Ecognia |
| El logo de la clínica en el selector de empresa | La primera letra del nombre |

Si una auditoría encuentra algo de la columna «Antes», es un hallazgo **Importante**.

## 10. Lista para revisar una pantalla (obligatoria en cada auditoría de estilo)

- [ ] El color de acento sale de la paleta (`var(--ck-acc)` / `usePaleta`); los semánticos, fijos.
- [ ] Ningún color de la columna «Antes» del §9 ni azules sueltos fuera de la paleta.
- [ ] Si falta el nombre o el logo de la empresa, se ve el de Ecognia, nunca otra clínica ni «ECOMEDICC».
- [ ] La capa correcta (§2): Ecognia en lo de plataforma; la clínica en lo de la empresa. Nunca los dos logos juntos.
- [ ] El logo respeta la zona libre, el tamaño mínimo y la versión clara u oscura.
- [ ] Sin ECG, pulso cardíaco ni cruz médica como adorno (§1).
- [ ] Una sola letra (la del sistema, `--font-sans`), sin letras externas; cifras con números tabulares.
- [ ] Íconos de trazo del kit, sin emojis (§6).
- [ ] La voz del §8: verbo en los botones, errores con salida, de tú en el CRM y de usted con el paciente.
- [ ] Se ve en claro y en oscuro, con cada paleta y de 240 a 1440 px.
- [ ] El movimiento sigue el §7 y se pausa con movimiento reducido.

**Cómo se reporta:** con el formato de `docs/auditoria/estandares/_formato.md`, en el área del agente que lo encontró, y
con el estándar «`docs/marca-ecognia.md` §N».

## 11. Textos de marca, pestaña y metadatos (Carlos, 1-ene-2027)

Propuesta aprobada: https://claude.ai/artifact/DZukBpUzyCYRwzAq5g7Lrg. Se escriben iguales en todas partes.

| Pieza | Texto |
|---|---|
| Descriptor (bajo el nombre) | Gestión médica integral |
| Lema | Tu clínica, conectada. |
| Frase de apoyo | Toda la gestión médica, en un solo sistema. |
| Descripción corta (metadatos, app, Google y Microsoft) | Ecognia, sistema de gestión médica integral: agenda, historia clínica, imágenes, facturación electrónica y finanzas en un solo lugar. |
| Descripción larga (Acerca de Ecognia) | Ecognia es un sistema de gestión médica integral para clínicas y centros de diagnóstico. Reúne la agenda, la historia clínica, las imágenes médicas, la facturación electrónica, el inventario, la nómina y las finanzas, con inteligencia artificial y la seguridad que exigen los datos de salud. |
| Pie de plataforma | © año Ecognia · Gestión médica integral |
| Pie en lo de la clínica | Con tecnología de Ecognia |

- **Pestaña:** «Página · Ecognia» (`tituloPestana`) dentro del sistema y «Página · Clínica» en lo que abre el paciente.
  **Nunca** el nombre de un paciente ni su expediente en la pestaña: queda en el historial y se ve al compartir pantalla.
- **Tarjeta al compartir:** `index.html` lleva las etiquetas Open Graph y `public/marca/og-ecognia.jpg` (1200 × 630).
  `robots.txt` solo deja leer la portada y esa imagen a los lectores de vista previa; los buscadores siguen fuera.
- **App instalable:** `manifest.webmanifest` con la descripción corta, la noche `#0B1530` como color y cuatro accesos
  directos (Nueva cita, Agenda de hoy, Buscar paciente, Cobrar). El turquesa `#0EA5A4` ya no se usa.
