import { MESES_CTB, type PropuestaPeriodo } from '@ecovita/shared';
import { tx, uno, type Cliente } from '@/lib/pg';
import { err, exigir, type Quien } from '../tesoreria/comun';
import { TC, TF, VIVO_P, guardarContable, guardarFiscal, historial, leer } from './periodos';

/**
 * Generar los meses o trimestres de un año fiscal (cpGenerarPropuesta / cpGenerar) y abrir el año siguiente
 * (cpAperturaSiguiente). Los meses se cortan en el borde del año si no empieza el día 1; lo que ya existe o choca con
 * otro período se salta y se dice por qué.
 */
const iso = (d: Date) => d.toISOString().slice(0, 10);
const masMeses = (f: string, n: number) => { const d = new Date(`${f}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return iso(d); };
const menosDia = (f: string) => iso(new Date(Date.parse(`${f}T00:00:00Z`) - 86_400_000));

export async function propuestaGenerar(q: Quien, fid: number, tipo: string, c?: Cliente): Promise<PropuestaPeriodo[]> {
  exigir(q, 'puede_ver_contabilidad', 'No tienes permiso.');
  const f = await leer(TF, fid, c);
  if (!f) throw err('Año fiscal no encontrado.', 404);
  const paso = tipo === 'trimestral' ? 3 : 1, out: PropuestaPeriodo[] = [];
  let cursor = `${f.fecha_inicio.slice(0, 7)}-01`, n = 0;
  while (cursor <= f.fecha_fin && n < 24) {
    n++;
    const ini = cursor > f.fecha_inicio ? cursor : f.fecha_inicio, finP0 = menosDia(masMeses(cursor, paso)), fin = finP0 < f.fecha_fin ? finP0 : f.fecha_fin;
    const mi = Number(ini.slice(5, 7)), a = ini.slice(0, 4), mf = Number(fin.slice(5, 7));
    const nombre = paso === 1 ? `${MESES_CTB[mi]} ${a}` : `T${n} ${fin.slice(0, 4) === a ? a : `${a}-${fin.slice(0, 4)}`} (${MESES_CTB[mi]!.slice(0, 3)}–${MESES_CTB[mf]!.slice(0, 3)})`;
    const ch = await uno<{ nombre: string; fecha_inicio: string; fecha_fin: string }>(`SELECT nombre, fecha_inicio::text AS fecha_inicio, fecha_fin::text AS fecha_fin FROM ${TC}
        WHERE ${VIVO_P} AND fecha_inicio <= :f AND fecha_fin >= :i LIMIT 1`, { i: ini, f: fin }, c);
    const existe = !!ch && ch.fecha_inicio === ini && ch.fecha_fin === fin;
    out.push({ nombre, numero: n, fecha_inicio: ini, fecha_fin: fin, tipo: paso === 3 ? 'trimestral' : 'mensual', existe, choca: ch && !existe ? ch.nombre : null });
    cursor = masMeses(cursor, paso);
  }
  return out;
}

async function generarEn(q: Quien, fid: number, tipo: string, c: Cliente) {
  const f = await leer(TF, fid, c, true);
  if (!f) throw err('Año fiscal no encontrado.', 404);
  if (f.estado !== 'abierto') throw err('El año fiscal está cerrado.');
  let hechos = 0;
  for (const p of await propuestaGenerar(q, fid, tipo, c)) {
    if (p.existe || p.choca) continue;
    const libre = !(await uno(`SELECT 1 FROM ${TC} WHERE ${VIVO_P} AND periodo_fiscal_id = :fid AND numero = :n`, { fid, n: p.numero }, c));
    await guardarContable(q, { periodo_fiscal_id: fid, nombre: p.nombre, fecha_inicio: p.fecha_inicio, fecha_fin: p.fecha_fin, numero: libre ? p.numero : null, tipo: p.tipo }, c);
    hechos++;
  }
  if (hechos) await historial('fiscal', fid, 'generar', '', q.uid, { tipo, creados: hechos }, c);
  return hechos;
}

export async function generarPeriodos(q: Quien, fid: number, tipo: string) {
  exigir(q, 'puede_editar_contabilidad', 'No tienes permiso para editar períodos.');
  const n = await tx((c) => generarEn(q, fid, tipo, c));
  return { ok: true as const, mensaje: n ? `Se crearon ${n} período(s).` : 'No había períodos nuevos que crear: ya existen o chocan con otros.' };
}

/** El año siguiente con la misma duración y sus meses (o trimestres). */
export async function aperturaSiguiente(q: Quien, fid: number, tipo: string) {
  exigir(q, 'puede_editar_contabilidad', 'No tienes permiso para editar períodos.');
  return tx(async (c) => {
    const f = await leer(TF, fid, c);
    if (!f) throw err('Año fiscal no encontrado.', 404);
    const ini = iso(new Date(Date.parse(`${f.fecha_fin}T00:00:00Z`) + 86_400_000)), fin = menosDia(masMeses(ini, 12)), ej = Number(fin.slice(0, 4));
    const nombre = /\d{4}/.test(f.nombre) ? f.nombre.replace(/\d{4}/, (m) => String(Number(m) + 1)) : `Año fiscal ${ej}`;
    const nuevo = await guardarFiscal(q, { nombre, fecha_inicio: ini, fecha_fin: fin, ejercicio: ej }, c);
    const meses = await generarEn(q, nuevo, tipo === 'trimestral' ? 'trimestral' : 'mensual', c);
    await historial('fiscal', fid, 'apertura_siguiente', '', q.uid, { nuevo: nombre }, c);
    return { ok: true as const, id: nuevo, mensaje: `Se abrió «${nombre}» con ${meses} período(s).` };
  });
}
