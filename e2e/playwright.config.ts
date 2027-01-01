/**
 * A1 (docs/plan-pruebas.md): pruebas de punta a punta de los 5 flujos críticos contra una base PostgreSQL FICTICIA.
 * Antes: bash e2e/preparar-base.sh (la borra y la recrea) y npm run build. Correr: npm run e2e.
 * Levanta la API compilada (4000), la web compilada con su proxy /api (5173) y el simulador de la DGII (4500).
 */
import { defineConfig } from '@playwright/test';

const env = {
  PGHOST: '127.0.0.1', PGPORT: '5432', PGUSER: 'eco', PGPASSWORD: 'eco', PGDATABASE: 'e2e',
  DB_HOST: '127.0.0.1', DB_NAME: 'no_se_usa', DB_USER: 'no_se_usa', DB_PASSWORD: '',
  SALIDA_LOCAL: '1', // el simulador de la DGII corre en 127.0.0.1
  JWT_ACCESS_SECRET: 'e2e-acceso-ficticio-solo-para-pruebas-0123456789', JWT_REFRESH_SECRET: 'e2e-renovacion-ficticia-solo-para-pruebas-012345',
  COOKIE_SECURE: 'false', CORS_ORIGINS: 'http://localhost:5173', APP_URL: 'http://localhost:5173', NEXT_TELEMETRY_DISABLED: '1',
  // acc-2/acc-3: claves ficticias para que aparezcan los botones y se pruebe la ida (nunca llegan a Google ni a Microsoft)
  GOOGLE_CLIENT_ID: 'e2e-google-ficticio', GOOGLE_CLIENT_SECRET: 'e2e-ficticio', MICROSOFT_CLIENT_ID: 'e2e-microsoft-ficticio',
  MICROSOFT_CLIENT_SECRET: 'e2e-ficticio', MICROSOFT_TENANT: '00000000-0000-0000-0000-0000000000e2',
  // ui-marco-1 (R2): sin claves del captcha la reserva avisa desde el paso 1; las pruebas de los pasos lo saltan (enviar sigue bloqueado)
  E2E_RESERVA_PASOS: '1',
};
for (const [k, v] of Object.entries(env)) process.env[k] ??= v;
// eco-7: la IA de pago habla SIEMPRE con el proveedor de mentira que abre el flujo 62, aunque el equipo traiga otra dirección
process.env.ANTHROPIC_BASE_URL = 'http://127.0.0.1:4600';
// eco-9: ElevenLabs también es de mentira (flujo 64)
process.env.ELEVENLABS_BASE_URL = 'http://127.0.0.1:4700';
// eco-8b: WhatsApp, Instagram y Messenger de mentira (flujo 65)
process.env.META_GRAPH_URL = 'http://127.0.0.1:4800';
process.env.META_INSTAGRAM_URL = 'http://127.0.0.1:4800';
// res-2: el permiso de Microsoft (de servidor a servidor) y OneDrive, de mentira (flujo 78)
process.env.MICROSOFT_LOGIN_URL = 'http://127.0.0.1:4900';
process.env.GRAPH_BASE_URL = 'http://127.0.0.1:4900';
// N1-04: las contraseñas ficticias no se comparan con la lista de filtradas de internet
process.env.CLAVES_FILTRADAS_URL = '';
const deEnv = Object.fromEntries([...Object.keys(env), 'ANTHROPIC_BASE_URL', 'ELEVENLABS_BASE_URL', 'META_GRAPH_URL', 'META_INSTAGRAM_URL', 'MICROSOFT_LOGIN_URL', 'GRAPH_BASE_URL', 'CLAVES_FILTRADAS_URL'].map((k) => [k, process.env[k]!]));

export default defineConfig({
  testDir: './flujos',
  // Los flujos comparten la base y el turno de caja del usuario de prueba: van en orden, de uno en uno
  fullyParallel: false, workers: 1, retries: 0, timeout: 60_000,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: { baseURL: 'http://localhost:5173', trace: 'off', screenshot: 'only-on-failure', locale: 'es-DO', timezoneId: 'America/Santo_Domingo' },
  outputDir: '../test-results/e2e',
  webServer: [
    { command: 'node server.js', cwd: '../apps/api', url: 'http://localhost:4000/api/health', env: deEnv, timeout: 60_000, reuseExistingServer: !process.env.CI },
    { command: 'npx vite preview --port 5173 --strictPort', cwd: '../apps/web', url: 'http://localhost:5173/login', timeout: 60_000, reuseExistingServer: !process.env.CI },
    { command: 'node tools/simulador-dgii.mjs 4500', cwd: '..', url: 'http://127.0.0.1:4500/api/estatusservicios/obtenerestatus', timeout: 30_000, reuseExistingServer: !process.env.CI },
  ],
});
