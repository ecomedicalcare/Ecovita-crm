import { z } from 'zod';

const esquema = z.object({
  // MySQL del CRM PHP: solo lo lee /migracion (copia hasta el corte). Opcional: la API arranca sin él (des, 1-dic-2026)
  DB_HOST: z.string().default(''),
  DB_PORT: z.coerce.number().int().default(3306),
  DB_NAME: z.string().default(''),
  DB_USER: z.string().default(''),
  DB_PASSWORD: z.string().default(''),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET debe tener al menos 32 caracteres'),
  /** SEG-AG-008: clave propia del enlace «Mi cita»; vacía = la de JWT_ACCESS_SECRET (los enlaces ya enviados siguen valiendo). */
  MI_CITA_SECRET: z.string().default(''),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET debe tener al menos 32 caracteres'),
  /** N2-07: el secreto viejo mientras se cambia; se acepta al leer y se borra a los días (docs/rotacion-claves.md). */
  JWT_ACCESS_SECRET_ANTERIOR: z.string().default(''),
  JWT_REFRESH_SECRET_ANTERIOR: z.string().default(''),
  MI_CITA_SECRET_ANTERIOR: z.string().default(''),
  JWT_ACCESS_TTL: z.coerce.number().int().default(900),
  JWT_REFRESH_TTL: z.coerce.number().int().default(604800),
  JWT_ISSUER: z.string().default('ecovita-api'),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  /** Dirección pública de Ecovita (enlaces de los correos; nunca se usa el encabezado Host). */
  APP_URL: z.string().default(''),
  // Carpeta privada de los archivos clínicos que sube Ecognia (fuera de la web pública). Vacía = ./archivos-privados
  ARCHIVOS_DIR: z.string().default(''),
  // Clave de la IA externa opcional; si está, manda sobre la guardada en Configuraciones (como ANTHROPIC_API_KEY del CRM)
  ANTHROPIC_API_KEY: z.string().default(''),
  /** eco-9: dirección de ElevenLabs; solo las pruebas la cambian, para hablar con un proveedor de mentira. */
  ELEVENLABS_BASE_URL: z.string().url().default('https://api.elevenlabs.io'),
  /** Lista de contraseñas filtradas (Have I Been Pwned). Vacía = no se consulta; las pruebas la vacían. */
  CLAVES_FILTRADAS_URL: z.string().default('https://api.pwnedpasswords.com'),
  /** eco-8b: direcciones de Meta (WhatsApp y Messenger, e Instagram); solo las pruebas las cambian. */
  META_GRAPH_URL: z.string().url().default('https://graph.facebook.com'),
  META_INSTAGRAM_URL: z.string().url().default('https://graph.instagram.com'),
  /** Verificación humana del login (config.php del CRM): Turnstile si tiene sus dos claves; si no, reCAPTCHA; si no, ninguna. */
  TURNSTILE_SITE_KEY: z.string().default(''),
  TURNSTILE_SECRET_KEY: z.string().default(''),
  RECAPTCHA_SITE_KEY: z.string().default(''),
  RECAPTCHA_SECRET_KEY: z.string().default(''),
  /** Seguridad S5 (8-dic-2026): clave para cifrar en la base el secreto de la verificación en dos pasos (AES-256-GCM).
   * Vacía = se guarda como antes. Una vez puesta, no se cambia ni se borra: los secretos cifrados dejarían de leerse. */
  DOSFA_CLAVE: z.string().refine((v) => v === '' || v.length >= 32, 'DOSFA_CLAVE debe tener al menos 32 caracteres').default(''),
  /** acc-2/acc-3 (docs/plan-acceso.md): entrar con Google y con Microsoft (OpenID Connect). Sin el par de claves, el
   * botón no aparece. MICROSOFT_TENANT = id del inquilino de la clínica (solo sus cuentas); con «organizations» entra
   * cualquier cuenta de trabajo, pero solo si ya se vinculó desde Mi perfil (no se une por correo). */
  GOOGLE_CLIENT_ID: z.string().default(''),
  GOOGLE_CLIENT_SECRET: z.string().default(''),
  MICROSOFT_CLIENT_ID: z.string().default(''),
  MICROSOFT_CLIENT_SECRET: z.string().default(''),
  /** Direcciones de Microsoft para lo que se habla de servidor a servidor. Solo las pruebas las cambian. */
  MICROSOFT_LOGIN_URL: z.string().url().default('https://login.microsoftonline.com'),
  GRAPH_BASE_URL: z.string().url().default('https://graph.microsoft.com/v1.0'),
  MICROSOFT_TENANT: z.string().regex(/^[A-Za-z0-9.-]*$/).default('organizations'),
  /** Reservas desde la página web: dominios que pueden enviarlas (separados por coma) y página de «gracias» (SUCCESS_URL). */
  WEB_RESERVA_ORIGENES: z.string().default(''),
  WEB_RESERVA_EXITO: z.string().default(''),
  /** Respaldo del SMTP si Configuración › Correo no lo tiene (MAIL_* de config.php). */
  MAIL_HOST: z.string().default(''),
  MAIL_PORT: z.coerce.number().int().default(587),
  MAIL_ENCRYPTION: z.string().default('tls'),
  MAIL_USERNAME: z.string().default(''),
  MAIL_PASSWORD: z.string().default(''),
  MAIL_FROM_EMAIL: z.string().default(''),
  MAIL_FROM_NAME: z.string().default(''),
  /** Clave de las tareas programadas (recordatorios, resumen y cierre automático): vacía = la ruta /api/cron/* no responde. */
  CRON_SECRET: z.string().default(''),
  // fin-5b: cifra el certificado del e-CF y las claves del proveedor (32+ caracteres al azar; si se cambia, hay que volver a subirlos)
  ECF_CLAVE_CIFRADO: z.string().default(''),
  /** PostgreSQL de Ecognia (docs/postgres/plan.md). Vacío = todavía no configurado (la pantalla Migración lo avisa). */
  PGHOST: z.string().default(''),
  PGPORT: z.coerce.number().int().default(5432),
  PGDATABASE: z.string().default(''),
  PGUSER: z.string().default(''),
  PGPASSWORD: z.string().default(''),
  PGSSL: z.string().default('false').transform((v) => v === 'true'),
  // Auditoría 2026-11: certificado del servidor de la base (ruta a un .pem) para comprobar que es el verdadero; tamaño del
  // pool por proceso y tope de cada consulta (ms) para que una lenta no deje a todos esperando.
  PGSSL_CA: z.string().default(''),
  // LAT-002 (auditoría 27-dic-2026): con 4 conexiones la Agenda (8 peticiones a la vez) ya hacía esperar a todos; 10 por
  // proceso. Si PgBouncer de SmarterASP admite menos, se baja con PG_POOL_MAX en .env.production.
  PG_POOL_MAX: z.coerce.number().int().min(1).max(30).default(10),
  PG_QUERY_TIMEOUT_MS: z.coerce.number().int().min(1000).max(600_000).default(120_000),
  FORZAR_HTTPS: z.string().default('false'),
  /**
   * pacs-d6 · visor avanzado en la nube. VISOR_URL: la dirección del servidor (https://visor.…, sin barra al final);
   * vacía = el botón «Abrir en visor avanzado» avisa que falta configurarlo. VISOR_CLAVE_SERVICIO: la clave larga con la
   * que ese servidor le pregunta a Ecognia si una clave vale (la misma en su .env; 32+ caracteres al azar).
   */
  // http solo para probar en el mismo equipo (tools/pacs-nube/prueba)
  VISOR_URL: z.string().regex(/^(https:\/\/[a-z0-9.-]+(:\d+)?|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)?$/i, 'VISOR_URL debe empezar con https:// y no llevar barra al final').default(''),
  VISOR_CLAVE_SERVICIO: z.string().default(''),
  ALERTA_ERRORES_A: z.string().default(''),
  /**
   * SameSite de la cookie del refresh (auditoría H-09). Web y API en el mismo sitio (como hoy): «strict», así otra web no
   * puede hacer que el navegador la envíe. Solo si algún día viven en dominios distintos: «none» (exige COOKIE_SECURE).
   */
  COOKIE_SAMESITE: z.enum(['strict', 'lax', 'none']).default('strict'),
  COOKIE_SECURE: z
    .string()
    .default('false')
    .transform((v) => v === 'true'),
});

export type Env = z.infer<typeof esquema>;

let cache: Env | undefined;

/** Lee y valida las variables de entorno la primera vez que se piden (no en el build). */
export function env(): Env {
  if (!cache) {
    const r = esquema.safeParse(process.env);
    if (!r.success) {
      const faltan = r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      throw new Error(`Variables de entorno inválidas: ${faltan}`);
    }
    cache = r.data;
    // SEG-C-012 / SEG-L-014: en producción, sin APP_URL https los enlaces de los correos salen mal y sin COOKIE_SECURE
    // la cookie de la sesión depende de que la petición llegue por https (sesion.ts lo detecta). Se avisa en el registro.
    if (process.env.NODE_ENV === 'production' && process.env.NEXT_PHASE !== 'phase-production-build') {
      if (!cache.APP_URL.startsWith('https://')) console.warn('[env] APP_URL debería ser la dirección https de Ecognia.');
      if (!cache.COOKIE_SECURE) console.warn('[env] COOKIE_SECURE=true falta: la cookie de sesión se marca Secure solo si la petición llega por https.');
    }
  }
  return cache;
}
