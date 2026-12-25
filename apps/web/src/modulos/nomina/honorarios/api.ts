import type { FiltroRepHon, ReporteHonorarios, ConstanciaEntrada, ConstanciaRetencion, DatosConstancias, ComprobantePagoLiq, ConfigHonorarios, DatosCfgHonorarios, DocumentoHonorario, EnviarLiqEntrada, AjusteLiqEntrada, AprobarLiqEntrada, PagarLiqEntrada, DatosLiqHonorarios, DetalleLiqHonorario, ImpresionLiqHonorario, ObjecionLiqEntrada, ResolverObjecionEntrada, AcuerdoHonorarioEntrada, DatosHonorarios, DatosProduccion, DatosQuienFactura, MedicoArsEntrada, DatosSimulacion, HistorialHonorarios, PruebaHonorario, ReglaHonorarioEntrada } from '@ecovita/shared';
import { api, descargarArchivo } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Honorarios (hon-1): claves de consulta y llamadas. Cada escritura invalida /api/honorarios/. */
export const CLAVE_HONORARIOS = '/api/honorarios/acuerdos';
export const honorarios = () => api<DatosHonorarios>(CLAVE_HONORARIOS);
export const claveHistorial = (medico: number) => `/api/honorarios/historial?medico=${medico}`;
export const historial = (clave: string) => api<HistorialHonorarios>(clave);

type Respuesta = { mensaje: string };
async function escribir(accion: string, cuerpo: unknown): Promise<Respuesta> {
  const r = await api<Respuesta>(`/api/honorarios/${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) });
  invalidar('/api/honorarios/');
  invalidar('/api/mis-honorarios/'); // hon-4c2 (CON-005): el portal del médico ve lo mismo
  return r;
}
export const guardarRegla = (r: ReglaHonorarioEntrada) => escribir('regla', r);
export const quitarRegla = (id: number, desde: string) => escribir('quitar-regla', { id, desde });
export const guardarAcuerdo = (a: AcuerdoHonorarioEntrada) => escribir('acuerdo', a);

// hon-1b (H10): el simulador. Lee los cobros del período; el cálculo se hace aquí con la regla de prueba (shared).
export const claveSimular = (medico: number, desde: string, hasta: string) =>
  `/api/honorarios/simular?${new URLSearchParams({ medico: String(medico), desde, hasta })}`;
export const simular = (clave: string) => api<DatosSimulacion>(clave);
export const exportarSimulacion = (medico: number, desde: string, hasta: string, prueba: PruebaHonorario | null) =>
  descargarArchivo(`/api/honorarios/exportar-simulacion?${new URLSearchParams({ medico: String(medico), desde, hasta, ...(prueba ? { prueba: JSON.stringify(prueba) } : {}) })}`,
    `honorarios-${desde}-a-${hasta}.csv`);

// hon-2a (A1, A2): quién le factura a cada ARS lo de cada médico, y lo que dicen las citas para sugerirlo.
export const CLAVE_QUIEN_FACTURA = '/api/honorarios/quien-factura';
export const quienFactura = () => api<DatosQuienFactura>(CLAVE_QUIEN_FACTURA);
export const guardarMedicoArs = (x: MedicoArsEntrada) => escribir('medico-ars', x);
export const quitarMedicoArs = (medico_id: number, ars_id: number) => escribir('quitar-medico-ars', { medico_id, ars_id });

// hon-2b (A3): la producción de todos los médicos en un período; el cálculo se hace aquí con shared (el mismo de la exportación).
export const claveProduccion = (desde: string, hasta: string) => `/api/honorarios/produccion?${new URLSearchParams({ desde, hasta })}`;
export const produccion = (clave: string) => api<DatosProduccion>(clave);
export const exportarProduccion = (desde: string, hasta: string, medico = 0) =>
  descargarArchivo(`/api/honorarios/exportar-produccion?${new URLSearchParams({ desde, hasta, ...(medico ? { medico: String(medico) } : {}) })}`,
    `produccion-honorarios-${desde}-a-${hasta}.csv`);

// hon-3a (L1–L7, L12): liquidaciones del mes. El PDF lo pide la API para dejarlo en la bitácora.
export const claveLiquidaciones = (mes: string) => `/api/honorarios/liquidaciones?mes=${mes}`;
export const liquidaciones = (clave: string) => api<DatosLiqHonorarios>(clave);
export const claveLiquidacion = (id: number) => `/api/honorarios/liquidacion?id=${id}`;
export const liquidacion = (clave: string) => api<DetalleLiqHonorario>(clave);
export const impresionLiquidacion = (id: number) => api<ImpresionLiqHonorario>(`/api/honorarios/imprimir-liquidacion?id=${id}`);
export const calcularLiquidaciones = (mes: string, medico_id?: number) => escribir('calcular-liquidaciones', { mes, ...(medico_id ? { medico_id } : {}) });
export const ajusteLiquidacion = (x: AjusteLiqEntrada) => escribir('ajuste-liquidacion', x);
export const quitarAjusteLiquidacion = (id: number) => escribir('quitar-ajuste-liquidacion', { id });
export const objecionLiquidacion = (x: ObjecionLiqEntrada) => escribir('objecion-liquidacion', x);
export const resolverObjecion = (x: ResolverObjecionEntrada) => escribir('resolver-objecion', x);
export const aprobarLiquidacion = async (x: AprobarLiqEntrada) => { const r = await escribir('aprobar-liquidacion', x); invalidar('/api/compras'); return r; };
// hon-3b: el pago sale por Compras; se invalidan también Compras y Tesorería
export const pagarLiquidacion = async (x: PagarLiqEntrada) => { const r = await escribir('pagar-liquidacion', x); invalidar('/api/compras'); invalidar('/api/tesoreria'); invalidar('/api/nomina/'); return r; }; // CON-005: también el IR-17 de Declaraciones
export const anularLiquidacion = (id: number, motivo: string) => escribir('anular-liquidacion', { id, motivo });

// hon-3b2: comprobante de pago, envío al médico por enlace privado y Configuraciones › Honorarios
export const impresionPagoLiquidacion = (id: number) => api<ComprobantePagoLiq>(`/api/honorarios/imprimir-pago-liquidacion?id=${id}`, { cache: 'no-store' });
export const enviarLiquidacion = (x: EnviarLiqEntrada) => escribir('enviar-liquidacion', x);
export const CLAVE_CFG_HONORARIOS = '/api/honorarios/config';
export const cfgHonorarios = () => api<DatosCfgHonorarios>(CLAVE_CFG_HONORARIOS);
export const guardarCfgHonorarios = (x: ConfigHonorarios) => escribir('config', x);
export const abrirHonorarioPublico = (t: string) =>
  api<DocumentoHonorario>('/api/publico/honorario', { method: 'POST', body: JSON.stringify({ t }), headers: { Accept: 'application/json' } });

// hon-4a2 (P6): constancia anual de retención por médico y año; imprimirla o mandarla queda en la bitácora
export const claveConstancias = (anio: number) => `/api/honorarios/constancias?anio=${anio}`;
export const constancias = (clave: string) => api<DatosConstancias>(clave);
export const impresionConstancia = (x: ConstanciaEntrada) =>
  api<ConstanciaRetencion>(`/api/honorarios/imprimir-constancia?medico=${x.medico_id}&anio=${x.anio}`, { cache: 'no-store' });
export const enviarConstancia = (x: ConstanciaEntrada) => escribir('enviar-constancia', x);

// hon-4c (P10): reportes de honorarios por médico y por estudio; exportar queda en la bitácora estricta
const qRepHon = (f: FiltroRepHon) => new URLSearchParams(f).toString();
export const claveRepHon = (f: FiltroRepHon) => `/api/honorarios/reporte?${qRepHon(f)}`;
export const reporteHon = (f: FiltroRepHon) => api<ReporteHonorarios>(claveRepHon(f));
export const exportarRepHon = (f: FiltroRepHon) => descargarArchivo(`/api/honorarios/exportar-reporte?${qRepHon(f)}`, `honorarios-${f.tipo}-${f.desde}-a-${f.hasta}.csv`);
