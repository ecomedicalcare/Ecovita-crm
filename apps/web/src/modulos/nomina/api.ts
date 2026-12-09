import type {
  EmpleadoEntrada, EnlacesNomina, EstructuraNomina, FichaEmpleado, FiltrosEmpleadosNom, FilaEmpleado, ListaEmpleadosNomina,
  ParametrosNomina, ResultadoImportacion, ResumenNomina,
} from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Claves de consulta (la URL de la API) y llamadas de Nómina. Cada escritura invalida todo /api/nomina/. */
export const CLAVE_PARAMETROS = '/api/nomina/parametros';
export const CLAVE_RESUMEN = '/api/nomina/resumen';
export const CLAVE_ESTRUCTURA = '/api/nomina/estructura';
export const CLAVE_ENLACES = '/api/nomina/enlaces';
export const parametros = () => api<ParametrosNomina>(CLAVE_PARAMETROS);
export const resumen = () => api<ResumenNomina>(CLAVE_RESUMEN);
export const estructura = () => api<EstructuraNomina>(CLAVE_ESTRUCTURA);
export const enlaces = () => api<EnlacesNomina>(CLAVE_ENLACES);

export const claveEmpleados = (f: FiltrosEmpleadosNom) =>
  `/api/nomina/empleados?${new URLSearchParams({ q: f.q, estado: f.estado, tipo: f.tipo, dep: f.dep, p: String(f.p) })}`;
export const empleados = (f: FiltrosEmpleadosNom) => api<ListaEmpleadosNomina>(claveEmpleados(f));
export const claveFicha = (id: number) => `/api/nomina/empleado?id=${id}`;
export const ficha = (id: number) => api<FichaEmpleado>(claveFicha(id));
/** Ruta del documento privado (se pide con la sesión, nunca como enlace público). */
export const rutaDocumento = (id: number, descargar = false) => `/api/nomina/documento?id=${id}${descargar ? '&descargar=1' : ''}`;

type Respuesta = { mensaje: string; id?: number };
async function escribir<T = Respuesta>(accion: string, cuerpo: unknown): Promise<T> {
  const r = await api<T>(`/api/nomina/${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) });
  invalidar('/api/nomina/');
  return r;
}

export const guardarEmpleado = (d: EmpleadoEntrada) => escribir('guardar-empleado', d);
export const cambiarSalario = (d: { empleado_id: number; monto: number; vigente_desde: string; motivo: string }) => escribir('salario', d);
export const darBaja = (d: { id: number; salida: string; motivo: string }) => escribir('baja', d);
export const reactivar = (id: number) => escribir('reactivar', { id });
export const eliminarEmpleado = (id: number) => escribir('eliminar-empleado', { id });
export const guardarDependiente = (d: Record<string, unknown>) => escribir('dependiente', d);
export const guardarFormacion = (d: Record<string, unknown>) => escribir('formacion', d);
export const quitarFila = (tipo: 'dependiente' | 'formacion', id: number) => escribir('quitar-fila', { tipo, id });
export const subirDocumento = (d: { empleado_id: number; tipo: string; nombre: string; b64: string }) => escribir('subir-documento', d);
export const quitarDocumento = (id: number) => escribir('quitar-documento', { id });
export const guardarEstructura = (tipo: 'departamento' | 'cargo' | 'centro', d: Record<string, unknown>) => escribir(tipo, d);
export const eliminarEstructura = (tipo: 'departamento' | 'cargo' | 'centro', id: number) => escribir('eliminar-estructura', { tipo, id });
export const importar = (archivo: string, filas: FilaEmpleado[]) =>
  escribir<ResultadoImportacion & { mensaje: string }>('importar', { archivo, filas });
export const confirmarCategoria = () => escribir('confirmar-categoria', {});
