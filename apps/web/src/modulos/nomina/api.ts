import type {
  AusenciaEntrada, ConceptoEntrada, DependienteEntrada, EscalaEntrada, EstructuraEntrada, FormacionEntrada, NovedadEntrada,
  ParametroEntrada, PrestamoEntrada, SalidaEntrada, EnviarVolantesEntrada, AnularPrestamoEntrada, EliminarEstructuraEntrada,
  QuitarFilaEntrada, RevisarNovedadesEntrada, RevisarPrestamoEntrada, AusenciaFila, CitaChoque, ListaAusencias, SaldoVacaciones,
  Catalogo, ConfigDecl, DatosDeclaraciones, FormatoDecl, Plantilla, TipoDecl, DatosIr17,
  BancoNomina,
  ConfigBancoNomina,
  FormatoBanco,
  PagarRecibos,
  VolanteDatos,
  EmpleadoEntrada, EnlacesNomina, EstructuraNomina, FichaEmpleado, FiltrosEmpleadosNom, FilaEmpleado, ListaEmpleadosNomina,
  ParametrosNomina, ResultadoImportacion, ResumenNomina, CatalogoNomina, ConceptoNomina, ListaNovedades, ListaPrestamos,
  PrestamoDetalle, ResumenNovedades, TopeEmpleado, ListaPeriodos, DetallePeriodo, ReciboDetalle, FilaRegalia, TipoEspecial,
  AgruparCosto, ReporteNomina, TipoReporteNom,
} from '@ecovita/shared';
import { api, descargarArchivo } from '@/lib/api';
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
export const guardarDependiente = (d: DependienteEntrada) => escribir('dependiente', d);
export const guardarFormacion = (d: FormacionEntrada) => escribir('formacion', d);
export const quitarFila = (tipo: QuitarFilaEntrada['tipo'], id: number) => escribir('quitar-fila', { tipo, id } satisfies QuitarFilaEntrada);
export const subirDocumento = (d: { empleado_id: number; tipo: string; nombre: string; b64: string }) => escribir('subir-documento', d);
export const quitarDocumento = (id: number) => escribir('quitar-documento', { id });
export const guardarEstructura = (tipo: 'departamento' | 'cargo' | 'centro', d: EstructuraEntrada) => escribir(tipo, d);
export const eliminarEstructura = (tipo: EliminarEstructuraEntrada['tipo'], id: number) => escribir('eliminar-estructura', { tipo, id } satisfies EliminarEstructuraEntrada);
export const importar = (archivo: string, filas: FilaEmpleado[]) =>
  escribir<ResultadoImportacion & { mensaje: string }>('importar', { archivo, filas });
export const confirmarCategoria = () => escribir('confirmar-categoria', {});

// ── nom-2: conceptos, novedades y préstamos ──
export const CLAVE_CONCEPTOS = '/api/nomina/conceptos';
export const CLAVE_CATALOGO = '/api/nomina/catalogo';
export const CLAVE_RESUMEN_NOV = '/api/nomina/resumen-novedades';
export const conceptos = () => api<ConceptoNomina[]>(CLAVE_CONCEPTOS);
export const catalogo = () => api<CatalogoNomina>(CLAVE_CATALOGO);
export const resumenNovedades = () => api<ResumenNovedades>(CLAVE_RESUMEN_NOV);
export type FiltrosNovedades = { quincena: string; estado: string; concepto: string; empleado: string; p: number };
export type FiltrosPrestamos = { estado: string; tipo: string; empleado: string; p: number };
const qs = (o: Record<string, string | number>) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '').map(([k, v]) => [k, String(v)]));
export const claveNovedades = (f: FiltrosNovedades) => `/api/nomina/novedades?${qs(f)}`;
export const novedades = (f: FiltrosNovedades) => api<ListaNovedades>(claveNovedades(f));
export const clavePrestamos = (f: FiltrosPrestamos) => `/api/nomina/prestamos?${qs(f)}`;
export const prestamos = (f: FiltrosPrestamos) => api<ListaPrestamos>(clavePrestamos(f));
export const clavePrestamo = (id: number) => `/api/nomina/prestamo?id=${id}`;
export const prestamo = (id: number) => api<PrestamoDetalle>(clavePrestamo(id));
export const claveTope = (empleado: number) => `/api/nomina/tope?empleado=${empleado}`;
export const tope = (empleado: number) => api<TopeEmpleado>(claveTope(empleado));

export const guardarConcepto = (d: ConceptoEntrada) => escribir('concepto', d);
// hon-4c2 (CON-005): las novedades mueven los topes y el cierre del ponche
type Decision = RevisarPrestamoEntrada['decision'];
const conPonche = async (r: Promise<Respuesta>) => { const x = await r; invalidar('/api/ponche/'); return x; };
export const guardarNovedad = (d: NovedadEntrada) => conPonche(escribir('novedad', d));
export const revisarNovedades = (ids: number[], decision: Decision, nota = '') => conPonche(escribir('revisar-novedades', { ids, decision, nota } satisfies RevisarNovedadesEntrada));
export const quitarNovedad = (id: number) => conPonche(escribir('quitar-novedad', { id }));
export const crearPrestamo = (d: PrestamoEntrada) => escribir('prestamo', d);
export const revisarPrestamo = (id: number, decision: Decision, nota = '') => escribir('revisar-prestamo', { id, decision, nota } satisfies RevisarPrestamoEntrada);
export const desembolsar = (d: { id: number; origen: string; fecha: string }) => escribir('desembolsar', d);
export const abonar = (d: { id: number; origen: string; fecha: string; monto: number; nota: string }) => escribir('abonar', d);
export const pausarCuota = (id: number) => escribir('pausar-cuota', { id });
export const anularPrestamo = (id: number, nota: string) => escribir('anular-prestamo', { id, nota } satisfies AnularPrestamoEntrada);

// ── nom-3: quincenas ──
export const CLAVE_QUINCENAS = '/api/nomina/quincenas';
export const quincenas = () => api<ListaPeriodos>(CLAVE_QUINCENAS);
export const claveQuincena = (id: number) => `/api/nomina/quincena?id=${id}`;
export const quincena = (id: number) => api<DetallePeriodo>(claveQuincena(id));
export const claveRecibo = (id: number) => `/api/nomina/recibo?id=${id}`;
export const recibo = (id: number) => api<ReciboDetalle>(claveRecibo(id));
export const calcularQuincena = (q: string) => escribir('calcular-quincena', { quincena: q });
export const aprobarQuincena = (id: number, nota = '') => escribir('aprobar-quincena', { id, nota });
export const reabrirQuincena = (id: number, nota: string) => escribir('reabrir-quincena', { id, nota });
export const exportarQuincena = (id: number, q: string) => descargarArchivo(`/api/nomina/exportar-quincena?id=${id}`, `nomina-${q}.csv`);
// ── nom-7: regalía pascual y bonificación ──
export const calcularEspecial = (d: { tipo: TipoEspecial; anio: number; utilidad?: number | null; nota?: string }) => escribir('calcular-especial', d);
export const ajusteRegalia = (d: { anio: number; empleado: number; base: number; nota: string }) => escribir('ajuste-regalia', d);
export const quitarAjusteRegalia = (anio: number, empleado: number) => escribir('quitar-ajuste-regalia', { anio, empleado });
export const claveRegaliaEstimada = (id: number) => `/api/nomina/regalia-estimada?empleado=${id}`;
export const regaliaEstimada = (id: number) => api<FilaRegalia | null>(claveRegaliaEstimada(id));
export const claveUtilidad = (anio: number) => `/api/nomina/utilidad?anio=${anio}`;
export const utilidad = (anio: number) => api<{ utilidad: number | null }>(claveUtilidad(anio));
/** El reporte impreso de la corrida: la API lo deja en la bitácora (lleva salarios). */
/** `doc` dice en la bitácora qué se imprimió (descargo o comunicación a Trabajo de la liquidación). */
export const reporteCorrida = (id: number, doc?: 'descargo' | 'dgt') =>
  api<DetallePeriodo>(`/api/nomina/quincena?id=${id}&reporte=1${doc ? `&doc=${doc}` : ''}`, { cache: 'no-store' });
// ── nom-8: salidas y liquidación ──
/** Registra la salida (o corrige los datos de la liquidación, con `id` = su corrida) y devuelve la corrida calculada. */
export const guardarSalida = (d: SalidaEntrada) => escribir('salida', d);
export const recalcularLiquidacion = (id: number) => escribir('recalcular-liquidacion', { id });
/** hon-4c2 (BTN-004): la corrida anulada deja de existir; se sale del detalle antes de refrescar, para no pedirlo otra vez (404). */
export const anularLiquidacion = async (id: number, nota: string, alSalir?: () => void) => {
  const r = await api<Respuesta>('/api/nomina/anular-liquidacion', { method: 'POST', body: JSON.stringify({ id, nota }) });
  alSalir?.();
  invalidar('/api/nomina/');
  return r;
};
export const dgtLiquidacion = (id: number, fecha: string) => escribir('dgt-liquidacion', { id, fecha });
// ── nom-6: banco de la nómina de cada centro ──
export interface DatosBanco { config: ConfigBancoNomina | null; fabrica: Record<Exclude<BancoNomina, 'propio'>, FormatoBanco>; editar: boolean }
export const CLAVE_BANCO = '/api/nomina/banco-config';
export const verBanco = () => api<DatosBanco>(CLAVE_BANCO);
export const guardarBanco = (d: ConfigBancoNomina) => escribir('banco-config', d);
// ── nom-4: pago ──
export const pagarRecibos = (d: PagarRecibos) => escribir('pagar-recibos', d);
export const volante = (id: number) => api<VolanteDatos>(`/api/nomina/volante?id=${id}`, { cache: 'no-store' });
export const enviarVolantes = (periodo: number, ids: number[] = []) => escribir('enviar-volantes', { periodo, ids } satisfies EnviarVolantesEntrada);
export const abrirVolantePublico = (t: string) =>
  api<VolanteDatos>('/api/publico/volante', { method: 'POST', body: JSON.stringify({ t }), headers: { Accept: 'application/json' } });
export const exportarBanco = (id: number, q: string) => descargarArchivo(`/api/nomina/exportar-banco?id=${id}`, `banco-nomina-${q}.csv`);
export const guardarParametro = (d: ParametroEntrada) => escribir('parametro', d);
export const guardarEscala = (d: EscalaEntrada) => escribir('escala', d);
// ── nom-7d: declaraciones ──
export const claveDeclaraciones = (mes: string) => `/api/nomina/declaraciones${mes ? `?mes=${mes}` : ''}`;
export const declaraciones = (mes: string) => api<DatosDeclaraciones>(claveDeclaraciones(mes));
export interface DatosConfigDecl {
  config: ConfigDecl; fabrica: Record<FormatoDecl, Plantilla>; campos: Record<FormatoDecl, Catalogo>;
  codigos: Record<FormatoDecl, Record<string, string>>; editar: boolean;
}
export const CLAVE_DECL = '/api/nomina/decl-config';
export const verConfigDecl = () => api<DatosConfigDecl>(CLAVE_DECL);
export const guardarConfigDecl = (d: ConfigDecl) => escribir('decl-config', d);
const qDecl = (tipo: TipoDecl, periodo: string) => `tipo=${tipo}&periodo=${periodo}`;
export const bajarDecl = (tipo: TipoDecl, periodo: string) =>
  descargarArchivo(`/api/nomina/decl-archivo?${qDecl(tipo, periodo)}`, `${tipo}-${periodo.slice(0, 7)}.txt`).then(() => invalidar('/api/nomina/'));
export interface DatosIr13 { anio: number; rnc: string; empresa: string; isr: number; filas: { documento: string; nombre: string; mes: number; gravable: number; exento: number; isr: number }[] }
export const ir13 = async (periodo: string) => {
  const r = await api<DatosIr13>(`/api/nomina/decl-archivo?${qDecl('ir13', periodo)}`, { cache: 'no-store' });
  invalidar('/api/nomina/');
  return r;
};
/** IR-17 (hon-4a1): resumen y detalle del mes; pedirlo queda en la bitácora. */
export const ir17 = async (periodo: string) => {
  const r = await api<DatosIr17>(`/api/nomina/decl-archivo?${qDecl('ir17', periodo)}`, { cache: 'no-store' });
  invalidar('/api/nomina/');
  return r;
};
export const presentarDecl = (d: { tipo: TipoDecl; periodo: string; confirmacion: string; fecha: string }) => escribir('decl-presentar', d);
export const pagarDecl = (d: { tipo: TipoDecl; periodo: string; origen: string; fecha: string; referencia: string }) => escribir('decl-pagar', d);
export const excluirNovedadTss = (d: { periodo: string; clave: string; motivo: string }) => escribir('decl-excluir', d);

// ── nom-8v: vacaciones, licencias y permisos ──
export type FiltrosAusencias = { estado: string; tipo: string; mes: string; empleado: string; p: number };
export const claveAusencias = (f: FiltrosAusencias) => `/api/nomina/ausencias?${qs(f)}`;
export const ausencias = (f: FiltrosAusencias) => api<ListaAusencias>(claveAusencias(f));
export interface MesAusencias { mes: string; desde: string; hasta: string; ausencias: AusenciaFila[]; feriados: string[]; sabado: boolean }
export const claveMesAusencias = (mes: string) => `/api/nomina/ausencias-mes?mes=${mes}`;
export const mesAusencias = (mes: string) => api<MesAusencias>(claveMesAusencias(mes));
export type SaldoAusencias = SaldoVacaciones & { pendientes: number; ingreso: string; hoy: string; historial: AusenciaFila[] };
export const claveSaldoAus = (empleado: number) => `/api/nomina/ausencia-saldo?empleado=${empleado}`;
export const saldoAus = (empleado: number) => api<SaldoAusencias>(claveSaldoAus(empleado));
export const contarDiasAus = (desde: string, hasta: string) => api<{ dias: number }>(`/api/nomina/ausencia-dias?desde=${desde}&hasta=${hasta}`);
export const citasAusencia = (id: number) => api<CitaChoque[]>(`/api/nomina/ausencia-citas?id=${id}`, { cache: 'no-store' });
export const guardarAusencia = (d: AusenciaEntrada) => escribir('ausencia', d);
export const revisarAusencias = (ids: number[], decision: 'aprobar' | 'rechazar', nota: string | null = null) => escribir('revisar-ausencias', { ids, decision, nota });
export const anularAusencia = (id: number, nota: string) => escribir('anular-ausencia', { id, nota });
export const quitarAusencia = (id: number) => escribir('quitar-ausencia', { id });
export const cobroSubsidio = (d: { id: number; monto: number; fecha: string }) => escribir('cobro-subsidio', d);

// nom-9 · Reportes (D1, D5, D7): la misma consulta sirve a la pestaña de Nómina y al módulo Reportes
export type FiltroRepNom = { tipo: TipoReporteNom; desde: string; hasta: string; por: AgruparCosto };
const qRep = (f: FiltroRepNom) => new URLSearchParams({ tipo: f.tipo, desde: f.desde, hasta: f.hasta, por: f.por }).toString();
export const claveReporteNom = (f: FiltroRepNom) => `/api/nomina/reporte?${qRep(f)}`;
export const reporteNom = (f: FiltroRepNom) => api<ReporteNomina>(claveReporteNom(f));
export const imprimirReporteNomDatos = (f: FiltroRepNom) => api<ReporteNomina>(`/api/nomina/reporte?${qRep(f)}&imprimir=1`, { cache: 'no-store' });
export const exportarReporteNom = (f: FiltroRepNom) => descargarArchivo(`/api/nomina/exportar-reporte?${qRep(f)}`, `nomina-${f.tipo}-${f.hasta}.csv`);
