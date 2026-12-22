import { avisoCriticoSchema, correoCriticoSchema, mensajeCritico, type ContactoCriticoPacs, type CriticoPacs, type MedicoContactoPacs, type MedioCritico } from '@ecovita/shared';
import { ej, sel, uno, type Cliente } from '@/lib/pg';
import { cfgTexto } from '../../acceso/config';
import type { Peticion } from '../../acceso/registro';
import { correo } from '../../agenda/avisos/canales';
import { olvidarContadores } from '../../marco/contadores';
import { err, exigir, id, log, nombreMed, puede, s, type Entrada, type Quien } from '../comun';

/**
 * pacs-m2 · F1 hallazgo crítico con circuito cerrado (Carlos, 22-dic-2026: «Acuse registrado, 60 min»). Al firmar un
 * informe marcado como crítico nace un aviso pendiente (uno por estudio). Queda abierto hasta que alguien registra a
 * quién avisó, por qué medio y cuándo; mientras, cuenta en la campana. El escalado a los 60 min está en criticoEscalar.ts.
 */
type F = Record<string, unknown>;
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const nombreCentro = async () => (await cfgTexto('clinic_name', '')).trim() || 'Ecognia';
const puedeAvisar = (q: Quien) => puede(q, 'puede_editar_pacs') || puede(q, 'puede_informar_pacs');

/** Dentro de la transacción de la firma: abre el aviso o, si ya había uno pendiente, lo pone al día (sin reiniciar el plazo). */
export async function abrirCritico(c: Cliente, d: { estudio: number; informe: number; version: number; hallazgo: string; uid: number }) {
  const n = await ej(`UPDATE pacs.criticos SET informe_id = :inf, version = :v, hallazgo = :h WHERE estudio_id = :e AND avisado_en IS NULL AND deleted_at IS NULL`,
    { inf: d.informe, v: d.version, h: d.hallazgo, e: d.estudio }, c);
  if (!n) await ej(`INSERT INTO pacs.criticos (estudio_id, informe_id, version, hallazgo, marcado_por) VALUES (:e, :inf, :v, :h, :u)`,
    { e: d.estudio, inf: d.informe, v: d.version, h: d.hallazgo, u: d.uid }, c);
}

const SQL_CRITICO = `SELECT pc.id::int, pc.hallazgo, pc.version::int, to_char(pc.marcado_en, 'YYYY-MM-DD HH24:MI:SS') AS marcado,
    floor(extract(epoch FROM now() - pc.marcado_en) / 60)::int AS minutos, um.nombre AS marcado_por,
    pc.avisado_a, pc.medio, coalesce(pc.nota, '') AS nota, to_char(pc.avisado_en, 'YYYY-MM-DD HH24:MI:SS') AS avisado_en, ua.nombre AS avisado_por,
    to_char(pc.escalado_en, 'YYYY-MM-DD HH24:MI:SS') AS escalado
  FROM pacs.criticos pc LEFT JOIN seguridad.usuarios um ON um.id = pc.marcado_por LEFT JOIN seguridad.usuarios ua ON ua.id = pc.avisado_por
  WHERE pc.estudio_id = :e AND pc.deleted_at IS NULL ORDER BY (pc.avisado_en IS NULL) DESC, pc.id DESC LIMIT 1`;

/** El último aviso del estudio: primero el pendiente; si no hay, el más reciente ya avisado. */
export async function leerCritico(estudio: number): Promise<CriticoPacs | null> {
  const r = await uno<F>(SQL_CRITICO, { e: estudio });
  if (!r) return null;
  return { id: Number(r.id), hallazgo: s(r.hallazgo), version: Number(r.version) || 1, marcado: s(r.marcado), marcado_por: (r.marcado_por as string) ?? null,
    minutos: Math.max(0, Number(r.minutos) || 0), escalado: (r.escalado as string) ?? null,
    avisado: r.avisado_en ? { a: s(r.avisado_a), medio: s(r.medio) as MedioCritico, nota: s(r.nota), en: s(r.avisado_en), por: (r.avisado_por as string) ?? null } : null };
}

const SQL_MEDICOS = `SELECT m.id::int, ${nombreMed('m')} AS nombre, m.sexo, coalesce(nullif(m.telefono, ''), nullif(m.telefono_alt, ''), '') AS telefono, coalesce(m.email, '') AS email
  FROM clinico.medicos m WHERE m.deleted_at IS NULL AND coalesce(m.activo, true)`;
const aMedico = (r: F): MedicoContactoPacs => ({ id: Number(r.id), nombre: s(r.nombre), sexo: (r.sexo as string) ?? null, telefono: s(r.telefono), email: s(r.email) });

/** Lo que abre «Avisar hallazgo crítico»: el aviso, el solicitante y los médicos del directorio con su contacto. */
export async function contactoCritico(q: Quien, estudioId: unknown): Promise<ContactoCriticoPacs> {
  exigir(puedeAvisar(q), 'No tienes permiso para avisar hallazgos críticos.');
  const e = await uno<F>(`SELECT pe.id::int, pe.numero_estudio AS num, coalesce(pe.medico_solicitante_texto, '') AS sol, pe.medico_solicitante_id::int AS mid
    FROM pacs.estudios pe WHERE pe.id = :id AND pe.deleted_at IS NULL`, { id: id(estudioId) });
  if (!e) throw err('Estudio no encontrado.', 404, 'no_encontrado');
  const medicos = (await sel<F>(`${SQL_MEDICOS} ORDER BY 2 LIMIT 500`)).map(aMedico);
  // Sin médico unido, se propone el que coincide con el nombre escrito (sin «Dr./Dra.», tildes ni mayúsculas)
  const limpio = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^dra?\.?\s+/, '').trim();
  const medico = medicos.find((m) => m.id === Number(e.mid)) ?? (s(e.sol) ? medicos.find((m) => limpio(m.nombre) === limpio(s(e.sol))) : undefined) ?? null;
  return { critico: await leerCritico(Number(e.id)), numero: s(e.num), solicitante: s(e.sol), medico, medicos, centro: await nombreCentro() };
}

const pendiente = (estudio: number) => uno<F>(`SELECT pc.id::int, pc.hallazgo, pe.numero_estudio AS num, trim(p.nombre || ' ' || coalesce(p.apellido, '')) AS pac
  FROM pacs.criticos pc JOIN pacs.estudios pe ON pe.id = pc.estudio_id JOIN clinico.pacientes p ON p.id = pe.paciente_id
  WHERE pc.estudio_id = :e AND pc.avisado_en IS NULL AND pc.deleted_at IS NULL`, { e: estudio });

/** «Registrar aviso»: cierra el circuito con quién, por qué medio y cuándo. Queda en la bitácora. */
export async function avisarCritico(q: Quien, i: Entrada, p: Peticion) {
  exigir(puedeAvisar(q), 'No tienes permiso para avisar hallazgos críticos.');
  const r = avisoCriticoSchema.safeParse(i);
  if (!r.success) { const x = r.error.issues[0]; throw err(x?.code === 'unrecognized_keys' ? 'Datos no válidos.' : x?.message ?? 'Datos no válidos.', 422, String(x?.path?.[0] ?? 'datos')); }
  const d = r.data, pc = await pendiente(d.estudio_id);
  if (!pc) throw err('Este hallazgo crítico ya se registró como avisado. Recarga para verlo.', 409, 'ya_avisado');
  if (d.medico_id && !(await uno(`${SQL_MEDICOS} AND m.id = :id`, { id: d.medico_id }))) throw err('El médico elegido no está en el directorio.', 422, 'medico_id');
  const n = await ej(`UPDATE pacs.criticos SET avisado_a = :a, medio = :m, nota = nullif(:n, ''), avisado_por = :u, avisado_en = now() WHERE id = :id AND avisado_en IS NULL`,
    { a: d.avisado_a, m: d.medio, n: d.nota ?? '', u: q.uid, id: pc.id });
  if (!n) throw err('Este hallazgo crítico ya se registró como avisado. Recarga para verlo.', 409, 'ya_avisado');
  if (d.medico_id) await ej('UPDATE pacs.estudios SET medico_solicitante_id = :m WHERE id = :e AND medico_solicitante_id IS NULL', { m: d.medico_id, e: d.estudio_id });
  olvidarContadores();
  await log(q, 'pacs_critico_avisado', `Hallazgo crítico del estudio ${s(pc.num)} avisado a ${d.avisado_a} por ${d.medio}${d.nota ? ` — ${d.nota}` : ''}`, p, d.estudio_id);
  return { ok: true, msg: `Aviso registrado: ${d.avisado_a}.` };
}

/** «Enviar por correo»: manda el aviso al correo del médico del directorio. No cierra el circuito: falta el acuse. */
export async function correoCritico(q: Quien, i: Entrada, p: Peticion) {
  exigir(puedeAvisar(q), 'No tienes permiso para avisar hallazgos críticos.');
  const r = correoCriticoSchema.safeParse(i);
  if (!r.success) throw err('Datos no válidos.', 422, 'datos');
  const pc = await pendiente(r.data.estudio_id);
  if (!pc) throw err('Este hallazgo crítico ya se registró como avisado.', 409, 'ya_avisado');
  const m = await uno<F>(`${SQL_MEDICOS} AND m.id = :id`, { id: r.data.medico_id });
  if (!m) throw err('El médico elegido no está en el directorio.', 422, 'medico_id');
  const med = aMedico(m);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(med.email)) throw err(`${med.nombre} no tiene correo en el directorio de médicos.`, 422, 'email');
  const centro = await nombreCentro(), txt = mensajeCritico({ centro, numero: s(pc.num), paciente: s(pc.pac), hallazgo: s(pc.hallazgo), medico: med.nombre });
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px">${txt.split('\n').map((l) => `<p>${esc(l)}</p>`).join('')}</div>`;
  const env = await correo(med.email, med.nombre, `Hallazgo crítico — estudio ${s(pc.num)}`, html, txt);
  await log(q, 'pacs_critico_correo', `Aviso de hallazgo crítico del estudio ${s(pc.num)} → ${med.email}: ${env.ok ? 'OK' : `FALLÓ — ${env.error}`}`, p, r.data.estudio_id);
  if (!env.ok) throw err(`No se pudo enviar el correo: ${env.error}`, 502, 'correo');
  return { ok: true, msg: `Correo enviado a ${med.email}. Cuando confirme que lo recibió, registre el aviso.` };
}
