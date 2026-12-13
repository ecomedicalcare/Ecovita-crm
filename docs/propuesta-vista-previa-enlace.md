# Vista previa del enlace en WhatsApp (og-1 … og-3)

**Estado:** aprobada y **hecha** (13-dic-2026). Carlos aprobó el diseño (§3) y las recomendaciones del §5 («aprobado»):
D1 las tres páginas, D2 «Con Ecognia» pequeño, D3 usa el interruptor «Reserva en línea» (apagado = inicial de la clínica).
Hecho en og-1 (`modulos/marco/vistaPrevia.ts`, `app/api/publico/pagina/[...partes]`, rewrites de `next.config`) y og-2
(`app/api/publico/og/route.tsx`, 23–33 KB, Noto Sans normal de `next/og`). Prueba `apps/api/test/vista-previa.test.ts`.
**Falta solo la prueba real en WhatsApp con el dominio de producción** (requiere `APP_URL` en el servidor).

## 1. Cómo funciona

1. Quien manda el enlace lo pega en WhatsApp. **La app de quien envía** (no un servidor de Ecognia) descarga la página
   para armar la tarjeta. Lo hace con el agente `WhatsApp/2.x.x.x A|I|N` (Android, iPhone o web) y no ejecuta JavaScript.
2. Esa app solo lee el `<head>` del HTML. Toma:
   - `og:title` (título, en negrita);
   - `og:description` (una o dos líneas);
   - `og:image` (la imagen);
   - `og:url` y el dominio (en gris).
3. La imagen se baja aparte, por su propia URL. Tiene que ser **https y absoluta**, en PNG o JPG (no SVG ni WebP).
   - Meta pide como mínimo 300 px de ancho, una proporción de 4:1 o menos y menos de 600 KB.
   - En la práctica WhatsApp la descarta en silencio por encima de unos 300 KB. **Nuestra meta: menos de 300 KB.**
4. Con 300 px de ancho o más sale la **tarjeta grande** (imagen arriba). Entre 100 y 300 px sale una miniatura al lado. Con menos, sin imagen.
5. **Caché:** WhatsApp guarda la tarjeta de cada URL y no dice por cuánto tiempo.
   - Para que tome un logo nuevo, la URL de la imagen lleva la fecha del cambio: `?v=<actualizado_en>`.
   - El mensaje ya enviado no cambia.

**Por qué hoy no sale:** Ecognia es una SPA. El servidor entrega siempre el mismo `index.html`, con el título «Ecognia» y sin `og:*`. React arma la página después, pero WhatsApp no ejecuta JavaScript y nunca lo ve.

## 2. Cómo se hace en Ecognia

Un solo sitio en SmarterASP (IIS + iisnode) sirve la API (Next 15) y la web: `next.config` devuelve `public/index.html`
para toda ruta que no sea `/api`. El plan aprovecha eso, sin SSR y sin tocar la SPA:

- **og-1, el HTML con etiquetas.** Un `rewrite` antes del respaldo manda las rutas públicas a una ruta de la API.
  - Rutas: `/reservar`, `/mi-cita` y `/validar/*`.
  - La ruta (`app/api/publico/pagina/route.ts`) lee `public/index.html` una vez y lo guarda en memoria.
  - En el `<head>` cambia `<title>` y agrega `og:title`, `og:description`, `og:image` (con `og:image:width`/`height` y `alt`), `og:url`, `og:site_name` y `og:locale=es_DO`.
  - Lo entrega a **todos** los visitantes (sin adivinar si es un robot por el agente): la persona recibe el mismo HTML y React sigue igual.
  - Los textos van escapados y la CSP no cambia, porque son solo `<meta>`.
- **og-2, la imagen.** `GET /api/publico/og?t=reservar|validar&v=…` la arma con `ImageResponse` de `next/og`, que ya viene con Next 15 (sin dependencias nuevas).
  - Medida: 1200 × 630.
  - Contenido: el ícono cuadrado de la clínica (o el logo principal), el nombre, la ciudad o el teléfono y la invitación.
  - Caché: `Cache-Control: public, max-age=86400`.
  - Se mide que pese menos de 300 KB, con fondo plano o JPG: la maqueta con degradado pesó 528 KB.
  - Si la clínica no tiene logo, la tarjeta sale solo con el nombre, nunca con una imagen rota.
- **og-3, cierre.**
  - Prueba de la ruta: etiquetas presentes, textos escapados y sin datos del paciente.
  - Prueba real en WhatsApp con el dominio de producción.
  - Fichas y traspaso.

`APP_URL` debe estar configurada; sin ella no hay URL absoluta y no se ponen las etiquetas de imagen.

## 3. Cómo se diseña

- **Una idea por tarjeta.**
  - Título: «Reserva tu cita · *Clínica*» o «*Documento* · *Clínica*».
  - Descripción: una frase con el verbo de lo que la persona va a hacer.
- **Imagen 1200 × 630.**
  - Zona segura: todo lo importante dentro del centro, unos 1000 × 500, porque algunos teléfonos la recortan.
  - Letra grande, de 52 px o más en el título, porque se ve a unos 330 px de ancho.
  - Contraste AA y fondo claro con el color de la paleta Ecognia por defecto.
- **Marca** (`marca-ecognia.md`): la clínica es la protagonista (es su página). «Con Ecognia» va pequeño en una esquina, como el pie de la reserva.
- **Privacidad (P0):** los enlaces de validación llevan un código, y la tarjeta **nunca** muestra:
  - el nombre del paciente;
  - el número del documento;
  - fechas ni nada clínico.

  Solo el tipo de documento y la clínica: la app de quien envía descarga la página, y lo que se pone en el `<head>` queda en la tarjeta del chat.

| Enlace | Título | Descripción | Imagen |
|---|---|---|---|
| `/reservar` | Reserva tu cita · Clínica | Elige el servicio, el día y la hora. Confirmación al instante. | ícono + nombre + «Reserva tu cita en línea» |
| `/mi-cita` | Tu cita · Clínica | Mira, cambia o cancela tu cita. | ícono + nombre + «Tu cita» |
| `/validar/*` | *Indicación médica, Certificado, Factura…* · Clínica | Verifica que es auténtico y descárgalo. | ícono + nombre + «Verifica tu documento» |

## 4. Fuentes

- Meta, WhatsApp link previews: https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/
- Next.js 15, `ImageResponse`: https://nextjs.org/docs/15/app/api-reference/functions/image-response
- Tamaños y umbrales de la tarjeta: https://opengraphplus.com/consumers/whatsapp/images
- Inyección de etiquetas en una SPA de Vite: https://nikolina-dev-blog.vercel.app/blog/dynamic-og-tags

## 5. Para decidir (Carlos)

- **D1:** ¿También `/mi-cita` y las validaciones, o solo `/reservar`? Recomendado: las tres, con la regla de privacidad.
- **D2:** ¿Lleva «Con Ecognia» en la imagen? Recomendado: sí, pequeño, como el pie de la reserva.
- **D3:** ¿Un interruptor propio «Vista previa en WhatsApp» en «Dónde sale el logo», o usa el de «Reserva en línea»? Recomendado: usar el de «Reserva en línea»; si está apagado, la tarjeta sale solo con el nombre de la clínica, sin logo.
