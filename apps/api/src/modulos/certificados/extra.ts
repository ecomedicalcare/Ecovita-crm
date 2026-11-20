import { sel, uno } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { DESDE, DIAS_POR_VENCER, JOIN_MED, TIPOS, err, exigir, filtros, idioma, log, puede, type Quien } from './comun';

/** CSV del filtro, estadísticas (dashboard), plantillas de texto y traducción con Google (certificados-actions.php). */
const celda = (v: unknown) => { const s = String(v ?? ''); return s && '=+-@\t\r'.includes(s[0]!) ? `'${s}` : s; };
const csv = (v: unknown) => { const s = celda(v); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export async function exportarCsv(f: Record<string, string | null>) {
  const { where, p } = filtros(f, true);
  const rows = await sel<Record<string, unknown>>(`SELECT c.numero_certificado, c.tipo_certificado, c.estado, to_char(c.fecha_emision, 'YYYY-MM-DD HH24:MI:SS') AS fe, c.fecha_vencimiento::text AS fv,
      c.dias_vigencia, trim(p.nombre || ' ' || coalesce(p.apellido, '')) AS paciente, p.cedula,
      coalesce(nullif(trim(coalesce(med.nombre,'') || ' ' || coalesce(med.apellido,'')), ''), au.nombre, '') AS medico,
      coalesce(emp.nombre_comercial, emp.nombre, '') AS empresa, c.motivo_anulacion, coalesce(c.destino_pais, '') AS destino,
      CASE WHEN c.apostilla_ruta IS NOT NULL THEN 'Apostillado' WHEN c.apostillar THEN 'Esperando el MIREX' ELSE '' END AS apostilla
    ${DESDE} ${JOIN_MED} LEFT JOIN ocupacional.empresas emp ON emp.id = c.empresa_id WHERE ${where} ORDER BY c.fecha_emision DESC LIMIT 5000`, p);
  const cab = ['Número', 'Tipo', 'Estado', 'Fecha emisión', 'Fecha vencimiento', 'Días vigencia', 'Paciente', 'Cédula', 'Médico', 'Empresa/Convenio', 'Motivo anulación', 'País de destino', 'Apostilla'];
  return `﻿${[cab, ...rows.map((r) => [r.numero_certificado, r.tipo_certificado, r.estado, r.fe, r.fv, r.dias_vigencia, r.paciente, r.cedula, r.medico, r.empresa, r.motivo_anulacion, r.destino, r.apostilla])]
    .map((l) => l.map(csv).join(',')).join('\r\n')}`;
}

/** IDs para el ZIP: selección o por estado (activo / vencido / anulado / todos), máximo 200. */
export async function idsZip(estado: string, ids: string) {
  const sel1 = ids.split(',').map(Number).filter((x) => x > 0).slice(0, 200);
  if (sel1.length) return sel<{ id: number }>(`SELECT id::int FROM documentos.certificados WHERE id IN (:ids) AND deleted_at IS NULL ORDER BY id DESC`, { ids: sel1 });
  const e = ['activo', 'vencido', 'anulado'].includes(estado) ? estado : estado === 'todos' ? '' : 'activo';
  return sel<{ id: number }>(`SELECT id::int FROM documentos.certificados c WHERE deleted_at IS NULL ${e === 'activo' ? `AND c.estado = 'activo' AND (c.fecha_vencimiento IS NULL OR c.fecha_vencimiento >= current_date)`
    : e === 'vencido' ? `AND (c.estado = 'vencido' OR (c.estado = 'activo' AND c.fecha_vencimiento < current_date))` : e ? `AND c.estado = :e` : ''} ORDER BY id DESC LIMIT 200`, { e });
}

export async function estadisticas(desde0: string, hasta0: string) {
  const ok = (f: string) => /^\d{4}-\d{2}-\d{2}$/.test(f);
  const hoy = new Date(), hace = new Date(hoy.getFullYear() - 1, hoy.getMonth(), hoy.getDate());
  const desde = ok(desde0) ? desde0 : hace.toISOString().slice(0, 10), hasta = ok(hasta0) ? hasta0 : hoy.toISOString().slice(0, 10);
  const R = `FROM documentos.certificados c WHERE c.deleted_at IS NULL AND c.fecha_emision::date BETWEEN :d AND :h`, P = { d: desde, h: hasta };
  const k = await uno<Record<string, number>>(`SELECT count(*)::int AS total, count(*) FILTER (WHERE c.estado = 'anulado')::int AS anulados, coalesce(round(avg(c.dias_vigencia), 1), 0)::float AS vig,
      count(*) FILTER (WHERE c.idioma_certificado IS DISTINCT FROM 'es' AND c.idioma_certificado IS NOT NULL)::int AS trad,
      count(*) FILTER (WHERE EXISTS (SELECT 1 FROM documentos.certificado_envios e WHERE e.certificado_id = c.id AND e.canal IN ('correo', 'email') AND e.ok))::int AS correo ${R}`, P);
  const total = k?.total ?? 0, pct = (n: number) => (total ? Math.round((n / total) * 1000) / 10 : 0);
  const B = 'FROM documentos.certificados c WHERE c.deleted_at IS NULL';
  return {
    desde, hasta, kpi_total: total, kpi_anulados: k?.anulados ?? 0, kpi_tasa_anulacion: pct(k?.anulados ?? 0), kpi_vigencia_prom: k?.vig ?? 0,
    kpi_por_vencer: Number((await uno<{ n: number }>(`SELECT count(*)::int AS n ${B} AND c.estado = 'activo' AND c.fecha_vencimiento BETWEEN current_date AND current_date + ${DIAS_POR_VENCER}`))?.n ?? 0),
    kpi_vencidos: Number((await uno<{ n: number }>(`SELECT count(*)::int AS n ${B} AND (c.estado = 'vencido' OR (c.estado = 'activo' AND c.fecha_vencimiento < current_date))`))?.n ?? 0),
    kpi_enviados_correo: k?.correo ?? 0, kpi_pct_enviados: pct(k?.correo ?? 0), kpi_traducidos: k?.trad ?? 0, kpi_pct_traducidos: pct(k?.trad ?? 0),
    por_idioma: await sel(`SELECT coalesce(c.idioma_certificado, 'es') AS idioma, count(*)::int AS n ${R} GROUP BY 1 ORDER BY n DESC`, P),
    por_tipo: await sel(`SELECT c.tipo_certificado AS tipo, count(*)::int AS n ${R} GROUP BY 1 ORDER BY n DESC`, P),
    por_mes: await sel(`SELECT to_char(c.fecha_emision, 'YYYY-MM') AS ym, count(*)::int AS n ${R} GROUP BY 1 ORDER BY 1`, P),
    top_medicos: await sel(`SELECT coalesce(nullif(trim(coalesce(med.nombre,'') || ' ' || coalesce(med.apellido,'')), ''), au.nombre, '—') AS medico, count(*)::int AS n
      FROM documentos.certificados c ${JOIN_MED} WHERE c.deleted_at IS NULL AND c.fecha_emision::date BETWEEN :d AND :h GROUP BY 1 ORDER BY n DESC LIMIT 3`, P),
    dias_por_vencer: DIAS_POR_VENCER,
  };
}

const NOMBRES: Record<string, string> = { escolar: 'Plantilla Escolar', academico: 'Plantilla Académico', laboral: 'Plantilla Laboral', viaje: 'Plantilla Viaje',
  aptitud_fisica: 'Plantilla Aptitud Física', buena_salud: 'Plantilla Buena Salud' };
export async function guardarPlantilla(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puede(q, 'puede_editar_certificados'));
  const tipo = String(i.tipo ?? ''), contenido = String(i.contenido_base ?? '').trim(), idi = idioma(i.idioma);
  if (!TIPOS.includes(tipo as (typeof TIPOS)[number])) throw err('Tipo de certificado inválido.');
  if (!contenido) throw err('El contenido de la plantilla no puede estar vacío.');
  if (contenido.length > 5000) throw err('El contenido supera el límite de 5000 caracteres.');
  const nombre = `${NOMBRES[tipo]}${idi === 'en' ? ' (English)' : ''}`;
  const ex = await uno<{ id: number }>(`SELECT id::int FROM documentos.certificado_plantillas WHERE tipo_certificado = :t AND coalesce(idioma, 'es') = :i AND coalesce(activo, true) AND deleted_at IS NULL ORDER BY id DESC LIMIT 1`, { t: tipo, i: idi });
  if (ex) await sel(`UPDATE documentos.certificado_plantillas SET contenido_base = :c, nombre = :n, activo = true, actualizado_en = now() WHERE id = :id RETURNING id`, { c: contenido, n: nombre, id: ex.id });
  else await sel(`INSERT INTO documentos.certificado_plantillas (tipo_certificado, idioma, nombre, contenido_base, activo, creado_en, actualizado_en) VALUES (:t, :i, :n, :c, true, now(), now()) RETURNING id`, { t: tipo, i: idi, n: nombre, c: contenido });
  await log(q, 'guardar_plantilla', `Plantilla '${tipo}' (${idi}) actualizada por usuario ${q.uid}`, p);
  return { ok: true, msg: `Plantilla '${tipo}' guardada correctamente.`, contenido, tipo, idioma: idi };
}

/** Plantillas activas (la más reciente por tipo e idioma) con su fecha, para la página de Plantillas. */
export async function plantillas() {
  return sel(`SELECT DISTINCT ON (tipo_certificado, coalesce(idioma, 'es')) tipo_certificado AS tipo, coalesce(idioma, 'es') AS idioma, contenido_base AS contenido,
      coalesce(actualizado_en, creado_en)::text AS fecha FROM documentos.certificado_plantillas WHERE coalesce(activo, true) AND deleted_at IS NULL
    ORDER BY tipo_certificado, coalesce(idioma, 'es'), id DESC`);
}

/** Propuesta de traducción con Google Translate (nunca guarda). */
export async function traducir(q: Quien, i: Record<string, unknown>) {
  exigir(puede(q, 'puede_editar_certificados'));
  const texto = String(i.texto ?? '').trim(), o = idioma(i.idioma_origen), d = idioma(i.idioma_destino ?? 'en');
  if (!texto) throw err('No hay texto para traducir.');
  if (o === d) throw err('El idioma de origen y destino son el mismo.');
  if (texto.length > 5000) throw err('El texto supera el límite de 5000 caracteres.');
  const key = (await cfgTexto('google_translate_api_key', '')).trim();
  if (!key) throw err('No hay una API key de Google Translate configurada. Ve a Configuración → Certificados para agregarla.');
  try {
    const r = await fetch(`https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(key)}`, { method: 'POST', signal: AbortSignal.timeout(15_000),
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q: texto, source: o, target: d, format: 'text' }) });
    const j = (await r.json().catch(() => ({}))) as { data?: { translations?: { translatedText?: string }[] } };
    const t = j.data?.translations?.[0]?.translatedText;
    if (!r.ok || !t) throw new Error('sin traducción');
    return { ok: true, msg: 'Traducción generada — revísala antes de guardar.', traducido: t };
  } catch { throw err('No se pudo traducir el texto (falló la llamada a Google Translate). Puedes escribirlo manualmente.', 502, 'traduccion'); }
}
