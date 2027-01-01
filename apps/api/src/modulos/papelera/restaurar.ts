import {
  HORA_OCUPADA_PAPELERA, TIPOS_PAPELERA, nombreFilaPapelera, restaurarPapeleraSchema, tieneAlgunPermiso, tipoPapelera, type RespuestaRestaurarPapelera, type TipoPapelera,
} from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { devolverCita, horaTomada } from '../agenda/restaurar';
import { devolverCertificados } from '../certificados/escribir';
import { devolverIndicaciones } from '../docmed/escribir';
import { devolverEmpresas } from '../empresas/extra';
import { devolverEvaluacion } from '../evaluaciones/escribir';
import { devolverAlExpediente, type ParteExpediente } from '../historia/restaurar';
import { devolverArticulo } from '../inventario/articulos';
import { devolverItems } from '../items/papelera';
import { olvidarContadores } from '../marco/contadores';
import { devolverContacto } from '../maestros/contactosEscribir';
import { devolverLegales } from '../medicolegal/escribir';
import { devolverNota } from '../notas/escribir';
import { devolverPaciente } from '../pacientes/acciones';
import { devolverEstudio } from '../pacs/estudio/estados';
import { devolverArs } from '../seguros/ars';
import { restaurar as restaurarUsuarios } from '../usuarios/papelera';
import { aFila, err, puedeRestaurarFila, sqlDe, unionTipos, type FilaBd, type Quien } from './comun';

/**
 * Restaurar desde la Papelera general (pap-2, plan §3 y §6). Cada tipo vuelve con la función de SU módulo (sus efectos y su
 * bitácora): aquí solo se decide quién puede, se miran los choques y se juntan los resultados. Nunca se restaura a ciegas.
 */
/** false = ya no estaba en la papelera; un texto = volvió y hay algo que avisar. */
type Devolver = (q: Quien, id: number, p: Peticion, sobrecupo: boolean) => Promise<boolean | string>;
const parte = (k: ParteExpediente): Devolver => (q, id, p) => devolverAlExpediente(q.uid, k, id, p);

/** Lo que estaba desactivado vuelve desactivado (Carlos, 1-ene-2027): se avisa, para que nadie lo busque entre lo activo. */
const sigueApagado = async (tabla: string, id: number, aviso: string) => ((await uno(`SELECT 1 FROM ${tabla} WHERE id = :id AND NOT activo`, { id })) ? aviso : true);

export const DEVOLVER: Record<string, Devolver> = {
  cita: async (q, id, p, sobrecupo) => (await devolverCita(q, id, p, !sobrecupo, sobrecupo)) || true,
  estudio_pacs: devolverEstudio, evaluacion: devolverEvaluacion, nota: devolverNota, articulo: devolverArticulo,
  consulta: parte('consulta'), historia: parte('historia'), alergia: parte('alergia'), vacuna: parte('vacuna'),
  antecedente_personal: parte('antecedente_personal'), antecedente_familiar: parte('antecedente_familiar'), adenda: parte('adenda'),
  indicacion: async (q, id, p) => (await devolverIndicaciones(q, [id], p)).length > 0,
  medico_legal: async (q, id, p) => (await devolverLegales(q, [id], p)) > 0,
  empresa: async (q, id, p) => (await devolverEmpresas(q, [id], p)).length > 0,
  certificado: async (q, id, p) => (await devolverCertificados(q, [id], p)).length > 0,
  paciente: (q, id, p) => devolverPaciente(q.uid, id, p),
  item: async (q, id, p) => (await devolverItems(q, [id], p)) > 0 && sigueApagado('finanzas.items', id, 'Un ítem sigue desactivado, como estaba.'),
  ars: (q, id, p) => devolverArs(q.uid, id, p),
  contacto: (q, id, p) => devolverContacto(q.uid, id, p),
  usuario: async (q, id, p) => {
    const r = await restaurarUsuarios(q.uid, [id], p);
    if (!r.success) throw err(r.error ?? 'No se pudo restaurar el usuario.', 409, 'choque');
    return sigueApagado('seguridad.usuarios', id, 'Una cuenta sigue desactivada, como estaba.');
  },
};

export const puedeSobrecupo = (q: Quien) => tieneAlgunPermiso(q.claims.permisos, q.claims.rol, ['puede_agendar_sobrecupo']);

/** Lo que impide restaurar: los choques del tipo (`fijos`) y, en una cita, que otra haya tomado su hora (`hora`: cede con sobrecupo). */
export async function choquesDe(clave: string, id: number): Promise<{ fijos: string[]; hora: string | null }> {
  const s = sqlDe(clave), cs = Object.entries(s.choques ?? {});
  const r = cs.length
    ? await uno<Record<string, boolean>>(`SELECT ${cs.map(([, c], i) => `coalesce((${c}), false) AS c${i}`).join(', ')} FROM ${s.desde.split(' ')[0]} x WHERE x.id = :id`, { id })
    : null;
  const hora = clave === 'cita' ? await horaTomada(id) : null;
  return { fijos: cs.filter((_, i) => r?.[`c${i}`] === true).map(([t]) => t), hora };
}

/** Primero lo que sostiene a lo demás: así un lote con el paciente y su cita vuelve completo. */
const PRIMERO = ['paciente', 'empresa', 'contacto', 'historia', 'evaluacion', 'consulta'];
const turno = (tipo: string) => { const k = PRIMERO.indexOf(tipo); return k < 0 ? PRIMERO.length + TIPOS_PAPELERA.findIndex((x) => x.clave === tipo) : k; };

const SIN_PERMISO = 'No tienes permiso para restaurar este elemento. Pídeselo a un administrador.';
const YA_NO = 'Ya no está en la papelera.';

/** La historia que ya volvió con su paciente en este mismo lote: está hecha, tenga o no el permiso de Historia. */
const volvioConSuPaciente = async (id: number, pacientes: number[]) => pacientes.length > 0
  && !!(await uno('SELECT 1 FROM clinico.historias_clinicas WHERE id = :id AND paciente_id IN (:pacientes) AND deleted_at IS NULL', { id, pacientes }));

/** Un elemento. Devuelve lo que haya que avisar; si no puede volver, lanza el motivo. */
async function uno1(q: Quien, x: TipoPapelera, id: number, p: Peticion, visto: { titulo: string | null; pacientes: number[]; sobrecupo: boolean }): Promise<string> {
  if (x.clave === 'historia' && (await volvioConSuPaciente(id, visto.pacientes))) return '';
  const f = await uno<FilaBd & Record<string, unknown>>(`SELECT * FROM (${unionTipos([x])}) u WHERE u.id = :id`, { id });
  const fila = f && aFila(f, q);
  // Sin permiso se contesta lo mismo exista o no: no se confirma qué hay en la papelera
  if (!puedeRestaurarFila(q, x, fila?.propio ?? false)) throw err(SIN_PERMISO, 403, 'sin_permiso');
  if (!fila) {
    // Volvió con otro del mismo lote (la historia con su paciente) o por un doble clic: ya está hecho
    const viva = await uno(`SELECT 1 FROM ${sqlDe(x.clave).desde.split(' ')[0]} x WHERE x.id = :id AND x.deleted_at IS NULL`, { id });
    if (viva) return '';
    throw err(YA_NO, 404, 'no_encontrado');
  }
  visto.titulo = nombreFilaPapelera(fila);
  const { fijos, hora } = await choquesDe(x.clave, id);
  const choques = [...fijos, ...(hora && !visto.sobrecupo ? [hora] : [])];
  if (choques.length) throw err(choques.join(' '), 409, !fijos.length && puedeSobrecupo(q) ? HORA_OCUPADA_PAPELERA : 'choque');
  // Solo es sobrecupo si de verdad otra cita tiene su hora
  const hecho = await DEVOLVER[x.clave]!(q, id, p, !!hora && visto.sobrecupo).catch((e: unknown) => {
    // Otra persona tomó su hora entre la revisión y el cambio: el sobrecupo solo se ofrece a quien puede
    if (e instanceof HttpError && e.codigo === HORA_OCUPADA_PAPELERA && !puedeSobrecupo(q)) throw err(e.message, 409, 'choque');
    throw e;
  });
  if (!hecho) throw err(YA_NO, 404, 'no_encontrado');
  return typeof hecho === 'string' ? hecho : '';
}

/** Otra persona creó lo mismo entre la revisión y el cambio: la base lo frena y aquí se dice claro. */
const repetido = (e: unknown) => (e as { code?: string })?.code === '23505';

export async function restaurar(q: Quien, i: Record<string, unknown>, p: Peticion): Promise<RespuestaRestaurarPapelera> {
  const d = restaurarPapeleraSchema.safeParse(i);
  if (!d.success) throw err(d.error.issues[0]?.message ?? 'Datos no válidos.');
  if (d.data.sobrecupo && !puedeSobrecupo(q)) throw err('No tienes permiso para agendar un sobrecupo (pide «Agendar sobrecupo»).', 403, 'sin_permiso');
  const pedidos = [...new Map(d.data.elementos.map((e) => [`${e.tipo}:${e.id}`, e])).values()].sort((a, b) => turno(a.tipo) - turno(b.tipo));
  const r: RespuestaRestaurarPapelera = { ok: true, restaurados: [], fallidos: [], msg: '' };
  const avisos = new Set<string>();
  for (const e of pedidos) {
    const visto = { titulo: null as string | null, pacientes: r.restaurados.filter((x) => x.tipo === 'paciente').map((x) => x.id), sobrecupo: d.data.sobrecupo };
    try {
      const aviso = await uno1(q, tipoPapelera(e.tipo)!, e.id, p, visto);
      if (aviso) avisos.add(aviso);
      r.restaurados.push(e);
    } catch (x) {
      const fallo = repetido(x) ? err('Ya hay otro registro activo con los mismos datos.', 409, 'choque') : x;
      if (pedidos.length === 1) throw fallo;
      if (!(fallo instanceof HttpError)) console.error('[papelera] restaurar', e.tipo, e.id, (fallo as Error).message);
      r.fallidos.push({ ...e, titulo: visto.titulo, motivo: fallo instanceof HttpError ? fallo.message : 'No se pudo restaurar. Inténtalo otra vez.',
        sobrecupo: fallo instanceof HttpError && fallo.codigo === HORA_OCUPADA_PAPELERA });
    }
  }
  const n = r.restaurados.length, k = r.fallidos.length;
  r.ok = n > 0;
  if (n) olvidarContadores();
  r.msg = !n ? 'No se restauró nada.' : `${n === 1 ? '1 elemento restaurado' : `${n} elementos restaurados`}.${k ? ` ${k === 1 ? '1 no pudo volver' : `${k} no pudieron volver`}.` : ''}${avisos.size ? ` ${[...avisos].join(' ')}` : ''}`;
  return r;
}
