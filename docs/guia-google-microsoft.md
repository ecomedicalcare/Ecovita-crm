# Guía: claves para «Continuar con Google» y «Continuar con Microsoft»

> acc-2/acc-3 (`docs/plan-acceso.md`). Se hace **una sola vez**. Al final salen dos claves por proveedor (un *ID de
> cliente* y un *secreto*). Las claves se ponen en el servidor (archivo `.env` de la API) y **nunca se envían por chat
> ni por correo**. Mientras falten, el botón de ese proveedor no aparece en el login.
>
> En esta guía, `https://SU-DOMINIO` es la dirección pública de Ecognia, la misma de `APP_URL`. Hoy es un subdominio de
> `ecomedicc.do` (opción B de `docs/plan-dominios.md`; por ejemplo `https://ecognia.ecomedicc.do`). **Decida el nombre
> antes de empezar:** si después cambia, hay que agregar las direcciones nuevas aquí (lista del §4 de ese plan).

## A. Google (Google Cloud Console)
1. Entre a **console.cloud.google.com** con la cuenta de Google que administra la clínica.
2. Arriba, en el selector de proyectos, cree un proyecto nuevo y llámelo **Ecognia**.
3. Menú ☰ › **APIs y servicios** › **Pantalla de consentimiento de OAuth** (o «Google Auth Platform»):
   - Tipo de usuario: **Externo**. Si todo el personal usa Google Workspace de la clínica, elija **Interno**.
   - Nombre de la app: **Ecognia**. Correo de asistencia: el de la clínica. Logo: opcional.
   - Permisos (*scopes*): `openid`, `email` y `profile`. Son los básicos y no requieren revisión de Google.
   - Guarde y, si lo pide, **publique** la app (estado «En producción»).
4. Menú ☰ › **APIs y servicios** › **Credenciales** › **Crear credenciales** › **ID de cliente de OAuth**:
   - Tipo de aplicación: **Aplicación web**. Nombre: **Ecognia**.
   - **URI de redireccionamiento autorizados**: agregue `https://SU-DOMINIO/api/auth/google/callback`.
   - Toque **Crear**.
5. Google muestra el **ID de cliente** y el **Secreto del cliente**. Póngalos en el `.env` de la API del servidor:
   ```
   GOOGLE_CLIENT_ID=…
   GOOGLE_CLIENT_SECRET=…
   ```
6. Reinicie la API. El botón «Continuar con Google» aparece en el login.

## B. Microsoft (portal de Microsoft Entra)
1. Entre a **entra.microsoft.com** con una cuenta de administrador de Microsoft 365 de la clínica.
2. **Identidad** › **Aplicaciones** › **Registros de aplicaciones** › **Nuevo registro**:
   - Nombre: **Ecognia**.
   - Tipos de cuenta: **Solo las cuentas de este directorio organizativo** (un solo inquilino).
   - URI de redirección: plataforma **Web**, `https://SU-DOMINIO/api/auth/microsoft/callback`.
   - Toque **Registrar**.
3. En la página de la aplicación, copie:
   - **Id. de aplicación (cliente)**, que va en `MICROSOFT_CLIENT_ID`;
   - **Id. de directorio (inquilino)**, que va en `MICROSOFT_TENANT`.
4. **Certificados y secretos** › **Nuevo secreto de cliente**. Descripción: *Ecognia*. Vencimiento: 24 meses. Copie el
   **Valor** (no el «Id. del secreto»). Solo se muestra esta vez.
5. **Permisos de API**: deben estar `openid`, `email` y `profile` (Microsoft Graph, delegados). Si no aparecen,
   agréguelos y toque **Conceder consentimiento de administrador**.
6. Póngalos en el `.env` de la API del servidor:
   ```
   MICROSOFT_CLIENT_ID=…
   MICROSOFT_CLIENT_SECRET=…
   MICROSOFT_TENANT=…   (el Id. de directorio)
   ```
7. Reinicie la API. El botón «Continuar con Microsoft» aparece en el login.
8. La copia de los respaldos en OneDrive (res-2) usa esta misma app y no necesita otra dirección de retorno. El permiso
   `Files.ReadWrite.AppFolder` se acepta al tocar **Conectar OneDrive**; si la organización no deja aceptarlo, un
   administrador lo agrega en **Permisos de API** (Microsoft Graph, delegado) y concede el consentimiento.
9. **Anote en el calendario** cuándo vence el secreto. Antes de esa fecha se crea uno nuevo y se cambia en el `.env`.

## C. Cómo se usa después
- Una persona entra con Google o Microsoft solo si en Ecognia ya existe un usuario con **el mismo correo**. La primera
  vez su cuenta queda vinculada sola. Si su correo allá es otro, la vincula desde **Mi perfil › Mis datos › Vincular**.
- Quien no tiene cuenta ve el aviso y puede pedir acceso con «Solicitar acceso».
- Todo usuario con la verificación en dos pasos activa escribe además su código de Ecognia (SEG-L-011, Carlos 27-dic-2026; antes solo administradores, A3).
- Para quitar la entrada con Google o Microsoft: **Mi perfil › Mis datos › Desvincular**. Al desactivar a alguien en
  Ecognia, deja de poder entrar por cualquier vía.
