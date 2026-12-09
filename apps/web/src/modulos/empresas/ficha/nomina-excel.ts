import type { FilaNomina } from '@ecovita/shared';
import { HojaX, type EstiloX } from '@/lib/xlsx-hoja';
import { libroX } from '@/lib/xlsx-libro';
import { guardar } from '../../docmed/pdf/bytes';
import { leerArchivo } from '../../vademecum/xlsx';

/**
 * Excel de la nómina (empresas-3, plan-empresas §6): la plantilla para descargar y la lectura del archivo de la empresa,
 * con el emparejamiento de columnas. Si el Excel trae otros nombres de columna, se eligen una vez y se recuerdan por empresa.
 */
export type CampoNomina = Exclude<keyof FilaNomina, 'fila'>;
export const CAMPOS: [CampoNomina, string, string[]][] = [
  ['documento', 'Cédula o pasaporte *', ['cedula', 'cédula', 'pasaporte', 'documento', 'cedula o pasaporte', 'id', 'dni']],
  ['nombres', 'Nombres *', ['nombres', 'nombre', 'primer nombre']],
  ['apellidos', 'Apellidos *', ['apellidos', 'apellido']],
  ['sexo', 'Sexo (M/F)', ['sexo', 'genero', 'género']],
  ['nacimiento', 'Fecha de nacimiento', ['fecha de nacimiento', 'nacimiento', 'fecha nacimiento', 'f. nacimiento']],
  ['telefono', 'Teléfono', ['telefono', 'teléfono', 'celular', 'movil', 'móvil']],
  ['correo', 'Correo', ['correo', 'email', 'e-mail', 'correo electronico', 'correo electrónico']],
  ['cargo', 'Cargo', ['cargo', 'puesto', 'posicion', 'posición']],
  ['area', 'Área', ['area', 'área', 'departamento', 'depto']],
  ['riesgo', 'Puesto de riesgo (sí/no)', ['puesto de riesgo', 'riesgo']],
  ['ingreso', 'Fecha de ingreso', ['fecha de ingreso', 'ingreso', 'fecha ingreso']],
  ['examen', 'Tipo de examen', ['tipo de examen', 'examen', 'tipo examen']],
];
const limpiar = (t: string) => t.replace(/\([^)]*\)/g, '').replace(/\*/g, '').trim().toLowerCase();

export async function descargarPlantilla(empresa: string) {
  const h = new HojaX('Nómina');
  const CAB: EstiloX = { b: true, color: '#FFFFFF', bg: '#0E7490', h: 'center', v: 'center', wrap: true, borde: true, bordeColor: '#0E7490' };
  h.anchos = [18, 20, 20, 10, 16, 15, 26, 20, 18, 14, 15, 20];
  h.alto(1, 24).alto(2, 30).alto(3, 30);
  h.celda(1, 1, `${empresa} · Nómina de empleados`, { b: true, sz: 14, v: 'center' }).unir(1, 1, 1, CAMPOS.length);
  h.celda(2, 1, 'Una fila por empleado desde la fila 4. Obligatorios: cédula o pasaporte, nombres y apellidos. Fechas como DD/MM/AAAA. Quien ya es paciente se vincula: no se crea otro.',
    { sz: 9, i: true, color: '#475569', bg: '#ECFEFF', wrap: true, v: 'center' }).unir(2, 1, 2, CAMPOS.length, { bg: '#ECFEFF' });
  CAMPOS.forEach(([, t], i) => h.celda(3, i + 1, t, CAB));
  h.inmovilizar(3, 0);
  guardar(await libroX([h], empresa), 'plantilla_nomina.xlsx');
}

/** Lee el archivo: encabezados (la primera fila con «nombre» o «cédula») y las filas de datos. */
export async function leerNomina(file: File): Promise<{ cabecera: string[]; filas: string[][]; inicio: number }> {
  if (file.size > 5 * 1024 * 1024) throw new Error('El archivo supera el límite de 5 MB.');
  if (!/\.(xlsx|csv)$/i.test(file.name)) throw new Error('Formato no permitido. Usa .xlsx o .csv.');
  const todo = await leerArchivo(file);
  const i = todo.findIndex((r) => r.some((c) => ['nombres', 'nombre', 'cedula', 'cédula', 'documento'].includes(limpiar(String(c ?? '')))));
  if (i < 0) throw new Error('No encontré la fila de encabezados (con «Nombres» o «Cédula»).');
  const filas = todo.slice(i + 1).filter((r) => r.some((c) => String(c ?? '').trim() !== ''));
  if (!filas.length) throw new Error('El archivo no trae empleados debajo de los encabezados.');
  return { cabecera: todo[i]!.map((c) => String(c ?? '').trim()), filas, inicio: i + 2 };
}

/** Columna sugerida para cada campo: la recordada (por nombre de encabezado) o la de su alias. */
export function mapaInicial(cabecera: string[], recordado: Partial<Record<CampoNomina, string>>): Record<CampoNomina, number> {
  const lc = cabecera.map(limpiar);
  return Object.fromEntries(CAMPOS.map(([k, , alias]) => {
    const r = recordado[k] ? lc.indexOf(limpiar(recordado[k]!)) : -1;
    return [k, r >= 0 ? r : lc.findIndex((c) => alias.includes(c) || limpiar(CAMPOS.find((x) => x[0] === k)![1]) === c)];
  })) as Record<CampoNomina, number>;
}

export function aFilas(filas: string[][], inicio: number, mapa: Record<CampoNomina, number>): FilaNomina[] {
  return filas.map((r, k) => ({
    fila: inicio + k,
    ...Object.fromEntries(CAMPOS.map(([c]) => [c, mapa[c] >= 0 ? String(r[mapa[c]] ?? '').trim() : ''])),
  }) as FilaNomina).slice(0, 3000);
}
