import { descartarEcoSchema, ensenarEcoSchema, quitarFraseEcoSchema, type AdminEco, type FraseEco, type PendienteEco } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Quien } from '../agenda/comun';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { TEMAS, temaPorId } from './guia';
import { claveDe, olvidarFrases } from './registro';

/** eco-1 · Configuraciones › Inteligencia › Asistente IA: qué no supo contestar y a qué tema corresponde (solo superadmin). */
const GRUPO: Record<string, string> = { general: 'General', agenda: 'Agenda', pacientes: 'Pacientes', facturacion: 'Ventas y Caja' };

export async function leerAdmin(): Promise<AdminEco> {
  const [r, pend, frases] = await Promise.all([
    uno<Record<string, number>>(`SELECT count(*) AS preguntas, count(*) FILTER (WHERE resultado IN ('respuesta', 'sin_permiso') OR elegido IS NOT NULL) AS contestadas,
        count(*) FILTER (WHERE sirvio) AS sirvio, count(*) FILTER (WHERE sirvio = false) AS no_sirvio
      FROM sistema.eco_preguntas WHERE creado_en >= now() - interval '30 days'`),
    sel<Record<string, unknown>>(`SELECT clave, (array_agg(pregunta ORDER BY id DESC))[1] AS pregunta, count(*) AS veces, to_char(max(creado_en), 'YYYY-MM-DD HH24:MI') AS ultima,
        CASE WHEN bool_or(resultado = 'no_entendida') THEN 'no_entendida' WHEN bool_or(sirvio = false) THEN 'no_sirvio' ELSE 'opciones' END AS motivo,
        mode() WITHIN GROUP (ORDER BY coalesce(elegido, CASE WHEN sirvio = false THEN NULL ELSE tema END)) AS sugerido
      FROM sistema.eco_preguntas WHERE clave IS NOT NULL AND atendida_en IS NULL AND creado_en >= now() - interval '90 days'
      GROUP BY clave ORDER BY veces DESC, max(id) DESC LIMIT 100`),
    sel<Record<string, unknown>>(`SELECT f.id, f.frase, f.tema, to_char(f.creado_en, 'YYYY-MM-DD') AS creada, nullif(trim(coalesce(u.nombre, '') || ' ' || coalesce(u.apellido, '')), '') AS por
      FROM sistema.eco_frases f LEFT JOIN seguridad.usuarios u ON u.id = f.creado_por WHERE f.deleted_at IS NULL ORDER BY f.id DESC LIMIT 200`),
  ]);
  const n = (v: unknown) => Number(v ?? 0);
  return {
    resumen: { preguntas: n(r?.preguntas), contestadas: n(r?.contestadas), sirvio: n(r?.sirvio), no_sirvio: n(r?.no_sirvio) },
    pendientes: pend.map((p) => ({ clave: String(p.clave), pregunta: String(p.pregunta ?? ''), veces: n(p.veces), ultima: String(p.ultima), motivo: p.motivo as PendienteEco['motivo'],
      sugerido: temaPorId.has(String(p.sugerido)) ? String(p.sugerido) : null })),
    frases: frases.map((f): FraseEco => ({ id: n(f.id), frase: String(f.frase), tema: String(f.tema), titulo: temaPorId.get(String(f.tema))?.titulo ?? 'Tema retirado', creada: String(f.creada), por: (f.por as string) ?? null })),
    temas: TEMAS.filter((t) => t.frases.length).map((t) => ({ id: t.id, titulo: t.titulo, grupo: t.id.startsWith('modulo.') ? 'Abrir un módulo' : GRUPO[t.modulo] ?? 'General' })),
  };
}

/** Une una pregunta sin respuesta con un tema: desde ese momento Eco la contesta para todos. */
export async function ensenar(q: Quien, cuerpo: unknown, p: Peticion) {
  const i = ensenarEcoSchema.parse(cuerpo), tema = temaPorId.get(i.tema);
  if (!tema) throw new HttpError(422, 'Elige un tema de la lista.', 'tema');
  const frase = await tx(async (c) => {
    const f = await uno<{ pregunta: string }>('SELECT pregunta FROM sistema.eco_preguntas WHERE clave = :k AND atendida_en IS NULL AND pregunta IS NOT NULL ORDER BY id DESC LIMIT 1', { k: i.clave }, c);
    if (!f) throw new HttpError(404, 'Esa pregunta ya se atendió. Actualiza la lista.', 'clave');
    await ej('UPDATE sistema.eco_frases SET deleted_at = now() WHERE clave = :k AND deleted_at IS NULL', { k: claveDe(f.pregunta) }, c);
    await ej('INSERT INTO sistema.eco_frases (tema, frase, clave, creado_por) VALUES (:t, :f, :k, :u)', { t: tema.id, f: f.pregunta, k: claveDe(f.pregunta), u: q.uid }, c);
    await ej('UPDATE sistema.eco_preguntas SET atendida_en = now() WHERE clave = :k AND atendida_en IS NULL', { k: i.clave }, c);
    return f.pregunta;
  });
  olvidarFrases();
  await registrarLog(q.uid, 'editar', 'configuracion', `Eco aprendió «${frase}» → ${tema.titulo}`, p, { nuevos: { tema: tema.id, frase } });
  return { ok: true, mensaje: `Listo: ahora contesto eso con «${tema.titulo}».` };
}

export async function descartar(q: Quien, cuerpo: unknown, p: Peticion) {
  const i = descartarEcoSchema.parse(cuerpo);
  const n = await ej('UPDATE sistema.eco_preguntas SET atendida_en = now() WHERE clave = :k AND atendida_en IS NULL', { k: i.clave });
  if (!n) throw new HttpError(404, 'Esa pregunta ya se atendió. Actualiza la lista.', 'clave');
  await registrarLog(q.uid, 'editar', 'configuracion', 'Eco: se descartó una pregunta sin respuesta', p, { nuevos: { clave: i.clave } });
  return { ok: true, mensaje: 'Pregunta descartada.' };
}

export async function quitarFrase(q: Quien, cuerpo: unknown, p: Peticion) {
  const i = quitarFraseEcoSchema.parse(cuerpo);
  const f = await uno<{ frase: string; tema: string }>('UPDATE sistema.eco_frases SET deleted_at = now() WHERE id = :id AND deleted_at IS NULL RETURNING frase, tema', { id: i.id });
  if (!f) throw new HttpError(404, 'Esa frase ya no está.', 'id');
  olvidarFrases();
  await registrarLog(q.uid, 'eliminar', 'configuracion', `Eco olvidó «${f.frase}»`, p, { antes: f, referencia: i.id });
  return { ok: true, mensaje: 'Frase quitada.' };
}
