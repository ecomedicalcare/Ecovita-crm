import { randomUUID } from 'node:crypto';
import { telefonoValido, type HechoEco, type PedidoEco } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { cfgBool } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { ahoraRd, duraciones, err, hoyRd, sumarDias, titulo, type Quien } from '../agenda/comun';
import { guardarCita } from '../agenda/guardar';
import { buscarPaciente } from '../pacientes/buscar';
import { pedirHora, porQueNo, puedeQuitar, sinChoque } from './acciones-citas';
import { cuando, cual, decir, falta, irAgenda, permite, proponerla, type Cuerpo } from './acciones-comun';
import { claves } from './ordenes';
import type { OrdenCita } from './ordenes-citas';
import { separarNombre } from './ordenes-citas';
import { separar } from './cuando';
import { normalizar, parecidas } from './texto';

/** eco-13 · Agendar una cita: a quién, para qué, cuándo y con quién. Lo que no se dijo se pregunta, una cosa a la vez. */
type Crear = Extract<PedidoEco, { que: 'cita_crear' }>;
interface Item { id: number; nombre: string; dur: number; precio: number; recurso: number | null }
interface Medico { id: number; nombre: string; apellido: string; sexo: string | null }
interface Paciente { id: number; nombre: string; apellido: string; codigo: string | null; telefono: string | null; email: string | null; doc: string | null }
const TIT = 'Agendar una cita';
const MAX_BOTONES = 6;

const items = async (): Promise<Item[]> => (await sel<Record<string, unknown>>(`SELECT i.id, i.nombre, coalesce(i.duracion_minutos, 0) AS dur, coalesce(i.precio, 0) AS precio, i.recurso_id FROM finanzas.items i
    WHERE i.activo AND i.tipo_item = 'servicio' AND i.deleted_at IS NULL
    ORDER BY (SELECT count(*) FROM agenda.cita_estudios e WHERE e.item_id = i.id AND e.deleted_at IS NULL AND e.creado_en > now() - interval '180 days') DESC, i.nombre`))
  .map((i) => ({ id: Number(i.id), nombre: String(i.nombre), dur: Number(i.dur), precio: Number(i.precio), recurso: i.recurso_id ? Number(i.recurso_id) : null }));
const medicos = async (): Promise<Medico[]> => (await sel<Medico>(`SELECT m.id, m.nombre, coalesce(m.apellido, '') AS apellido, m.sexo FROM clinico.medicos m WHERE m.activo AND m.deleted_at IS NULL
    ORDER BY (SELECT count(*) FROM agenda.citas c WHERE c.medico_id = m.id AND c.deleted_at IS NULL AND c.fecha > now() - interval '180 days') DESC, m.nombre`)).map((m) => ({ ...m, id: Number(m.id) }));
const nombreDr = (m: Medico) => `${titulo(m.sexo)} ${m.nombre} ${m.apellido}`.trim();
const PAC = `p.id, p.nombre, coalesce(p.apellido, '') AS apellido, p.codigo, p.telefono, p.email, coalesce(nullif(p.cedula, ''), p.pasaporte) AS doc FROM clinico.pacientes p WHERE p.activo AND p.deleted_at IS NULL`;
const nombrePac = (p: Paciente) => `${p.nombre} ${p.apellido}`.trim();

const casa = (x: string, palabras: readonly string[]) => palabras.some((y) => y === x || (x.length > 4 && (parecidas(x, y) || (y.length > 4 && (y.startsWith(x) || x.startsWith(y))))));
/** De «Juan Pérez de sonografía abdominal», qué palabras son del estudio y cuáles de la persona. */
export function repartir(resto: string, lista: readonly { nombre: string }[]): { estudio: string; persona: string } {
  const voc = lista.map((i) => normalizar(i.nombre).split(' ')).flat().filter((w) => w.length > 2 && !/^(?:para|con|del|las|los|una?)$/.test(w));
  const p = separar(resto), util = new Set(claves(resto)), es = p.map((w) => util.has(w.n) && casa(w.n, voc));
  // «Consulta» y demás palabras dichas justo antes de «a» o «para» siguen siendo del estudio; los enlaces sueltos se quitan
  const estudio = p.filter((_, k) => es[k]).map((w) => w.n).join(' ');
  let persona = '';
  p.forEach((w, k) => {
    if (es[k]) return;
    const enlace = !util.has(w.n), pega = enlace && persona && /^(?:de|del|la|las|los)$/.test(w.n) && p.slice(k + 1, k + 3).some((x, j) => util.has(x.n) && !es[k + 1 + j]) && !/^(?:a|al|para|por|con)$/.test(p[k + 1]?.n ?? '') && !es[k + 1] && !(es[k + 2] && !util.has(p[k + 1]!.n));
    if (!enlace || pega) persona += `${persona ? ' ' : ''}${resto.slice(w.ini, w.fin)}`;
  });
  return { estudio, persona };
}
/** Los que tienen todas las palabras dichas; uno que se llama justo así gana. */
export function losQueCasan<T extends { nombre: string }>(lista: readonly T[], dicho: string): T[] {
  const k = claves(dicho);
  if (!k.length) return [];
  const l = lista.filter((i) => { const w = normalizar(i.nombre).split(' '); return k.every((x) => casa(x, w)); }), justo = l.filter((i) => claves(i.nombre).length === k.length);
  return justo.length === 1 ? justo : l;
}

const buscarPac = async (texto: string): Promise<{ l: Paciente[]; seguro: boolean }> => {
  const b = buscarPaciente(claves(texto).join(' ') || texto), num = (l: Paciente[]) => l.map((p) => ({ ...p, id: Number(p.id) }));
  const l = b ? num(await sel<Paciente>(`SELECT ${PAC} AND ${b.sql} ORDER BY p.nombre, p.apellido LIMIT ${MAX_BOTONES + 1}`, b.r)) : [];
  if (l.length) return { l, seguro: true };
  // Por voz un nombre llega casi igual («Ayocasta» por «Yokasta»): se enseñan los que más se parecen
  return { seguro: false, l: num(await sel<Paciente>(`SELECT ${PAC} AND word_similarity(sistema.sin_tildes(:t), sistema.sin_tildes(p.nombre || ' ' || p.apellido)) > 0.4
      ORDER BY word_similarity(sistema.sin_tildes(:t), sistema.sin_tildes(p.nombre || ' ' || p.apellido)) DESC, p.id DESC LIMIT 4`, { t: texto })) };
};

/** Pone en el pedido a la persona que dijo, o pregunta cuál es. */
export async function conPaciente(q: Quien, p: Crear, texto: string): Promise<Crear | Cuerpo> {
  const { l, seguro } = await buscarPac(texto);
  if (seguro && l.length === 1) return { ...p, paciente: l[0]!.id };
  const elegir = l.slice(0, MAX_BOTONES).map((x) => ({ txt: `${nombrePac(x)}${x.codigo ? ` · ${x.codigo}` : ''}`, pedido: { ...p, paciente: x.id } }));
  if (l.length) return seguro ? { ...cual(`Hay varios pacientes así. ¿Para quién es?${l.length > MAX_BOTONES ? ' Son más; si no está, dime el nombre completo.' : ''}`, elegir), pendiente: p } : falta('¿Es una de estas personas?', `No encontré a «${texto}» entre los pacientes. Estas se parecen. Si no es ninguna, dime el nombre de otra forma.`, p, elegir);
  return falta('No encontré a esa persona', `No hay un paciente «${texto}». Dime el nombre de otra forma${permite(q, 'paciente_crear') ? ', o regístralo' : ''}.`, p, permite(q, 'paciente_crear') ? [{ txt: 'Registrarlo como paciente nuevo', pedido: { que: 'paciente_crear', ...separarNombre(texto), telefono: '', cedula: '', sexo: null } }] : undefined);
}
export async function conEstudio(p: Crear, texto: string, lista?: Item[]): Promise<Crear | Cuerpo | null> {
  const l = losQueCasan(lista ?? (await items()), texto);
  if (l.length === 1) return { ...p, estudio: l[0]!.id };
  return l.length ? { ...cual(`Hay varios estudios así. ¿Cuál es?${l.length > MAX_BOTONES ? ' Son más; si no está, dime el nombre completo.' : ''}`, l.slice(0, MAX_BOTONES).map((i) => ({ txt: i.nombre, pedido: { ...p, estudio: i.id } }))), pendiente: p } : null;
}
export async function conMedico(p: Crear, texto: string): Promise<Crear | Cuerpo | null> {
  if (/^(?:sin|ningun|cualquier|ninguno|cualquiera)\b/.test(normalizar(texto))) return { ...p, medico: 0 };
  const l = losQueCasan((await medicos()).map((m) => ({ ...m, solo: m.nombre, nombre: `${m.nombre} ${m.apellido}` })), texto.replace(/\b(?:con|el|la|doctora?|dra?)\b\.?/gi, ' '));
  if (l.length === 1) return { ...p, medico: l[0]!.id };
  return l.length ? { ...cual('¿Con cuál?', l.slice(0, MAX_BOTONES).map((m) => ({ txt: `${titulo(m.sexo)} ${m.nombre}`, pedido: { ...p, medico: m.id } }))), pendiente: p } : null;
}
export const esCuerpo = (x: PedidoEco | Cuerpo): x is Cuerpo => 'resultado' in x;

export async function ordenCrear(q: Quien, o: Extract<OrdenCita, { que: 'cita_crear' }>, contexto?: number): Promise<Cuerpo> {
  if (o.vaga) return decir(TIT, 'Dime el día exacto. Por ejemplo: «agenda a Rosa Pérez el jueves a las 3».');
  const hoy = hoyRd(), ya = ahoraRd().slice(11, 16), lista = await items(), { estudio, persona } = repartir(o.resto, lista);
  let p: Crear = { que: 'cita_crear', paciente: null, estudio: null, medico: null, fecha: o.fecha ?? (o.hora ? (o.hora < ya ? sumarDias(hoy, 1) : hoy) : null), hora: o.hora, uuid: randomUUID() };
  // Se junta todo lo que se entendió antes de preguntar: así una respuesta no borra lo demás
  let duda: Cuerpo | null = null;
  const poner = (r: Crear | Cuerpo | null) => { if (!r) return; if (esCuerpo(r)) duda ??= r; else p = r; };
  if (o.medico) poner(await conMedico(p, o.medico));
  if (estudio) poner(await conEstudio(p, estudio, lista));
  if (persona) poner(await conPaciente(q, p, persona));
  else if (o.este && contexto) p = { ...p, paciente: contexto };
  if (!duda) return proponerCrear(p);
  // Los botones de la duda llevan lo que se entendió después de armarlos
  const d = duda as Cuerpo, une = (x: PedidoEco): PedidoEco => (x.que !== 'cita_crear' ? x : { ...x, paciente: x.paciente ?? p.paciente, estudio: x.estudio ?? p.estudio, medico: x.medico ?? p.medico });
  return { ...d, pendiente: d.pendiente && une(d.pendiente), elegir: d.elegir?.map((e) => ({ ...e, pedido: une(e.pedido) })) };
}

async function leerTodo(p: Crear) {
  const [pac, item, med, d] = await Promise.all([
    p.paciente ? uno<Paciente>(`SELECT ${PAC} AND p.id = :id`, { id: p.paciente }) : null,
    p.estudio ? items().then((l) => l.find((i) => i.id === p.estudio) ?? null) : null,
    p.medico ? medicos().then((l) => l.find((m) => m.id === p.medico) ?? null) : null, duraciones()]);
  if (p.paciente && !pac) throw err('Ese paciente ya no está activo.', 404, 'no_encontrado');
  if (p.estudio && !item) throw err('Ese estudio ya no está en el catálogo.', 404, 'no_encontrado');
  if (p.medico && !med) throw err('Ese médico ya no está activo.', 404, 'no_encontrado');
  return { pac, item, med, espacio: { dur: item?.dur || d.duracion, medico: p.medico || null, meds: p.medico ? [p.medico] : [], recs: item?.recurso ? [item.recurso] : [], excluir: null } };
}

export async function proponerCrear(p: Crear): Promise<Cuerpo> {
  const { pac, item, med, espacio } = await leerTodo(p);
  if (!pac) return falta('¿Para quién es la cita?', 'Dime el nombre del paciente. Tiene que estar registrado.', p);
  if (!pac.apellido || !telefonoValido(pac.telefono ?? '')) return decir('A esa ficha le falta un dato', `Para agendar a **${nombrePac(pac)}** hace falta ${!pac.apellido ? 'su apellido' : 'un teléfono de 10 dígitos'}. Complétalo en su ficha y me lo pides otra vez.`, { acciones: [{ tipo: 'ir', ruta: `/pacientes/${pac.id}`, txt: 'Abrir su ficha' }] });
  if (!item) return falta(`¿Qué se va a hacer ${pac.nombre}?`, 'Elige el estudio o dime otro.', p, (await items()).slice(0, MAX_BOTONES).map((i) => ({ txt: i.nombre, pedido: { ...p, estudio: i.id } })));
  if (p.medico === null) {
    const l = await medicos();
    if (l.length > 1) return falta('¿Con quién?', 'Elige el médico, o dime «sin médico».', p, [...l.slice(0, MAX_BOTONES - 1).map((m) => ({ txt: nombreDr(m), pedido: { ...p, medico: m.id } })), { txt: 'Sin médico', pedido: { ...p, medico: 0 } }]);
    return proponerCrear({ ...p, medico: l[0]?.id ?? 0 });
  }
  if (!p.fecha || !p.hora) return pedirHora(p, `¿Para cuándo es la cita de ${nombrePac(pac)}?`, espacio, null);
  const no = await porQueNo(p.fecha, p.hora, espacio);
  if (no) return pedirHora(p, 'A esa hora no se puede', espacio, no);
  const sms = (await cfgBool('send_sms', false)) && (await cfgBool('send_confirmation', true));
  return proponerla({ pedido: p, titulo: 'Agendar esta cita', filas: [{ txt: 'Paciente', valor: nombrePac(pac) }, { txt: 'Teléfono', valor: pac.telefono! }, { txt: 'Para', valor: item.nombre }, { txt: 'Cuándo', valor: cuando(p.fecha, p.hora) },
    { txt: 'Con', valor: med ? nombreDr(med) : 'Sin médico' }, { txt: 'Aviso', valor: sms ? 'Al paciente le llega un SMS' : 'No le llega aviso al paciente' }] });
}

export async function hacerCrear(q: Quien, x: Crear, p: Peticion): Promise<HechoEco> {
  const { pac, item } = await leerTodo(x);
  if (!pac || !item || x.medico === null || !x.fecha || !x.hora) throw err('A esa cita todavía le falta un dato.');
  if (`${x.fecha} ${x.hora}` < ahoraRd().slice(0, 16)) throw err('Ese momento ya pasó. Dime otro.');
  const r = sinChoque(await guardarCita(q, { uuid: x.uuid, paciente_id: pac.id, nombre: pac.nombre, apellido: pac.apellido, telefono: pac.telefono, email: pac.email ?? '', cedula_pasaporte: pac.doc ?? '', fecha: x.fecha, hora: x.hora, medico_id: x.medico || null,
    estudios: [{ estudio: item.nombre, item_id: item.id, costo: item.precio, medico_id: x.medico || null }], enviar_email: false, enviar_whatsapp: false }, p, 'eco')) as { ok: true; id: number };
  return { texto: `Listo, agendé a ${nombrePac(pac)}. ${cuando(x.fecha, x.hora)}.`, accion: irAgenda(x.fecha), deshacer: puedeQuitar(q) ? { que: 'cita_quitar', id: r.id } : null, contexto: { cita: r.id, paciente: pac.id }, voz: `Listo, la agendé. ${cuando(x.fecha, x.hora)}` };
}
