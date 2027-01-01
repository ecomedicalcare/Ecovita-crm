import { adendaSchema, type AdendaPacs } from '@ecovita/shared';
import { sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { exigirFirma } from '../../medicos/autorizados';
import { err, exigir, log, nombreMed, puede, s, type Entrada, type Quien } from '../comun';

/**
 * pacs-m2 · F5 adenda (Carlos, 22-dic-2026: «Adenda firmada aparte»). Después de firmar, el médico agrega una nota que
 * firma aparte: el informe original no cambia (ni su texto, ni su versión, ni su QR). Sale debajo del informe en el PDF y
 * en la página de verificación. Una adenda firmada no se edita ni se borra; pertenece a la versión a la que se agregó
 * (si el informe se corrige, la versión nueva empieza sin adendas: lo que dijeran se integra al texto corregido).
 */
type F = Record<string, unknown>;

/** Adendas de una versión del informe, de la más vieja a la más nueva. */
export async function adendasDe(informeId: number, version: number): Promise<AdendaPacs[]> {
  const r = await sel<F>(`SELECT a.id::int, a.texto, a.version::int, to_char(a.firmado_en, 'YYYY-MM-DD HH24:MI:SS') AS f, a.medico_id::int AS mid,
      coalesce(${nombreMed('m')}, '—') AS med, m.sexo
    FROM pacs.adendas a JOIN clinico.medicos m ON m.id = a.medico_id
    WHERE a.informe_id = :inf AND a.version = :v AND a.deleted_at IS NULL ORDER BY a.firmado_en, a.id`, { inf: informeId, v: version });
  return r.map((x) => ({ id: Number(x.id), texto: s(x.texto), version: Number(x.version) || 1, firmado: s(x.f), medico: s(x.med), medico_sexo: (x.sexo as string) ?? null,
    medico_id: Number(x.mid) }));
}

/** «Firmar adenda»: solo sobre el informe firmado vigente y con un médico activo. Queda en la bitácora. */
export async function guardarAdenda(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, 'puede_informar_pacs'), 'No tienes permiso para firmar adendas.');
  const r = adendaSchema.safeParse(i);
  if (!r.success) { const x = r.error.issues[0]; throw err(x?.code === 'unrecognized_keys' ? 'Datos no válidos.' : x?.message ?? 'Datos no válidos.', 422, String(x?.path?.[0] ?? 'datos')); }
  const d = r.data;
  await exigirFirma(q, d.medico_id);
  const res = await tx(async (c) => {
    await uno('SELECT pg_advisory_xact_lock(hashtext(:k))', { k: `pacs_inf_${d.estudio_id}` }, c); // ni firma ni corrección a la vez
    const inf = await uno<F>(`SELECT pi.id::int, pi.estado_informe AS est, coalesce(pi.version, 1)::int AS v, pe.numero_estudio AS num, pe.estado
      FROM pacs.informes pi JOIN pacs.estudios pe ON pe.id = pi.estudio_id
      WHERE pi.estudio_id = :e AND pi.deleted_at IS NULL AND pe.deleted_at IS NULL ORDER BY pi.id DESC LIMIT 1`, { e: d.estudio_id }, c);
    if (!inf) throw err('Este estudio no tiene informe.', 404, 'no_encontrado');
    if (inf.est !== 'final') throw err('La adenda se agrega a un informe firmado. Este informe se está corrigiendo: escriba el cambio en el informe.', 409, 'no_final');
    if (inf.estado === 'cancelado') throw err('El estudio está cancelado.', 409, 'cancelado');
    if (!(await uno('SELECT 1 FROM clinico.medicos WHERE id = :id AND coalesce(activo, true) AND deleted_at IS NULL', { id: d.medico_id }, c)))
      throw err('El médico que firma la adenda no es válido.', 422, 'medico_id');
    const a = await uno<F>(`INSERT INTO pacs.adendas (estudio_id, informe_id, version, texto, medico_id, creado_por) VALUES (:e, :inf, :v, :t, :m, :u) RETURNING id::int`,
      { e: d.estudio_id, inf: inf.id, v: inf.v, t: d.texto, m: d.medico_id, u: q.uid }, c);
    return { id: Number(a?.id), num: s(inf.num), v: Number(inf.v) };
  });
  await log(q, 'pacs_adenda', `Adenda firmada en el informe del estudio ${res.num} (v${res.v}): ${d.texto.slice(0, 200)}`, p, d.estudio_id);
  return { ok: true, msg: 'Adenda firmada. Ya sale debajo del informe.', id: res.id };
}
