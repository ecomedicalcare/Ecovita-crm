/**
 * Búsqueda única de pacientes (arq-3, D1 y D5 de docs/plan-auditoria-arquitectura.md §4). Cada palabra del texto tiene
 * que aparecer en el nombre completo (en cualquier orden y sin tildes), la cédula (con o sin guiones), el pasaporte, los
 * teléfonos, el correo, el código o el número de expediente. Cada condición usa una expresión con índice trigram
 * (sql/pg/004 y 098): no cambiar la forma de las expresiones sin cambiar el índice.
 */
export interface BusquedaPaciente { sql: string; r: Record<string, string> }

const escapar = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/** Condición SQL (sin WHERE) para el alias de clinico.pacientes; `null` si el texto no trae palabras. */
export function buscarPaciente(texto: string, a = 'p'): BusquedaPaciente | null {
  const palabras = texto.split(/\s+/).filter(Boolean).slice(0, 6);
  if (!palabras.length) return null;
  const r: Record<string, string> = {};
  const partes = palabras.map((tok, i) => {
    const k = `bp${i}`, kc = `bpc${i}`;
    r[k] = `%${escapar(tok)}%`;
    const sinGuion = tok.replace(/-/g, '');
    if (sinGuion) r[kc] = `%${escapar(sinGuion)}%`;
    return `(sistema.sin_tildes(${a}.nombre || ' ' || ${a}.apellido) LIKE sistema.sin_tildes(:${k})
      ${sinGuion ? `OR replace(${a}.cedula, '-', '') ILIKE :${kc}` : ''} OR ${a}.pasaporte ILIKE :${k} OR ${a}.telefono ILIKE :${k}
      OR ${a}.telefono2 ILIKE :${k} OR ${a}.email ILIKE :${k} OR ${a}.codigo ILIKE :${k}
      OR ${a}.id = ANY(ARRAY(SELECT hx.paciente_id FROM clinico.historias_clinicas hx WHERE hx.deleted_at IS NULL AND hx.numero_expediente ILIKE :${k})))`;
  });
  return { sql: partes.join(' AND '), r };
}
