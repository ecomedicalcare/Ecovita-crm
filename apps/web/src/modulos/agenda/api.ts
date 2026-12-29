import type { AnioAgenda, DetalleCita, EventosAgenda, KpisAgenda, OpcionesAgenda, ResumenAgenda } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Llamadas de la Agenda (api-agenda.php → /api/agenda/:accion). */
const B = '/api/agenda/';
export interface FiltrosAgenda { estado: string; origen: string; medico: number; buscar: string }
export const FILTROS_INICIO: FiltrosAgenda = { estado: '', origen: '', medico: 0, buscar: '' };
const qs = (o: Record<string, string | number | null | undefined>) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v !== 0 && v != null).map(([k, v]) => [k, String(v)])).toString();

export const CLAVE_OPCIONES = `${B}opciones`;
export const opciones = () => api<OpcionesAgenda>(CLAVE_OPCIONES);
export const claveEventos = (vista: string, fecha: string, f: FiltrosAgenda, desde?: string, hasta?: string) =>
  `${B}eventos?${qs({ vista, fecha, desde, hasta, ...f })}`;
export const eventos = (clave: string) => api<EventosAgenda>(clave);
/** pon-4b (A12): médicos que también son empleados y ya marcaron su entrada hoy. */
export const CLAVE_EN_CENTRO = `${B}en_centro`;
export const enCentro = () => api<{ rows: { medico_id: number; desde: string }[] }>(CLAVE_EN_CENTRO).then((r) => r.rows);
export const CLAVE_KPIS = `${B}kpis`;
export const kpis = () => api<KpisAgenda>(CLAVE_KPIS);
export const claveResumen = (desde: string, hasta: string, medico = 0) => `${B}resumen?${qs({ desde, hasta, medico })}`;
export const resumen = (clave: string) => api<ResumenAgenda>(clave);
/** Tanda L: meta de citas por día (0 la quita) y el registro en la bitácora del PDF del Resumen. */
export const guardarMetaResumen = (meta: number) => enviar<{ ok: true; msg: string; meta: number }>('resumen_meta', { meta });
export const exportarResumenPdf = (desde: string, hasta: string, medico: number) =>
  api<{ nombre: string; direccion: string; telefono: string; logo: string | null }>(`${B}resumen_pdf`, { method: 'POST', body: JSON.stringify({ desde, hasta, medico }) });
export const claveAnio = (y: number) => `${B}anio?year=${y}`;
export const anio = (y: number) => api<AnioAgenda>(claveAnio(y));
export const claveCita = (id: number) => `${B}cita?id=${id}`;
export const cita = (id: number) => api<DetalleCita>(claveCita(id));
export interface Hallazgo { id: number; nombre: string; estudio: string | null; telefono: string | null; fecha: string; estado: string; medico: string | null }
export const buscar = (q: string) => api<{ rows: Hallazgo[] }>(`${B}buscar?${qs({ q })}`).then((r) => r.rows);

/**
 * Escritura: al terminar se refresca lo de la Agenda que está en pantalla, menos los catálogos (médicos, estudios,
 * horarios, métodos de pago), que ninguna acción de la Agenda cambia (cap-2: menos peticiones después de guardar).
 */
export async function enviar<T = { ok: true; msg: string }>(accion: string, datos: Record<string, unknown>): Promise<T> {
  const r = await api<T>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(datos) });
  invalidar(B, [CLAVE_OPCIONES, CLAVE_METODOS]);
  return r;
}


/* ── Ronda agenda-2: crear / editar / mover, disponibilidad, huecos, pacientes y lista de espera ── */
export interface PacienteCita {
  id: number; codigo: string | null; nombre: string; apellido: string; documento: string | null; telefono: string | null; email: string | null;
  direccion: string | null; fecha_nacimiento: string | null; sexo: string | null; nacionalidad: string | null; ultima_cita: string | null; total_citas: number;
}
/** fin-9a: los seguros del paciente (el principal primero). */
export const seguros = (paciente: number) => api<import('@ecovita/shared').SeguroPaciente[]>(`${B}seguros?${qs({ paciente })}`);
/** fin-9b: lo que cubre la ARS de cada estudio según su tarifario. */
export const coberturaArs = (ars: number, items: string, plan = '') =>
  api<{ item_id: number; tipo: 'porcentaje' | 'monto'; valor: number; requiere_autorizacion: boolean }[]>(`${B}cobertura?${qs({ ars, items, plan })}`);
export const pacientes = (q: string, id = 0) => api<{ rows: PacienteCita[] }>(`${B}pacientes?${qs({ q, id })}`).then((r) => r.rows);
export interface Slot { hora: string; disponible: boolean }
/** ag-1c: `recursos` = las salas o equipos de los estudios elegidos («1,4»): un horario donde ya están ocupados no sale libre. */
export const disponibilidad = (fecha: string, duracion: number, medico: number, excluir: number, recursos = '') =>
  api<{ slots: Slot[]; mensaje: string }>(`${B}disponibilidad?${qs({ fecha, duracion, medico, excluir, recursos })}`);
export const primerHueco = (desde: string, duracion: number, medico: number, excluir: number, recursos = '') =>
  api<{ encontrado: boolean; primero?: { fecha: string; hora: string }; opciones?: { fecha: string; hora: string }[]; mensaje?: string }>(`${B}primer_hueco?${qs({ desde, duracion, medico, excluir, recursos })}`);
export const claveHuecos = (fecha: string, medico: number) => `${B}huecos?${qs({ fecha, medico })}`;
export const huecos = (fecha: string, medico: number) => api<{ huecos: { desde: string; hasta: string; minutos: number }[]; mensaje: string }>(claveHuecos(fecha, medico));
export interface EnEspera {
  id: number; cita_id: number | null; paciente_id: number | null; nombre: string; telefono: string | null; email: string | null; estudio: string | null;
  medico_id: number | null; medico: string | null; preferencia: string; notas: string | null; estado: string; creado: string; cita_fecha: string | null;
}
export const CLAVE_ESPERA = `${B}lista_espera`;
export const listaEspera = () => api<{ rows: EnEspera[] }>(CLAVE_ESPERA).then((r) => r.rows);
export type RespGuardar = { ok: true; id?: number; msg: string } | { ok: false; conflicto: true; choque: { id: number; nombre: string; fecha: string }; msg: string };

/* ── Ronda agenda-3: cobros, recibo, ticket de turno y cierre de caja ── */
export interface MetodosPago {
  facturar: boolean;
  tipos: { id: number; nombre: string; referencia: boolean; restringe: 'cualquiera' | 'caja' | 'banco' }[];
  cuentas: { tipo: 'caja' | 'banco'; id: number; nombre: string; detalle: string }[];
}
export const CLAVE_METODOS = `${B}metodos_pago`;
export const metodosPago = () => api<MetodosPago>(CLAVE_METODOS);
export interface Posteo { generado: boolean; asiento_id: number | null; periodo_ajustado: boolean; motivo: string | null; numero: string | null }
/** ag-1b: `ok: false` con `duplicado` = antes de cobrar (y crear su ficha) hay que preguntar si ya está registrado. */
export type RespCobro = { ok: boolean; duplicado?: import('@ecovita/shared').ResultadoDup; paciente_id?: number | null; msg: string; asiento?: Posteo | null; factura?: { id: number; numero: string; ncf: string } | null; factura_error?: string };
export interface Papel { ancho: 58 | 80; conLogo: boolean; logo: string | null; clinica: string; rnc: string; direccion: string; telefono: string; especialidad: string }
export interface Recibo {
  papel: Papel; numero: string; pago: string; cita: string; paciente: string; documento: string | null; lineas: { estudio: string; costo: number }[];
  subtotal: number; total: number; descuento: number; motivoDescuento: string | null; /** ag-2e: quién aplicó el descuento. */ descuentoPor?: string | null; metodo: string; cuenta: string; cobro: string | null;
}
export const recibo = (id: number) => api<Recibo>(`${B}recibo?id=${id}`);
export interface Ticket { papel: Papel; turno: string; delante: number | null; nombre: string | null; estudio: string | null; medico: string | null; cita: string | null; llegada: string; mensaje: string; pie: string }
export const ticket = (id: number) => api<Ticket>(`${B}ticket?id=${id}`);
export type PeriodoCierre = 'dia' | 'semana' | 'mes' | 'anio' | 'rango';
export interface FiltroCierre { p: PeriodoCierre; f: string; desde: string; hasta: string; metodo: number; medico: number; nombres: boolean; excluir: number[] }
export interface Cierre {
  /** Quien imprime el cierre (sale en el recibo, como el CRM). */
  quien: string;
  p: PeriodoCierre; desde: string; hasta: string; etiqueta: string; titulo: string; filtros: string[]; porMes: boolean; nombres: boolean;
  total: number; n: number; nTodos: number; pacientes: number; porCobrar?: { n: number; total: number }; mejor: { k: string; n: number; total: number } | null;
  metodos: { nombre: string; id: number; n: number; pac: number; total: number; bancos: { nombre: string; n: number; pac: number; total: number }[] }[];
  serie: { k: string; n: number; total: number }[];
  cobros: { id: number; nombre: string | null; metodo: string; banco: string; monto: number; f: string; entra: boolean; pac: number }[];
  papel: Papel; anterior: number; auto: AutoCierre;
  /** ag-2e / H15: turnos de caja abiertos que pueden cambiar el cierre (el impreso sale «PRELIMINAR»). */ abiertos?: number;
}
export interface AutoCierre { activo: boolean; hora: string; montos: boolean; configurar: boolean }
export const claveCierre = (x: FiltroCierre) =>
  `${B}cierre?${qs({ p: x.p, f: x.f, desde: x.p === 'rango' ? x.desde : '', hasta: x.p === 'rango' ? x.hasta : '', metodo: x.metodo, medico: x.medico, nombres: x.nombres ? '' : '0', excluir: x.excluir.join(',') })}`;
export const cierre = (clave: string) => api<Cierre>(clave);
/** ag-2d §4.4: producción por médico y estudio del período (pide «Ver facturas»). */
export const claveProduccion = (x: FiltroCierre) => `${B}produccion?${qs({ p: x.p, f: x.f, desde: x.p === 'rango' ? x.desde : '', hasta: x.p === 'rango' ? x.hasta : '' })}`;
export const produccion = (clave: string) => api<import('@ecovita/shared').ProduccionMedicos>(clave, { cache: 'no-store' });

/* ── Ronda agenda-4a: avisos al paciente (correo, SMS, WhatsApp) y recordatorios programados ── */
export interface Disparo { clave: string; horas_antes: number; etiqueta: string; canal: 'email' | 'whatsapp' | 'sms'; activo: boolean }
export interface Avisos {
  correo: boolean; sms: boolean; whatsapp: boolean; automaticos: boolean; recordatorios: boolean; esquema: Disparo[];
  mes: { canal: string; estado: string; n: number }[]; textos: Record<string, string>; eventos: Record<string, boolean>;
}
export const CLAVE_AVISOS = `${B}avisos`;
export const avisos = () => api<Avisos>(CLAVE_AVISOS);

/* ── Ronda agenda-4b: pantalla de turnos de la sala ── */
export const enlaceTv = () => api<import('@ecovita/shared').EnlaceTv>(`${B}tv_enlace`, { cache: 'no-store' });
export const crearEnlaceTv = () => api<{ ok: true; msg: string; token: string }>(`${B}tv_enlace`, { method: 'POST', body: '{}' });
export const llamadoPrueba = () => api<{ ok: true; msg: string }>(`${B}llamar_prueba`, { method: 'POST', body: '{}' });
export const urlTv = (token?: string | null) => `${location.origin}/tv${token ? `?t=${token}` : ''}`;
