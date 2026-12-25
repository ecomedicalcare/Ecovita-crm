import { DIAS_CLAVE, TEXTO_CLINICO, claveVisible, rutaPortal, type DocVisita, type OrigenTicket, type TicketAcceso, type TicketOmitido } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { uno } from '@/lib/pg';
import { mascaraDoc } from '@/lib/validacion';
import type { Peticion } from '../acceso/registro';
import { textoModal } from '../correos-motor/modal';
import { baseUrl, imCfg } from '../docmed/envio';
import { centroRecibo, cfgRecibo } from '../docmed/recibo';
import { hoyRd } from '../docmed/util';
import { registrarLog } from '../perfil/registro';
import { generarClave, huellaClave } from './clave';
import { anclaDe, docsVisita, facturaClinica, visitaDe, type Ancla } from './visita';

/**
 * qr-2a (V2, V5; Carlos, 18-dic-2026): el ticket de acceso de la visita. Cada impresión genera una clave nueva (la
 * anterior deja de servir), la guarda solo como huella con su vencimiento de 90 días y queda en la bitácora. Lleva los
 * documentos de la visita, el QR al portal con la clave y, si hay estudio de imágenes, su número en código de barras.
 */
type Quien = { uid: number };
type Pac = { nombre: string; apellido: string | null; cedula: string | null; pasaporte: string | null; edad: number | null; menor: boolean; codigo: string | null; tel: string | null };

// Los textos que traía el recibo de una sola indicación; en el ticket de la visita se cambian por los nuevos
const TITULO_VIEJO = 'Comprobante de indicación médica', MENSAJE_VIEJO = 'Escanee el código para descargar o verificar su documento.';
const rellenar = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m);
const dmy = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;

async function paciente(id: number) {
  return uno<Pac>(`SELECT nombre, apellido, cedula, pasaporte, CASE WHEN fecha_nacimiento IS NULL THEN NULL ELSE date_part('year', age(fecha_nacimiento))::int END AS edad,
    coalesce(es_menor, false) AS menor, codigo, coalesce(nullif(telefono, ''), telefono2) AS tel FROM clinico.pacientes WHERE id = :id AND deleted_at IS NULL`, { id });
}
async function medicoCita(cita: number | null) {
  if (!cita) return '';
  const m = await uno<{ n: string | null; sexo: string | null }>(`SELECT nullif(trim(coalesce(m.nombre, '') || ' ' || coalesce(m.apellido, '')), '') AS n, m.sexo
    FROM agenda.citas c JOIN clinico.medicos m ON m.id = c.medico_id WHERE c.id = :c`, { c: cita });
  return m?.n ? `${m.sexo === 'F' ? 'Dra.' : 'Dr.'} ${m.n}` : '';
}

/** Arma el ticket con la clave en claro (solo existe en esta respuesta). */
async function armar(numero: string, a: Ancla, docs: DocVisita[], clave: string, vence: string, origen: string, usuario: string, p: Pac): Promise<TicketAcceso> {
  const [centro, cfg] = await Promise.all([centroRecibo(), cfgRecibo()]);
  if (!cfg.titulo || cfg.titulo === TITULO_VIEJO) cfg.titulo = 'Ticket de acceso';
  if (cfg.mensaje === MENSAJE_VIEJO) cfg.mensaje = 'Escanee el código para ver y descargar sus documentos.';
  const base = baseUrl(origen), url = `${base}${rutaPortal(numero, clave)}`, visible = claveVisible(clave);
  const primer = p.nombre.trim().split(/\s+/)[0] ?? '', nombre = `${p.nombre} ${p.apellido ?? ''}`.trim();
  const vars = { nombre: primer, paciente: nombre, visita: numero, clave: visible, vence: dmy(vence), enlace: url, clinica: centro.nombre };
  const wa = (await textoModal('portal_acceso', vars).catch(() => null))?.whatsapp || rellenar(TEXTO_CLINICO.portal_acceso.whatsapp, vars);
  const doc = p.cedula ? ['Cédula', p.cedula] : p.pasaporte ? ['Pasaporte', p.pasaporte] : ['Documento', ''];
  return {
    numero, titulo: 'Visita', fecha: a.dia, vence, estado: 'VIGENTE', medico: await medicoCita(a.cita), codigo: visible, qr: url,
    grupo: docs.map((d) => ({ numero: d.numero, titulo: d.titulo })),
    // El ticket lo lleva el paciente, pero se puede perder: el documento va enmascarado
    paciente: { nombre, doc: [doc[0]!, mascaraDoc(doc[1]!) || '—'], edad: p.edad, menor: p.menor, tutor: null, codigo: p.codigo ?? '' },
    centro, cfg, usuario,
    acceso: { visita: numero, clave: visible, url, portal: `${base}/portal`, docs: docs.map(({ tipo, titulo, numero, estado }) => ({ tipo, titulo, numero, estado })), barras: docs.find((d) => d.tipo === 'pacs')?.numero ?? null,
      whatsapp: p.tel ? { telefono: p.tel, texto: wa } : null },
  };
}

/**
 * POST /api/visitas/ticket: el ticket de la visita del documento, la cita o la factura, con una clave nueva.
 * qr-3 (Carlos 23-dic-2026): `auto` es el que sale solo al cobrar; si no corresponde, no imprime y dice por qué. A mano,
 * si la visita ya tiene ticket hay que confirmar (`reimprimir`): la clave nueva anula la del papel que tiene el paciente.
 */
export async function emitirTicket(q: Quien, origen: OrigenTicket, id: number, url: string, pet: Peticion,
  op: { auto?: boolean; reimprimir?: boolean } = {}): Promise<TicketAcceso | TicketOmitido> {
  if (op.auto && (await imCfg('im_recibo_al_cobrar')) !== '1') return { omitido: 'apagado', msg: 'El ticket del portal al cobrar está apagado en Plantillas.' };
  let a: Ancla;
  try { a = await anclaDe(origen, id); }
  catch (e) { if (op.auto && e instanceof HttpError && e.status === 422) return { omitido: 'sin_paciente', msg: 'Sin paciente registrado: no hay ticket del portal.' }; throw e; }
  if (op.auto && origen === 'factura' && !(await facturaClinica(id))) return { omitido: 'sin_clinico', msg: 'La factura no lleva servicios clínicos.' };
  const v = await visitaDe(a, q.uid);
  if (v.impresiones > 0 && !op.reimprimir) {
    if (op.auto) return { omitido: 'ya_impreso', msg: `El paciente ya tiene su ticket de hoy (${v.numero}).` };
    throw new HttpError(409, `Esta visita ya tiene su ticket (${v.numero}). Si lo vuelve a imprimir, el que tiene el paciente deja de servir.`, 'ya_impreso');
  }
  const [docs, p] = await Promise.all([docsVisita(a), paciente(a.paciente)]);
  if (!p) throw new HttpError(404, 'El paciente de este documento ya no existe.', 'sin_paciente');
  const clave = generarClave();
  const r = await uno<{ vence: string }>(`UPDATE documentos.visitas SET clave_huella = :h, clave_vence = now() + make_interval(days => :dias), clave_emitida = now(),
    clave_por = :u, impresiones = impresiones + 1, cita_id = coalesce(cita_id, :c) WHERE id = :id RETURNING (clave_vence::date)::text AS vence`,
  { h: huellaClave(clave), dias: DIAS_CLAVE, u: q.uid, c: a.cita, id: v.id });
  await registrarLog(q.uid, v.impresiones > 0 ? 'ticket_reimpreso' : 'ticket_emitido', 'visitas',
    `${v.impresiones > 0 ? 'Reimprimió' : 'Imprimió'} el ticket de acceso ${v.numero} (desde ${origen} #${id})${v.impresiones > 0 ? '; la clave anterior deja de servir' : ''}.`, pet, { referencia: v.id });
  const usuario = String((await uno<{ nombre: string }>('SELECT nombre FROM seguridad.usuarios WHERE id = :id', { id: q.uid }))?.nombre ?? '');
  return armar(v.numero, a, docs, clave, r!.vence, url, usuario, p);
}

/** El ticket de muestra de Plantillas › Ticket de acceso: datos ficticios, sin tocar la base. */
export async function ticketDemo(url: string, usuario: string): Promise<TicketAcceso> {
  const y = hoyRd().slice(0, 4), hoy = hoyRd(), vence = new Date(Date.now() + DIAS_CLAVE * 864e5).toISOString().slice(0, 10);
  const docs: DocVisita[] = [{ tipo: 'indicacion', titulo: 'Receta Médica', numero: `REC-${y}-0001`, estado: 'listo' },
    { tipo: 'indicacion', titulo: 'Orden de Laboratorio', numero: `OLB-${y}-0001`, estado: 'listo' },
    { tipo: 'pacs', titulo: 'Sonografía abdominal', numero: `US-${y}-000123`, estado: 'proceso' }];
  const p: Pac = { nombre: 'Juan', apellido: 'Ejemplo Rosario', cedula: '001-0000000-1', pasaporte: null, edad: 34, menor: false, codigo: `PAC-${y}-00001`, tel: null };
  const t = await armar(`V-${y}-000123`, { paciente: 0, dia: hoy, cita: null }, docs, 'K7MP4XQ9', vence, url, usuario, p);
  return { ...t, medico: 'Dra. Ana Pérez' };
}
