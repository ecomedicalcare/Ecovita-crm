import type { EnviosHub, EstadoBrevo } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import { segLog, type Peticion } from '../acceso/registro';
import { cfgPuede, err, s, type Quien } from './comun';

/**
 * Communication Hub · hub-2 (configuracion-actions.php del CRM): el panel de envíos (obtener_whatsapp_log, ahora de
 * todos los canales y con los correos a empresas), «Verificar token» de WhatsApp (WATI getContacts) y el estado de
 * Brevo con su cuota diaria (ecm_brevo_estado). Los secretos nunca salen: solo se usan aquí, del lado del servidor.
 */
const exigir = (q: Quien) => { if (!cfgPuede(q, 'notificaciones')) throw err('No tienes permiso para ver las notificaciones.', 403, 'sin_permiso'); };
const CANALES = ['todos', 'email', 'whatsapp', 'sms'];

export async function enviosHub(q: Quien, sp: URLSearchParams): Promise<EnviosHub> {
  exigir(q);
  const canal = CANALES.includes(s(sp.get('canal'))) ? s(sp.get('canal')) : 'todos';
  const filtro = canal === 'todos' ? '' : canal === 'email' ? `AND lower(l.canal) IN ('email', 'correo')` : `AND lower(l.canal) = :canal`;
  const mes = `l.deleted_at IS NULL AND l.fecha_envio >= date_trunc('month', now() AT TIME ZONE 'America/Santo_Domingo')`;
  const malo = `lower(coalesce(l.estado, '')) IN ('error', 'fallido', 'failed')`;
  const st = await uno<{ total: number; ok: number; fallidos: number }>(`SELECT count(*)::int AS total, count(*) FILTER (WHERE NOT ${malo})::int AS ok,
    count(*) FILTER (WHERE ${malo})::int AS fallidos FROM sistema.notificaciones_log l WHERE ${mes} ${filtro}`, { canal });
  const filas = await sel<EnviosHub['filas'][number]>(`SELECT l.id::int AS id, to_char(l.fecha_envio AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS fecha,
      lower(coalesce(l.canal, '')) AS canal, coalesce(l.tipo, '') AS tipo, coalesce(l.telefono, '') AS telefono, coalesce(l.estado, '') AS estado,
      left(coalesce(l.mensaje_enviado, ''), 400) AS mensaje, left(coalesce(l.error_detalle, ''), 300) AS error, coalesce(c.nombre, '') AS paciente, coalesce(l.proveedor, '') AS proveedor
    FROM sistema.notificaciones_log l LEFT JOIN agenda.citas c ON c.id = l.cita_id
    WHERE l.deleted_at IS NULL ${filtro} ORDER BY l.fecha_envio DESC NULLS LAST, l.id DESC LIMIT 40`, { canal }).catch(() => []);
  const empresas = await sel<EnviosHub['empresas'][number]>(`SELECT to_char(e.creado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS fecha,
      coalesce(m.nombre_comercial, m.nombre, '—') AS empresa, coalesce(e.asunto, '') AS asunto, coalesce(e.ok, false) AS ok, coalesce(e.destinatarios, '') AS destinatarios
    FROM ocupacional.correos_enviados e LEFT JOIN ocupacional.empresas m ON m.id = e.empresa_id
    WHERE e.deleted_at IS NULL ORDER BY e.creado_en DESC NULLS LAST, e.id DESC LIMIT 12`).catch(() => []);
  return { stats: st ?? { total: 0, ok: 0, fallidos: 0 }, filas, empresas };
}

/** verificar_whatsapp_token: el token y el tenant de WATI responden (GET v1/getContacts). */
export async function verificarWhatsapp(q: Quien, p: Peticion) {
  exigir(q);
  const token = (await cfgTexto('whatsapp_api_token')).trim().replace(/^Bearer\s+/i, '');
  const crudo = await cfgTexto('whatsapp_phone_number_id'), tenant = (crudo.match(/(\d{4,})/) ?? [])[1] ?? crudo.trim();
  if (!token || !tenant) throw err('Guarda primero el Tenant ID y el Bearer Token.');
  let r: { ok: boolean; error?: string; detalle?: string };
  try {
    const res = await fetch(`https://live-mt-server.wati.io/${encodeURIComponent(tenant)}/api/v1/getContacts?pageSize=1&pageNumber=1`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }, signal: AbortSignal.timeout(10_000) });
    r = res.ok ? { ok: true, detalle: 'WATI aceptó el token: la cuenta está conectada.' }
      : { ok: false, error: res.status === 401 || res.status === 403 ? 'WATI rechazó el token. Cópialo de nuevo desde Wati › API Docs (sin la palabra «Bearer»).'
        : res.status === 404 ? 'Ese Tenant ID no existe en WATI. Revisa el número de la URL del endpoint.' : `WATI respondió con un error (HTTP ${res.status}).` };
  } catch { r = { ok: false, error: 'No se pudo conectar con WATI. Revisa la conexión del servidor e inténtalo de nuevo.' }; }
  await segLog('verificar_whatsapp', `Verificación del token de WhatsApp: ${r.ok ? 'OK' : 'falló'}`, q.uid, p);
  return r;
}

/** estado_brevo: solo aplica si el host SMTP es el de Brevo; la cuota del plan gratis es de 300 correos al día. */
export async function estadoBrevo(q: Quien): Promise<EstadoBrevo> {
  if (!cfgPuede(q, 'smtp')) throw err('Solo el superadministrador configura el correo SMTP.', 403, 'sin_permiso');
  if (!(await cfgTexto('smtp_host', '')).toLowerCase().includes('brevo')) return { aplica: false };
  const key = (await cfgTexto('brevo_api_key', '')).trim();
  if (!key) return { aplica: true, conectado: false, sin_key: true };
  try {
    const res = await fetch('https://api.brevo.com/v3/account', { headers: { Accept: 'application/json', 'api-key': key }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) return { aplica: true, conectado: false, error: res.status === 401 ? 'API Key inválida o revocada.' : `No se pudo conectar con Brevo (HTTP ${res.status}).` };
    const d = (await res.json()) as { email?: string; plan?: { type?: string; creditsType?: string; credits?: number }[] };
    // El plan de SMS también usa creditsType «sendLimit»: se excluye para no confundirlo con el de correo
    const plan = (d.plan ?? []).find((x) => x.creditsType === 'sendLimit' && x.type !== 'sms');
    if (!plan) return { aplica: true, conectado: true, sin_plan: true, email_cuenta: d.email ?? '' };
    const tipo = plan.type ?? 'free';
    return { aplica: true, conectado: true, plan_tipo: tipo, restantes: Number(plan.credits ?? 0), total: tipo === 'free' ? 300 : null, email_cuenta: d.email ?? '' };
  } catch { return { aplica: true, conectado: false, error: 'No se pudo conectar con Brevo. Inténtalo de nuevo en un momento.' }; }
}
