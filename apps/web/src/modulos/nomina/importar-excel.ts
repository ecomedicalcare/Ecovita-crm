import type { FilaEmpleado } from '@ecovita/shared';
import { HojaX, type EstiloX } from '@/lib/xlsx-hoja';
import { libroX } from '@/lib/xlsx-libro';
import { guardar } from '../docmed/pdf/bytes';
import { leerArchivo } from '../vademecum/xlsx';

/**
 * Excel de empleados de Nómina (nom-1): la plantilla para descargar y la lectura del archivo, con cada columna reconocida
 * por su nombre (o sus sinónimos). Las librerías de Excel llegan solo al usarse (este archivo se carga perezoso).
 */
type Campo = Exclude<keyof FilaEmpleado, 'fila'>;
export const COLUMNAS: [Campo, string, string[]][] = [
  ['documento', 'Cédula o pasaporte *', ['cedula', 'cédula', 'pasaporte', 'documento', 'cedula o pasaporte']],
  ['nombres', 'Nombres *', ['nombres', 'nombre']],
  ['apellidos', 'Apellidos *', ['apellidos', 'apellido']],
  ['sexo', 'Sexo (M/F)', ['sexo', 'genero', 'género']],
  ['nacimiento', 'Fecha de nacimiento', ['fecha de nacimiento', 'nacimiento']],
  ['telefono', 'Teléfono', ['telefono', 'teléfono', 'celular']],
  ['correo', 'Correo', ['correo', 'email', 'e-mail']],
  ['departamento', 'Departamento', ['departamento', 'depto', 'area', 'área']],
  ['cargo', 'Cargo', ['cargo', 'puesto', 'posición', 'posicion']],
  ['tipo', 'Tipo (Fijo, Temporal, Por obra…)', ['tipo', 'tipo de empleado']],
  ['ingreso', 'Fecha de ingreso *', ['fecha de ingreso', 'ingreso']],
  ['salario', 'Salario mensual', ['salario', 'salario mensual', 'sueldo']],
];
const limpiar = (t: string) => t.replace(/\([^)]*\)/g, '').replace(/\*/g, '').trim().toLowerCase();

export async function descargarPlantilla() {
  const h = new HojaX('Empleados');
  const CAB: EstiloX = { b: true, color: '#FFFFFF', bg: '#0E7490', h: 'center', v: 'center', wrap: true, borde: true, bordeColor: '#0E7490' };
  h.anchos = [18, 20, 20, 10, 16, 15, 26, 18, 20, 18, 15, 14];
  h.alto(1, 24).alto(2, 30).alto(3, 30);
  h.celda(1, 1, 'Empleados del centro', { b: true, sz: 14, v: 'center' }).unir(1, 1, 1, COLUMNAS.length);
  h.celda(2, 1, 'Una fila por empleado desde la fila 4. Obligatorios: cédula o pasaporte, nombres, apellidos y fecha de ingreso. Fechas como DD/MM/AAAA. Si la cédula ya existe, se actualizan sus datos.',
    { sz: 9, i: true, color: '#475569', bg: '#ECFEFF', wrap: true, v: 'center' }).unir(2, 1, 2, COLUMNAS.length, { bg: '#ECFEFF' });
  COLUMNAS.forEach(([, t], i) => h.celda(3, i + 1, t, CAB));
  h.inmovilizar(3, 0);
  guardar(await libroX([h], 'Empleados'), 'plantilla_empleados.xlsx');
}

/** Lee el archivo: busca la fila de encabezados, reconoce cada columna y arma las filas para la API. */
export async function leerEmpleados(file: File): Promise<{ filas: FilaEmpleado[]; reconocidas: string[]; faltan: string[] }> {
  if (file.size > 5 * 1024 * 1024) throw new Error('El archivo supera el límite de 5 MB.');
  if (!/\.(xlsx|csv)$/i.test(file.name)) throw new Error('Formato no permitido. Usa .xlsx o .csv.');
  const todo = await leerArchivo(file);
  const i = todo.findIndex((r) => r.some((c) => ['nombres', 'nombre', 'cedula', 'cédula', 'documento'].includes(limpiar(String(c ?? '')))));
  if (i < 0) throw new Error('No se encontró la fila de encabezados: la hoja debe tener una fila con «Nombres» o «Cédula».');
  const cab = todo[i]!.map((c) => limpiar(String(c ?? '')));
  const col = Object.fromEntries(COLUMNAS.map(([k, t, alias]) => [k, cab.findIndex((c) => c === limpiar(t) || alias.includes(c))])) as Record<Campo, number>;
  const faltan = COLUMNAS.filter(([k, t]) => t.includes('*') && col[k] < 0).map(([, t]) => t.replace(' *', ''));
  if (faltan.length) throw new Error(`Faltan columnas obligatorias: ${faltan.join(', ')}.`);
  const filas = todo.slice(i + 1).map((r, j) => ({ r, fila: i + 2 + j })).filter(({ r }) => r.some((c) => String(c ?? '').trim() !== ''))
    .map(({ r, fila }) => ({ fila, ...Object.fromEntries(COLUMNAS.map(([k]) => [k, col[k] >= 0 ? String(r[col[k]] ?? '').trim() : ''])) }) as FilaEmpleado);
  if (!filas.length) throw new Error('El archivo no trae empleados debajo de los encabezados.');
  return { filas, reconocidas: COLUMNAS.filter(([k]) => col[k] >= 0).map(([, t]) => t.replace(' *', '')), faltan: COLUMNAS.filter(([k]) => col[k] < 0).map(([, t]) => t) };
}
