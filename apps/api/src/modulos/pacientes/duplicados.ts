import type { CoincidenciaDup, MotivoDuplicado, ResultadoDup } from '@ecovita/shared';
import { sel } from './filtros';

/**
 * ¿El paciente ya existe? = includes/pacientes_duplicados.php (una sola regla para crear, crear rápido, editar y el
 * aviso en vivo):
 *   documento        → misma cédula o pasaporte en cualquier formato y en las dos columnas (activos o no). Bloquea.
 *   nombre_fecha     → mismo nombre y apellido (sin tildes) y misma fecha de nacimiento.
 *   nombre_telefono  → mismo nombre y apellido y mismo teléfono (últimos 7 dígitos).
 *   nombre           → mismo nombre y apellido, o uno contenido en el otro. Solo avisa.
 * Si las dos fichas tienen fecha y no coincide, o documentos distintos, no se avisa (son personas distintas).
 */
const VACIAS = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'e', 'da', 'do', 'dos', 'van', 'von', 'mc', 'san']);
const norm = (s: string | null | undefined) =>
  String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
const tokens = (s: string | null | undefined) => norm(s).split(' ').filter((t) => t && !VACIAS.has(t));
const docClave = (v: string | null | undefined) => {
  const c = String(v ?? '').replace(/[^A-Za-z0-9]+/g, '').toUpperCase();
  return c.length >= 5 ? c : '';
};
const sqlDoc = (col: string) => `upper(translate(coalesce(${col},''), '- ./', ''))`;
const tel7 = (v: string | null | undefined) => {
  const d = String(v ?? '').replace(/\D+/g, '');
  return d.length >= 7 ? d.slice(-7) : '';
};
/** LIKE tolerante a tildes: vocales y «n» pasan a «_». */
const likeTol = (t: string) => `%${t.replace(/[%_\\]/g, '\\$&').replace(/[aeioun]/g, '_')}%`;
const contenido = (a: string[], b: string[]) => {
  if (!a.length || !b.length) return false;
  const [corta, larga] = a.length <= b.length ? [a, b] : [b, a];
  return corta.every((x) => larga.includes(x));
};
const fechaTxt = (v: unknown) => {
  if (!v) return '';
  const s = v instanceof Date ? `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}` : String(v).slice(0, 10);
  return s.startsWith('0000') ? '' : s;
};
const RAZON: Record<MotivoDuplicado, string> = {
  documento: 'Tiene la misma cédula o pasaporte', nombre_fecha: 'Mismo nombre y fecha de nacimiento',
  nombre_telefono: 'Mismo nombre y teléfono', nombre: 'Mismo nombre y apellido',
};
type Fila = { id: number; codigo: string | null; nombre: string; apellido: string; cedula: string | null; pasaporte: string | null; telefono: string | null; fecha_nacimiento: unknown; activo: number };
const fila = (r: Fila, motivo: MotivoDuplicado): CoincidenciaDup => ({
  id: Number(r.id), codigo: r.codigo, nombreCompleto: `${r.nombre ?? ''} ${r.apellido ?? ''}`.trim(), cedula: r.cedula, pasaporte: r.pasaporte,
  telefono: r.telefono, fechaNacimiento: fechaTxt(r.fecha_nacimiento) || null, activo: !!Number(r.activo), motivo,
  nivel: motivo === 'nombre' ? 'posible' : 'fuerte', razon: RAZON[motivo] + (Number(r.activo) ? '' : ' (está desactivado)'),
});
const COLS = 'p.id, p.codigo, p.nombre, p.apellido, p.cedula, p.pasaporte, p.telefono, p.fecha_nacimiento, p.activo::int AS activo';

export interface DatosDup { nombre?: string; apellido?: string; cedula?: string; pasaporte?: string; fechaNacimiento?: string; telefono?: string }

export async function buscarDuplicados(d: DatosDup, excluir = 0, limite = 5): Promise<ResultadoDup> {
  const claves = [...new Set([docClave(d.cedula), docClave(d.pasaporte)].filter(Boolean))];
  const fecha = /^\d{4}-\d{2}-\d{2}/.test(d.fechaNacimiento ?? '') && !d.fechaNacimiento!.startsWith('0000') ? d.fechaNacimiento!.slice(0, 10) : '';
  const tel = tel7(d.telefono);
  const tN = tokens(d.nombre);
  const tA = tokens(d.apellido);
  const out: CoincidenciaDup[] = [];
  const vistos = new Set<number>();
  if (claves.length) {
    const rs = await sel<Fila>(
      `SELECT ${COLS} FROM clinico.pacientes p WHERE (${sqlDoc('p.cedula')} IN (:claves) OR ${sqlDoc('p.pasaporte')} IN (:claves)) AND p.id <> :ex AND p.deleted_at IS NULL
        ORDER BY p.activo DESC, p.id ASC LIMIT 5`,
      { claves, ex: excluir },
    );
    for (const r of rs) (vistos.add(Number(r.id)), out.push(fila(r, 'documento')));
  }
  if (tN.length && tA.length && tN[0]!.length >= 2 && tA[0]!.length >= 2) {
    const rs = await sel<Fila>(
      `SELECT ${COLS} FROM clinico.pacientes p WHERE p.activo AND p.deleted_at IS NULL AND p.id <> :ex
          AND sistema.sin_tildes(p.nombre) LIKE sistema.sin_tildes(:n) AND sistema.sin_tildes(p.apellido) LIKE sistema.sin_tildes(:a) ORDER BY p.id ASC LIMIT 300`,
      { ex: excluir, n: likeTol(tN[0]!), a: likeTol(tA[0]!) },
    );
    for (const r of rs) {
      if (vistos.has(Number(r.id))) continue;
      const rN = tokens(r.nombre);
      const rA = tokens(r.apellido);
      if (!rN.length || !rA.length || rN[0] !== tN[0] || rA[0] !== tA[0] || !contenido(tN, rN) || !contenido(tA, rA)) continue;
      const rClaves = [docClave(r.cedula), docClave(r.pasaporte)].filter(Boolean);
      if (claves.length && rClaves.length && !rClaves.some((c) => claves.includes(c))) continue;
      const rFecha = fechaTxt(r.fecha_nacimiento);
      if (fecha && rFecha && fecha !== rFecha) continue;
      const motivo: MotivoDuplicado = fecha && fecha === rFecha ? 'nombre_fecha' : tel && tel === tel7(r.telefono) ? 'nombre_telefono' : 'nombre';
      vistos.add(Number(r.id));
      out.push(fila(r, motivo));
    }
  }
  const ord: Record<MotivoDuplicado, number> = { documento: 0, nombre_fecha: 1, nombre_telefono: 2, nombre: 3 };
  out.sort((a, b) => ord[a.motivo] - ord[b.motivo] || Number(b.activo) - Number(a.activo));
  const c = out.slice(0, Math.max(1, limite));
  return { existe: c.length > 0, bloquea: c.some((x) => x.motivo === 'documento'), coincidencias: c };
}

/** Mensaje corto (pacDupMensaje). */
export function mensajeDup(d: ResultadoDup): string {
  const c = d.coincidencias[0];
  if (!c) return '';
  const quien = c.nombreCompleto + (c.codigo ? ` (${c.codigo})` : '');
  return c.motivo === 'documento' ? `Ya existe un paciente con ese documento: ${quien}. No se creó otro.` : `Puede que este paciente ya exista: ${quien}. ${c.razon}.`;
}
