import { anotar } from '@/lib/http';
import { CERT_FMT, ESQUEMAS_CFG, esSecreto, tienePermiso, type PermisoPedido, TEXTOS_EVAL, formatoCertValido, frasesNota, largoExpediente, prefijoCert, type CampoCfg, type DatosSeccionCfg, type TabEsquema } from '@ecovita/shared';
import { env } from '@/lib/env';
import { pg, sel, uno } from '@/lib/pg';
import { cfg, cfgBool, cfgTexto } from '../acceso/config';
import { siguienteNumero } from '../certificados/numero';
import { imgPara } from '../docmed/archivo';
import type { Peticion } from '../acceso/registro';
import { siguienteExpediente } from '../historia/comun';
import { err, exigirCfg, limpio, s, type Quien } from './comun';
import { ponerCfg, type FilaCfg } from './escribir';
import { ESPECIAL_SERVICIOS, extraInv, extraPacs } from './servicios';
import { extraHub } from './hub';
import { ajustesPdf } from '../ventas/pdf';

/**
 * Secciones de ajustes «sencillos» (ESQUEMAS_CFG): leer con sus valores por defecto y guardar validando como
 * configuracion-actions.php (guardar_hc, guardar_notaevolucion…). Las reglas propias de cada sección van en ESPECIAL.
 */
const TITULO: Record<TabEsquema, string> = { contactos: 'Contactos', metas: 'Metas del panel', sucursales: 'Sucursales y vendedores', hc: 'Historia Clínica', notaevolucion: 'Nota de Evolución', certificados: 'Certificados', evaluaciones: 'Evaluación Médica', legales: 'Documentos legales',
  inventario: 'Inventario', pacs: 'PACS', especialidades: 'Médicos y especialidades', seguridad: 'Seguridad', smtp: 'Correo SMTP', notificaciones: 'Notificaciones', perfil_tributario: 'Perfil tributario', comprobantes: 'Comprobantes', facturacion_electronica: 'Facturación electrónica', facturacion: 'Facturación', caja: 'Caja', compras: 'Compras', contabilidad: 'Contabilidad', ia: 'IA y APIs' };
const esTab = (t: string): t is TabEsquema => t in ESQUEMAS_CFG;

async function leerValor(k: string, c: CampoCfg): Promise<unknown> {
  const v = await cfg(k, undefined);
  if (v === undefined || v === null) return c.d;
  if (c.t === 'bool') return v === true || v === 1 || v === '1';
  if (c.t === 'int') { const n = Number(v); return Number.isFinite(n) ? Math.max(c.min, Math.min(c.max, Math.round(n))) : c.d; }
  if (c.t === 'txt') { const t = String(v); return c.ops && !c.ops.includes(t) ? c.d : c.vacioDef && !t.trim() ? c.d : t; }
  if (typeof v === 'string') { try { return JSON.parse(v); } catch { return c.d; } }
  return v;
}

export async function leerSeccion(q: Quien, tab: string): Promise<DatosSeccionCfg> {
  if (!esTab(tab)) throw err('Sección no reconocida.', 404, 'accion');
  exigirCfg(q, tab);
  const ajustes: Record<string, unknown> = {};
  const extra: Record<string, unknown> = {}, secretos: Record<string, boolean> = {};
  for (const [k, c] of Object.entries(ESQUEMAS_CFG[tab]) as [string, CampoCfg][]) {
    // Un secreto nunca viaja a la pantalla: solo si está guardado
    if (esSecreto(k)) { secretos[k] = String((await cfg(k, '')) ?? '').trim() !== ''; ajustes[k] = ''; continue; }
    ajustes[k] = await leerValor(k, c);
  }
  extra.secretos = secretos;
  if (tab === 'hc') extra.proximo = await siguienteExpediente(pg()).catch(() => '');
  if (tab === 'notaevolucion') extra.sugeridas = frasesNota(null);
  if (tab === 'certificados') Object.assign(extra, await extraCert());
  if (tab === 'evaluaciones') Object.assign(extra, await extraEval());
  if (tab === 'legales') Object.assign(extra, await extraDl());
  if (tab === 'pacs') Object.assign(extra, await extraPacs(q));
  if (tab === 'inventario') Object.assign(extra, await extraInv());
  if (tab === 'smtp' || tab === 'notificaciones') Object.assign(extra, await extraHub(tab));
  if (tab === 'compras' || tab === 'contabilidad') Object.assign(extra, {
    cuentas: await sel(`SELECT id::int AS id, coalesce(codigo, '') || ' — ' || nombre AS lbl FROM contabilidad.cuentas WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo' AND coalesce(permite_movimiento, true) ORDER BY codigo, nombre`),
    diarios: await sel(`SELECT id::int AS id, coalesce(codigo, '') || ' — ' || nombre AS lbl FROM contabilidad.diarios WHERE deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo' ORDER BY nombre`) });
  if (tab === 'facturacion') extra.pdf = await ajustesPdf();
  // ia-inf-1: qué módulos usan la IA (cada uno se enciende en su propia sección)
  if (tab === 'ia') extra.gasto = await (await import('../ia/uso')).gastoIa();
  if (tab === 'ia') extra.usos = { pacs: await cfgBool('pacs_ia_activa', true), evaluaciones: await cfgBool('eval_ia_activa', false), gasto: (await cfgTexto('gx_ia_activa', '1')) === '1', eco: await cfgBool('eco_ia_activa', false), chat: await (await import('../conversaciones/panel')).ajustesBandeja().then((b) => b.sugerir || b.resumir), servidor: !!env().ANTHROPIC_API_KEY };
  if (tab === 'perfil_tributario') Object.assign(extra, { rnc: await cfgTexto('clinic_rnc', ''), razon: (await cfgTexto('clinic_name', '')) || (await cfgTexto('clinic_nombre_com', '')) });
  const ultimo = await uno<{ fecha: string; por: string }>(`SELECT to_char(a.creado_en AT TIME ZONE 'America/Santo_Domingo', 'DD/MM/YYYY HH24:MI') AS fecha,
      coalesce((SELECT coalesce(nullif(x.nombre, ''), x.usuario) FROM seguridad.usuarios x WHERE x.id = a.usuario_id), '') AS por
    FROM sistema.auditoria a WHERE a.modulo = 'configuracion' AND a.accion = :a ORDER BY a.creado_en DESC LIMIT 1`, { a: `cfg:${tab}` }).catch(anotar('configuracion', null));
  return { ajustes, extra, ultimo: ultimo ?? null };
}

/** Pulso de Certificados (este año, vigentes, por vencer) y los datos de la hoja de ejemplo. */
async function extraCert() {
  const r = await uno<{ e: number; v: number; p: number }>(`SELECT count(*)::int AS e, count(*) FILTER (WHERE fecha_vencimiento >= current_date)::int AS v,
      count(*) FILTER (WHERE fecha_vencimiento BETWEEN current_date AND current_date + 15)::int AS p
    FROM documentos.certificados WHERE deleted_at IS NULL AND coalesce(estado, '') <> 'anulado'
      AND extract(year FROM fecha_emision AT TIME ZONE 'America/Santo_Domingo') = extract(year FROM now() AT TIME ZONE 'America/Santo_Domingo')`).catch(anotar('configuracion', null));
  return {
    proximo: await siguienteNumero().catch(() => ''), emitidos: r?.e ?? 0, vigentes: r?.v ?? 0, porVencer: r?.p ?? 0,
    clinica: (await cfgTexto('clinic_name', '')) || (await cfgTexto('clinic_nombre_com', 'Ecognia')), rnc: await cfgTexto('clinic_rnc', ''),
    telefono: await cfgTexto('clinic_phone', ''), direccion: await cfgTexto('clinic_address', ''), logo: (await imgPara(await cfgTexto('clinic_logo_path', ''))) || null,
  };
}

/** Pulso de Evaluación médica: este mes, hoy y sin firmar (borradores). */
async function extraEval() {
  const r = await uno<{ m: number; h: number; b: number }>(`SELECT
      count(*) FILTER (WHERE creado_en >= date_trunc('month', now() AT TIME ZONE 'America/Santo_Domingo') AT TIME ZONE 'America/Santo_Domingo')::int AS m,
      count(*) FILTER (WHERE (creado_en AT TIME ZONE 'America/Santo_Domingo')::date = (now() AT TIME ZONE 'America/Santo_Domingo')::date)::int AS h,
      count(*) FILTER (WHERE estado = 'borrador')::int AS b
    FROM clinico.evaluaciones WHERE deleted_at IS NULL AND coalesce(estado, '') <> 'anulado'`).catch(anotar('configuracion', null));
  return { mes: r?.m ?? 0, hoy: r?.h ?? 0, borradores: r?.b ?? 0, clinica: (await cfgTexto('clinic_name', '')) || 'Ecognia' };
}
/** Pulso de Documentos legales: firmados este mes, por firmar (y atrasados), revocados del año, plantillas y % en modo paciente. */
async function extraDl() {
  const pd = Math.max(1, Math.min(60, Number(await cfg('dl_pend_dias', 3)) || 3));
  const r = await uno<Record<string, number>>(`SELECT
      count(*) FILTER (WHERE estado = 'firmado' AND revocado_at IS NULL AND date_trunc('month', fecha_firma AT TIME ZONE 'America/Santo_Domingo') = date_trunc('month', now() AT TIME ZONE 'America/Santo_Domingo'))::int AS mes,
      count(*) FILTER (WHERE estado = 'pendiente')::int AS pend,
      count(*) FILTER (WHERE estado = 'pendiente' AND coalesce(creado_en, fecha_firma) < now() - make_interval(days => :pd))::int AS atr,
      count(*) FILTER (WHERE revocado_at IS NOT NULL AND extract(year FROM revocado_at) = extract(year FROM now()))::int AS rev,
      count(*) FILTER (WHERE estado = 'firmado' AND fecha_firma >= now() - interval '90 days')::int AS f90,
      count(*) FILTER (WHERE estado = 'firmado' AND modo_firma = 'paciente' AND fecha_firma >= now() - interval '90 days')::int AS k90,
      (SELECT count(*)::int FROM documentos.medico_legal_plantillas WHERE coalesce(activo, true) AND deleted_at IS NULL) AS tpl
    FROM documentos.medico_legales WHERE deleted_at IS NULL`, { pd }).catch(anotar('configuracion', null));
  return { ...(r ?? {}), clinica: (await cfgTexto('clinic_nombre_com', '')) || 'la clínica' };
}
/** Un texto igual al de siempre se guarda vacío: si el de siempre cambia, se usa el nuevo (guardar_evaluaciones). */
const textoEval = (k: keyof typeof TEXTOS_EVAL) => (v: unknown) => { const t = limpio(v, 2000); return t === TEXTOS_EVAL[k].trim() ? '' : t; };

/** Reglas propias (devuelven el valor ya limpio o lanzan el error del CRM). */
const correoOk = (v: unknown) => { const t = limpio(v, 255).toLowerCase(); if (t && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) throw err(`«${t}» no es un correo válido.`); return t; };
const ESPECIAL: Record<string, (v: unknown) => unknown> = {
  ...ESPECIAL_SERVICIOS,
  smtp_from_email: correoOk, smtp_admin_email: correoOk,
  // Esquema de recordatorios (guardarAvisos de la Agenda): 1 h a 30 días, máx. 8, claves únicas
  reminder_schedule: (v) => {
    const l = (Array.isArray(v) ? v : []).slice(0, 8).map((x: Record<string, unknown>, n) => ({ clave: (s(x.clave) || `r_${n + 1}`).replace(/[^\w-]/g, '').slice(0, 30), horas_antes: Number(x.horas_antes),
      etiqueta: limpio(x.etiqueta, 100), canal: ['email', 'whatsapp', 'sms'].includes(s(x.canal)) ? s(x.canal) : 'email', activo: x.activo ? 1 : 0 }));
    if (l.some((x) => !(x.horas_antes > 0 && x.horas_antes <= 720))) throw err('Cada recordatorio debe ser entre 1 hora y 30 días antes.');
    if (new Set(l.map((x) => x.clave)).size !== l.length) throw err('Hay dos recordatorios con la misma clave.');
    return l;
  },
  hc_expediente_formato: (v) => {
    let f = s(v).replace(/[^A-Za-z0-9\-_/.{}]/g, '');
    if (!/\{N{3,8}\}/.test(f)) f = 'HC-{YYYY}-{NNNNN}';
    const l = largoExpediente(f);
    if (l > 20) throw err(`El formato del expediente queda en ${l} caracteres; el máximo es 20.`);
    return f;
  },
  eval_texto_declaracion: textoEval('eval_texto_declaracion'), eval_texto_autorizacion: textoEval('eval_texto_autorizacion'),
  eval_texto_confidencial: textoEval('eval_texto_confidencial'),
  cert_prefijo: (v) => prefijoCert(s(v)),
  dl_pdf_color: (v) => (/^#[0-9a-f]{6}$/i.test(s(v)) ? s(v).toLowerCase() : '#0891b2'),
  // Un formato que no sirve se guarda como el de siempre (como certFormatoNumero al guardar)
  cert_formato_numero: (v) => formatoCertValido(s(v)) ?? CERT_FMT,
  hc_tipos_sangre_custom: (v) => {
    const l = (Array.isArray(v) ? v : s(v).split(/\r\n|\r|\n|,/)).map((x) => limpio(x, 15)).filter((x) => x && x.toLowerCase() !== 'desconocido');
    const u = [...new Set(l)];
    return u.length ? u : ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  },
  // Sección vacía = usar las sugeridas (no se guarda)
  notaevol_frases: (v) => {
    const o: Record<string, Record<string, string>> = {};
    for (const sec of ['subjetivo', 'objetivo', 'analisis', 'plan']) {
      const f = (v as Record<string, unknown> | null)?.[sec];
      if (f && typeof f === 'object') {
        const e = Object.entries(f as Record<string, unknown>).filter(([a, t]) => limpio(a, 40) && limpio(t, 500)).slice(0, 20).map(([a, t]) => [limpio(a, 40), limpio(t, 500)]);
        if (e.length) o[sec] = Object.fromEntries(e);
      }
    }
    return o;
  },
};

function fila(k: string, c: CampoCfg, v: unknown): FilaCfg {
  if (k in ESPECIAL) { const r = ESPECIAL[k]!(v); return { clave: k, valor: typeof r === 'string' ? r : JSON.stringify(r), tipo: typeof r === 'string' ? 'string' : 'json' }; }
  if (c.t === 'bool') return { clave: k, valor: v === true || v === 1 || v === '1' ? '1' : '0', tipo: 'bool' };
  if (c.t === 'int') {
    const n = Math.round(Number(v)), ok = Number.isFinite(n) ? Math.max(c.min, Math.min(c.max, n)) : c.d;
    return { clave: k, valor: String(c.ops && !c.ops.includes(ok) ? c.d : ok), tipo: 'int' };
  }
  if (c.t === 'txt') {
    let t = limpio(v, c.max);
    if (c.ops && !c.ops.includes(t)) t = c.d;
    if (c.vacioDef && !t) t = c.d;
    return { clave: k, valor: t, tipo: c.max > 255 ? 'text' : 'string' };
  }
  return { clave: k, valor: JSON.stringify(v ?? c.d), tipo: 'json' };
}

export async function guardarSeccion(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const tab = s(i.tab);
  if (!esTab(tab)) throw err('Sección no reconocida.', 404, 'accion');
  exigirCfg(q, tab);
  const esq = ESQUEMAS_CFG[tab] as Record<string, CampoCfg>, aj = (i.ajustes ?? {}) as Record<string, unknown>;
  // Un secreto vacío = conservar el que está (como la contraseña SMTP del CRM)
  // El modo de facturación (papel / electrónico) solo lo cambia el asistente, tras una verificación correcta (fin-5b)
  const filas = Object.entries(aj).filter(([k, v]) => k in esq && k !== 'ecf_modo' && !(esSecreto(k) && s(v).trim() === '')).map(([k, v]) => fila(k, esq[k]!, v));
  // JCE (docs/plan-jce.md): la dirección del servicio siempre por https; encenderla pide la dirección
  if (tab === 'contactos') {
    const url = s(aj.jce_url ?? '').trim();
    if (url && !/^https:\/\/[^\s]+$/i.test(url)) throw err('La dirección del servicio de la JCE debe empezar con https://');
    if (aj.jce_activo === true && !url && !(await cfgTexto('jce_url', '')).trim()) throw err('Para encender la consulta a la JCE escribe la dirección del servicio que te dé la JCE.');
  }
  // Retención de PACS: activarla pide también eliminar estudios, y queda a nombre de quien la activó (guardar_pacs)
  if (tab === 'pacs' && 'pacs_purga_activa' in aj) {
    const on = filas.find((f) => f.clave === 'pacs_purga_activa')?.valor === '1';
    if (on && !tienePermiso(q.claims.permisos, q.claims.rol, 'puede_eliminar_pacs' as PermisoPedido)) throw err('Para activar la retención automática necesitas también el permiso de eliminar estudios PACS.');
    if (on) filas.push({ clave: 'pacs_purga_responsable', valor: String(q.uid), tipo: 'int' });
  }
  // Compatibilidad con la clave anterior (guardar_seguridad del CRM)
  const dosFa = filas.find((f) => f.clave === 'seg_2fa_obligatorio');
  if (tab === 'seguridad' && dosFa) filas.push({ clave: 'require_2fa_superadmin', valor: dosFa.valor === 'ninguno' ? '0' : '1', tipo: 'bool' });
  const n = await ponerCfg(q, tab, filas, `${TITULO[tab]}: ${filas.length} ajuste(s)`, p);
  return { mensaje: n ? `Configuración de ${TITULO[tab]} guardada.` : 'No había cambios que guardar.' };
}
