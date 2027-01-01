# Identidad de Ecognia en los servicios externos (Carlos, 1-ene-2027)

Lo que ven las personas fuera de Ecognia también es marca (`docs/marca-ecognia.md` §11). Esto se configura a mano en cada
servicio; aquí están los datos exactos para copiar y pegar.

| Dato | Valor |
|---|---|
| Nombre de la app | Ecognia |
| Logo (cuadrado) | `https://ecognia.ecomedicc.do/marca/icono-512.png` (descárgalo y súbelo; 512 × 512) |
| Página de inicio | `https://ecognia.ecomedicc.do` |
| Política de privacidad | `https://ecognia.ecomedicc.do/privacidad#privacidad` |
| Condiciones del servicio | `https://ecognia.ecomedicc.do/privacidad#terminos` |
| Descripción corta | Ecognia, sistema de gestión médica integral: agenda, historia clínica, imágenes, facturación electrónica y finanzas en un solo lugar. |
| Correo de soporte | Pendiente: Carlos elige la dirección. Cuando exista, va también en `MARCA.soporte` (`apps/web/src/marco/marca.ts`). |

## Google (Entrar con Google)

1. console.cloud.google.com → proyecto **Ecognia** (no el de «Ecomedicc», que es de otra app).
2. **Google Auth Platform → Branding** (antes «Pantalla de consentimiento de OAuth»).
3. Nombre de la app: Ecognia · Logo: el de arriba · Correo de asistencia: el de soporte.
4. Dominios de la app: página de inicio, política de privacidad y condiciones del servicio, con los enlaces de arriba.
5. Dominio autorizado: `ecomedicc.do`. Guardar. Con logo, Google puede pedir una verificación de la marca (unos días).

## Microsoft (Entrar con Microsoft)

1. entra.microsoft.com → **Registros de aplicaciones** → **Ecognia** → **Personalización de marca y propiedades**.
2. Nombre: Ecognia · Logotipo: el de arriba (máximo 100 KB, cuadrado).
3. URL de la página principal, de las condiciones del servicio y de la declaración de privacidad: las de arriba. Guardar.

## Meta (WhatsApp), cuando se configure

- Nombre de la app Ecognia, el ícono y la URL de privacidad de arriba. El nombre que ve el paciente en WhatsApp sigue
  siendo el de la clínica.

## Remitentes de correo (Brevo y Mailjet)

- Los correos de seguridad (contraseña, inicio de sesión, verificación en dos pasos) ya salen con el nombre **Ecognia**
  desde el código; la dirección sigue siendo la del remitente configurado.
- Todo lo que va al paciente sale con el nombre de la clínica (Configuración › Correo SMTP).
