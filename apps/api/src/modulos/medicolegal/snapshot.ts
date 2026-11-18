import { ej, uno, type Cliente } from '@/lib/pg';
import { clinicaDl } from './opciones';
import { s, type R } from './comun';

/**
 * Texto que se firma (dlConstruirSnapshot / dlAsegurarSnapshot): la plantilla con los datos del paciente, del médico y de la
 * clínica, congelado en el momento de la firma. Los títulos que empiezan con número llevan class="doc-num" (barra de color).
 */
const esc = (v: unknown) => s(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
const textoPlano = (h: string) => h.replace(/<[^>]*>/g, '').replace(/&nbsp;| /g, ' ').replace(/&amp;/g, '&');
export function marcarTitulosNumerados(html: string) {
  if (!html || !/<h/i.test(html)) return html;
  return html.replace(/<h([1-6])((?:\s[^>]*)?)>([\s\S]*?)<\/h\1>/gi, (todo, nv: string, at: string, dentro: string) => {
    if (!/^\s*\d+\s*[.)]/.test(textoPlano(dentro)) || /\bdoc-num\b/.test(at)) return todo;
    const a = /\sclass\s*=\s*"([^"]*)"/i.test(at) ? at.replace(/(\sclass\s*=\s*")([^"]*)"/i, '$1$2 doc-num"') : `${at} class="doc-num"`;
    return `<h${nv}${a}>${dentro}</h${nv}>`;
  });
}

/** Médico que realiza (dlMedicoInfo): nombre sin título, CMD (o exequátur), firma, especialidad y sexo. */
export async function medicoInfo(id: number | null, c?: Cliente) {
  if (!id) return null;
  const r = await uno<R>(`SELECT m.id::int, trim(coalesce(m.nombre,'') || ' ' || coalesce(m.apellido,'')) AS nombre, coalesce(nullif(m.cmd,''), m.exequatur, '') AS cmd,
      m.firma, coalesce(e.nombre, '') AS esp, coalesce(m.sexo, '') AS sexo FROM clinico.medicos m LEFT JOIN clinico.especialidades e ON e.id = m.especialidad_id WHERE m.id = :id`, { id }, c);
  return r ? { id: Number(r.id), nombre: s(r.nombre), cmd: s(r.cmd), firma: (r.firma as string) || null, especialidad: s(r.esp), sexo: s(r.sexo) } : null;
}

/** row: contenido_html, nombre, apellido, cedula, pasaporte, fnac (AAAA-MM-DD), sexo, fecha (AAAA-MM-DD HH:MM:SS), procedimiento, medico_id. */
export async function construirSnapshot(row: R, c?: Cliente) {
  const cl = await clinicaDl(), med = await medicoInfo(Number(row.medico_id) || null, c);
  const f = s(row.fecha) || new Date().toISOString().slice(0, 19).replace('T', ' ');
  const fem = row.sexo === 'F', ced = s(row.cedula).trim() || s(row.pasaporte).trim(), proc = s(row.procedimiento).trim();
  let edad: number | string = '—';
  if (row.fnac) { const [a, m, d] = s(row.fnac).slice(0, 10).split('-').map(Number), [fa, fm, fd] = f.slice(0, 10).split('-').map(Number);
    edad = fa! - a! - (fm! < m! || (fm === m && fd! < d!) ? 1 : 0); }
  const rep: Record<string, string> = {
    '{{nombre}}': esc(`${s(row.nombre)} ${s(row.apellido)}`), '{{cedula}}': esc(ced || '—'), '{{edad}}': String(edad),
    '{{sexo}}': row.sexo === 'M' ? 'Masculino' : fem ? 'Femenino' : '—', '{{el_la}}': fem ? 'la' : 'el', '{{El_La}}': fem ? 'La' : 'El', '{{o_a}}': fem ? 'a' : 'o',
    '{{fecha}}': `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`, '{{hora}}': f.slice(11, 16),
    '{{medico}}': esc(med?.nombre || cl.director.nombre), '{{director}}': esc(cl.director.nombre), '{{director_cmd}}': esc(cl.director.cmd),
    '{{director_cargo}}': esc(cl.director.cargo), '{{clinica_redes}}': '', '{{procedimiento}}': esc(proc || '_______________'),
    '{{clinica}}': esc(cl.nombre), '{{clinica_comercial}}': esc(cl.comercial), '{{clinica_slogan}}': esc(cl.eslogan), '{{clinica_direccion}}': esc(cl.direccion),
    '{{clinica_telefono}}': esc(cl.telefono), '{{clinica_whatsapp}}': esc(cl.whatsapp), '{{clinica_rnc}}': esc(cl.rnc), '{{clinica_email}}': esc(cl.email),
    '{{clinica_web}}': esc(cl.web), '{{firma_paciente_img}}': '', '{{firma_medico_img}}': '', '{{director_firma_img}}': '', '{{sello_clinica_img}}': '', '{{logo_url}}': '',
  };
  return Object.entries(rep).reduce((t, [k, v]) => t.split(k).join(v), s(row.contenido_html));
}

/** Congela el texto si todavía no lo está (los documentos viejos lo tenían vacío) y devuelve el snapshot. */
export async function asegurarSnapshot(id: number, c?: Cliente) {
  const r = await uno<R>(`SELECT d.contenido_snapshot, d.procedimiento, d.medico_id, to_char(d.fecha_firma AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI:SS') AS fecha,
      p.nombre, p.apellido, p.cedula, p.pasaporte, p.fecha_nacimiento::text AS fnac, p.sexo, t.contenido_html
    FROM documentos.medico_legales d JOIN clinico.pacientes p ON p.id = d.paciente_id JOIN documentos.medico_legal_plantillas t ON t.id = d.template_id WHERE d.id = :id`, { id }, c);
  if (!r) return '';
  if (s(r.contenido_snapshot).trim()) return s(r.contenido_snapshot);
  const snap = await construirSnapshot(r, c);
  await ej(`UPDATE documentos.medico_legales SET contenido_snapshot = :t WHERE id = :id`, { id, t: snap }, c);
  return snap;
}
