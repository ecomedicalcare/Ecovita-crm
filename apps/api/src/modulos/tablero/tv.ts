import { randomBytes, timingSafeEqual } from 'node:crypto';
import { PERMISOS, tarjetasDe, type DatosDash, type TarjetaPanel } from '@ecovita/shared';
import { ej } from '@/lib/pg';
import { cfgTexto, recargarConfig } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { puede, type Quien } from '../agenda/comun';
import { registrarLog } from '../perfil/registro';
import { datosDash } from './datos';
import { diaClinica } from './dia';

/**
 * Modo reunión o TV del panel (dash-6, decisión 10 de Carlos: enlace de solo lectura que VENCE). Como la Pantalla TV de la
 * Agenda, la clave vive en sistema.configuracion (dash_tv_token + dash_tv_vence). Lo que muestra:
 * - sin nombres de pacientes ni montos (puede estar en una sala con pacientes): se quitan las próximas citas, el riesgo,
 *   el bloque de Dinero y cualquier KPI en dinero;
 * - solo Agenda, alertas y los módulos clínicos y operativos.
 * Crear o quitar el enlace pide «Configurar sistema» y queda en la bitácora.
 */
const MODULOS_TV = ['pacs', 'certificados', 'evaluacion', 'notas', 'historia', 'inventario', 'tareas', 'pacientes'];

export async function enlaceValido(t: string | null): Promise<boolean> {
  const g = (await cfgTexto('dash_tv_token', '')).trim(), vence = Date.parse(await cfgTexto('dash_tv_vence', ''));
  if (!g || !t || !Number.isFinite(vence) || vence < Date.now()) return false;
  const a = Buffer.from(g), b = Buffer.from(t);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function estadoEnlace() {
  const token = (await cfgTexto('dash_tv_token', '')).trim(), vence = await cfgTexto('dash_tv_vence', '');
  return Number.isFinite(Date.parse(vence)) && Date.parse(vence) > Date.now() && token ? { token, vence } : null;
}

const poner = (clave: string, v: string, u: number) => ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en, actualizado_por)
  VALUES (:k, :v, 'string', 'dashboard_tv', now(), :u) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now(), actualizado_por = :u`, { k: clave, v, u });

export async function crearEnlace(uid: number, horas0: unknown, p: Peticion) {
  const horas = Math.max(1, Math.min(168, Math.round(Number(horas0)) || 12)), token = randomBytes(18).toString('hex');
  const vence = new Date(Date.now() + horas * 3_600_000).toISOString();
  await poner('dash_tv_token', token, uid); await poner('dash_tv_vence', vence, uid); recargarConfig();
  await registrarLog(uid, 'dashboard_tv', 'dashboard', `Creó el enlace del panel en modo TV (vence en ${horas} h)`, p);
  return { token, vence };
}
export async function quitarEnlace(uid: number, p: Peticion) {
  await poner('dash_tv_token', '', uid); await poner('dash_tv_vence', '', uid); recargarConfig();
  await registrarLog(uid, 'dashboard_tv_quitar', 'dashboard', 'Quitó el enlace del panel en modo TV', p);
  return { ok: true };
}

/** Datos para la pantalla: los del panel general del 30 días, sin nombres ni montos. El enlace de TV enseña todas las
 * tarjetas; el modo reunión, solo las otorgadas a quien lo abre y dentro de sus permisos (con-6). */
export async function datosTv(solo: readonly TarjetaPanel[] = tarjetasDe('general').map((t) => t.id), quien?: Quien): Promise<DatosDash> {
  const permisos = PERMISOS.filter((x) => ['puede_ver_dashboard', 'puede_ver_citas', 'puede_ver_graficos', 'puede_ver_pacs', 'puede_ver_certificados',
    'puede_ver_evaluaciones', 'puede_ver_historia_clinica', 'puede_ver_inventario', 'puede_ver_pacientes'].includes(x) && (!quien || puede(quien, x)));
  const [{ datos: d }, dia] = await Promise.all([
    datosDash({ uid: 0, claims: { rol: 'tv', permisos } } as never, new URLSearchParams('rango=30d&vista=general'), solo),
    // El día en la clínica (1-ene-2027): sala de espera y citas por hora, sin nombres ni montos
    permisos.includes('puede_ver_citas') ? diaClinica().catch(() => null) : Promise.resolve(null),
  ]);
  d.dia = dia;
  if (d.agenda?.ok) d.agenda = { ...d.agenda, d: { ...d.agenda.d, proximas: [], riesgo: [] } };
  d.finanzas = null; d.ecf = null;
  if (d.modulos?.ok) d.modulos = { ...d.modulos, d: d.modulos.d.filter((m) => MODULOS_TV.includes(m.id)).map((m) => ({ ...m, kpis: m.kpis.filter((k) => k.fmt !== 'money') })) };
  d.kpis = Object.fromEntries(Object.entries(d.kpis).filter(([, k]) => k.fmt !== 'money'));
  d.hallazgos = []; delete d.diagnostico;
  d.metas = { ...d.metas, ingreso_mes: null };
  return d;
}
