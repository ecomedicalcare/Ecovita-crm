import { pacienteSchema, type DatosFormPaciente, type ResultadoDup } from '@ecovita/shared';
import { ej, uno, type Cliente } from '@/lib/pg';
import { buscarDuplicados } from '../pacientes/duplicados';
import { insertarFicha } from '../pacientes/guardar';
import { recordarSeguro } from '../seguros/ars';
import { puede, type Quien } from './comun';

/**
 * ag-1b (Carlos, 27-nov): la ficha del paciente de una cita sin ficha se crea **solo al cobrarla**, no al agendar. Antes de
 * cobrar se busca si ya está registrado (como «resolverAntesDeGuardar» del PHP): el mismo documento la vincula solo; un
 * posible duplicado por nombre se le pregunta a quien cobra («Sí, usar este paciente» / «No, es otra persona»).
 * Sin el permiso «Crear pacientes», la cita se cobra igual y queda sin ficha (como hoy).
 */
type In = Record<string, unknown>;
type Cita = { pid: number | null; nombre: string; apellido: string; doc: string; tel: string; email: string; fn: string; sexo: string; nac: string; dir: string };

const leer = (id: number, c?: Cliente) => uno<Cita>(`SELECT paciente_id::int AS pid, coalesce(paciente_nombre, '') AS nombre, coalesce(paciente_apellido, '') AS apellido,
    coalesce(cedula_pasaporte, '') AS doc, coalesce(telefono, '') AS tel, coalesce(email, '') AS email, coalesce(to_char(fecha_nacimiento, 'YYYY-MM-DD'), '') AS fn,
    coalesce(sexo, '') AS sexo, coalesce(nacionalidad, '') AS nac, coalesce(direccion, '') AS dir FROM agenda.citas WHERE id = :id AND deleted_at IS NULL`, { id }, c);

function datos(x: Cita): DatosFormPaciente {
  const d = x.doc.replace(/[\s.-]/g, ''), cedula = /^\d{11}$/.test(d), pas = !cedula && /^[A-Za-z0-9]{5,20}$/.test(d);
  return pacienteSchema.parse({ nombre: x.nombre.slice(0, 80) || x.apellido.slice(0, 80), apellido: x.apellido.slice(0, 80) || '-', sexo: x.sexo || 'Otro',
    docTipo: cedula ? 'cedula' : pas ? 'pasaporte' : 'ninguno', cedula: cedula ? x.doc : '', pasaporte: pas ? d.toUpperCase() : '', fechaNacimiento: x.fn,
    nacionalidad: x.nac || (cedula ? 'Dominicana' : ''), telefono: x.tel, email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.email) ? x.email : '', direccion: x.dir });
}

/** Antes de cobrar: el posible duplicado que hay que preguntar (null = nada que preguntar). */
export async function dudaAntesDeCobrar(q: Quien, id: number, i: In): Promise<ResultadoDup | null> {
  if (Number(i.usar_paciente_id) || i.no_es_duplicado === true || !puede(q, 'puede_crear_pacientes')) return null;
  const x = await leer(id);
  if (!x || x.pid) return null;
  const d = datos(x), dup = await buscarDuplicados({ ...d, cedula: d.cedula, pasaporte: d.pasaporte });
  return dup.existe && !dup.bloquea ? dup : null; // el mismo documento se vincula solo, sin preguntar
}

/** Dentro de la transacción del cobro: vincula la ficha elegida o la del mismo documento, o crea una nueva. */
export async function fichaAlCobrar(c: Cliente, q: Quien, id: number, i: In): Promise<{ pid: number; codigo?: string; creada: boolean } | null> {
  const x = await leer(id, c);
  if (!x || x.pid) return null;
  const poner = async (pid: number) => { // y su seguro (fin-9a), si la cita lo trae
    await ej('UPDATE agenda.citas SET paciente_id = :p WHERE id = :id AND paciente_id IS NULL', { p: pid, id }, c);
    const s = await uno<{ ars: number; af: string; pl: string | null }>('SELECT ars_id::int AS ars, ars_afiliado AS af, ars_plan AS pl FROM agenda.citas WHERE id = :id AND ars_id IS NOT NULL AND ars_afiliado IS NOT NULL', { id }, c);
    if (s) await recordarSeguro(c, pid, s.ars, s.af, q.uid, s.pl);
  };
  const usar = Number(i.usar_paciente_id) || 0;
  if (usar && (await uno('SELECT 1 AS x FROM clinico.pacientes WHERE id = :p AND deleted_at IS NULL', { p: usar }, c))) { await poner(usar); return { pid: usar, creada: false }; }
  if (!puede(q, 'puede_crear_pacientes')) return null;
  const d = datos(x);
  try {
    const f = await insertarFicha(c, q.uid, d);
    await poner(f.id);
    return { pid: f.id, codigo: f.codigo, creada: true };
  } catch (e) {
    const dup = (e as { dup?: ResultadoDup }).dup; // el mismo documento: se usa esa ficha
    const otra = dup?.coincidencias.find((k) => k.motivo === 'documento');
    if (!otra) throw e;
    await poner(otra.id);
    return { pid: otra.id, codigo: otra.codigo ?? undefined, creada: false };
  }
}
