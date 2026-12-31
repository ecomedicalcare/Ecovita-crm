/**
 * Ayudas para escribir los datos de un paciente (Agenda y Pacientes; Carlos, 30-dic-2026): los guiones de la cédula y del
 * teléfono mientras se escribe, y el sexo que sugiere el nombre. La sugerencia nunca se impone: solo llena el campo si
 * estaba vacío y la pantalla dice de dónde salió, para que se revise (P0).
 */

const dig = (s: string) => s.replace(/\D/g, '');

/** 000-0000000-0 mientras se escribe; con letras o más de 11 dígitos se respeta lo escrito (pasaporte, etc.). */
export function mascaraDocumento(v: string): string {
  const d = dig(v);
  if (/[A-Za-z]/.test(v) || d.length > 11) return v;
  return d.length <= 3 ? d : d.length <= 10 ? `${d.slice(0, 3)}-${d.slice(3)}` : `${d.slice(0, 3)}-${d.slice(3, 10)}-${d.slice(10)}`;
}

/** 809-000-0000 mientras se escribe (no toca números con + ni letras). */
export function mascaraTel(v: string): string {
  if (/[^\d\s()+-]/.test(v) || v.trim().startsWith('+')) return v;
  const d = dig(v);
  if (d.length > 10) return v;
  return d.length <= 3 ? d : d.length <= 6 ? `${d.slice(0, 3)}-${d.slice(3)}` : `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
}

const base = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Nombres frecuentes que no siguen la regla de la última letra (o que la rompen): se miran primero.
const FEM = new Set(('carmen raquel isabel ruth esther mercedes dolores ines beatriz luz pilar belen noemi abigail rocio consuelo amparo ' +
  'socorro rosario ingrid miriam lourdes nicole michelle yamilet maribel marisol soledad trinidad yanet janet flor elizabeth ' +
  'evelyn karen yasmin jazmin judith sharon edith madeleine rachel denise rut nathaly nataly gisel giselle yuleisy yudelka ' +
  'yokasta yohanny charlotte esperanza').split(' '));
const MASC = new Set(('juan luis jose carlos miguel manuel rafael angel daniel david jesus andres jorge hector victor felix ramon martin ' +
  'julian adrian kevin wilson frank jean isaac abel samuel gabriel joel moises tomas nicolas oscar cesar edwin alexander cristian ' +
  'christian christopher jonathan wilkin yeison william richard robert michael enmanuel emmanuel isaias elias josue ariel ismael ' +
  'esteban sebastian benjamin raul saul abraham noel nelson edgar elvis franklin jairo yunior junior luca nicola joshua').split(' '));

/**
 * Sexo que sugiere el primer nombre ('F', 'M' o '' si no se sabe). Primero las listas de arriba; si no, termina en -a → F,
 * en -o → M. Los nombres terminados en otra letra (Darlin, Yeimy…) no dan sugerencia.
 */
export function sexoPorNombre(nombre: string): 'F' | 'M' | '' {
  const p = base(nombre.trim().split(/\s+/)[0] ?? '').replace(/[^a-zñ]/g, '');
  if (p.length < 2) return '';
  if (FEM.has(p)) return 'F';
  if (MASC.has(p)) return 'M';
  if (/a$/.test(p)) return 'F';
  if (/o$/.test(p)) return 'M';
  return '';
}
