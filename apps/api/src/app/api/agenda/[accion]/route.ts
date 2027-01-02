import { segurosDe } from '@/modulos/seguros/ars';
import { coberturaSugerida } from '@/modulos/seguros/tarifas';
import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { cambiarEstado, flujo, volverALlamar } from '@/modulos/agenda/escribir';
import { anio, buscar, cita, opciones } from '@/modulos/agenda/leer';
import { disponibilidad, huecos, primerHueco } from '@/modulos/agenda/disponibilidad';
import { pacientesCita } from '@/modulos/agenda/pacientes';
import { estadoEspera, guardarEspera, listaEspera } from '@/modulos/agenda/espera';
import { eliminarCita, guardarCita, moverCita } from '@/modulos/agenda/guardar';
import { restaurarCita } from '@/modulos/agenda/restaurar';
import { accionSerie, previaSerie } from '@/modulos/agenda/serie';
import { anularCobro, cobrar, corregirCobro, metodosPago } from '@/modulos/agenda/cobros';
import { recibo, ticket } from '@/modulos/agenda/impresos';
import { cierre, cierreImpreso } from '@/modulos/agenda/cierre';
import { produccion } from '@/modulos/agenda/produccion';
import { completarFacturas, porRevisar } from '@/modulos/agenda/porRevisar';
import { autoCierre, guardarCierreAuto } from '@/modulos/agenda/cierreAuto';
import { resumen } from '@/modulos/agenda/resumen';
import { exigir, log, puede, type Quien } from '@/modulos/agenda/comun';
import { exigirCitaPropia, exigirPacienteVisible, medicoPropio } from '@/modulos/agenda/propias';
import { papeleraHoy } from '@/modulos/agenda/papelera';
import { reporteAnual } from '@/modulos/agenda/reporteAnual';
import { exportarCitas } from '@/modulos/agenda/exportar';
import { crearEnlaceTv, enlaceTv, llamadoPrueba } from '@/modulos/agenda/tv/enlace';
import { exportarResumen, guardarMeta } from '@/modulos/agenda/resumenExtra';
import { resumenDiarioPrueba } from '@/modulos/agenda/avisos/resumenDiario';
import { estadoAvisos, recordatorioManual, smsManual } from '@/modulos/agenda/avisos/disparos';
import { esquema, guardarAvisos } from '@/modulos/agenda/avisos/programados';
import { leerAjustes } from '@/modulos/agenda/avisos/ajustes';
import { idempotente } from '@/lib/idempotencia';
import { leerObjeto } from '@/lib/cuerpo';
import { porAccion } from '@/lib/esquema';
import { esquemasAgenda, TOPE_AGENDA } from '@/modulos/agenda/esquemas';
import { eventosDe, kpisHoy, pantallaAgenda } from '@/modulos/agenda/pantalla';
import { enCentro } from '@/modulos/ponche/en-centro';

export const runtime = 'nodejs';
/** ag-1c: salas y equipos de los estudios elegidos («1,4»). */
const recs = (v: string | null) => (v ?? '').split(',').map(Number).filter((x) => Number.isInteger(x) && x > 0).slice(0, 20);
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };
/** Lecturas que se limitan al médico propio con el parámetro `medico` (SEG-AG-013). */
/** SEG-AG-002: abre la ficha de cualquier paciente quien ve pacientes o agenda citas (necesita elegirlo); el resto, solo con cita visible. */
const fichaLibre = (q: Quien) => puede(q, 'puede_ver_pacientes') || puede(q, 'puede_crear_citas') || puede(q, 'puede_editar_citas');
const LISTAS_PROPIAS = new Set(['eventos', 'pantalla', 'resumen', 'exportar', 'cierre']);
const dur = (v: string | null) => Math.max(5, Math.min(480, Number(v) || 30));


/** GET /api/agenda/:accion — lecturas de la Agenda. */
export const GET = conAuth<P>('puede_ver_citas', async (req, ctx, { accion }) => {
  const s = new URL(req.url).searchParams;
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  // SEG-AG-013 (Carlos, 29-dic-2026): el médico ve solo sus citas; el filtro lo pone el servidor
  const propio = await medicoPropio(q);
  if (propio && LISTAS_PROPIAS.has(accion)) s.set('medico', String(propio));
  if (propio && accion === 'cita') await exigirCitaPropia(Number(s.get('id')) || 0, propio);
  if (propio && (accion === 'reporte_anual' || accion === 'produccion')) exigir(false, 'Esta vista reúne las citas de todos los médicos.');
  const r: Record<string, () => Promise<unknown>> = {
    opciones: () => opciones(q),
    eventos: () => eventosDe(s),
    cita: () => cita(Number(s.get('id')) || 0, q),
    kpis: () => kpisHoy(),
    pantalla: () => pantallaAgenda(q, s), // cap-2 (LAT-005): todo lo de la Agenda en una petición
    anio: () => anio(Number(s.get('year')) || 0, propio),
    papelera_hoy: () => papeleraHoy(q),
    tv_enlace: () => enlaceTv(q),
    // SEG-AG-001 (auditoría 29-dic-2026): trae montos, cédulas y cuentas de todo el año: pide «Ver facturas» y queda en la bitácora
    reporte_anual: async () => {
      exigir(puede(q, 'puede_ver_facturas'), 'El reporte anual trae montos: pide el permiso «Ver facturas».');
      const anio = Number(s.get('anio')) || 0, d = await reporteAnual(anio);
      await log(q, 'exportar', `Reporte anual de citas ${anio || 'del año en curso'}`, peticionDe(req));
      return d;
    },
    exportar: () => exportarCitas(q, s, peticionDe(req)),
    cierre_auto_estado: () => autoCierre(q),
    resumen: () => resumen(s.get('desde'), s.get('hasta'), Number(s.get('medico')) || 0, q),
    buscar: async () => ({ rows: await buscar(s.get('q') ?? '', propio) }),
    disponibilidad: () => disponibilidad(s.get('fecha') ?? '', dur(s.get('duracion')), Number(s.get('medico')) || null, Number(s.get('excluir')) || null, recs(s.get('recursos'))),
    huecos: () => huecos(s.get('fecha') ?? '', Number(s.get('medico')) || null),
    primer_hueco: () => primerHueco(s.get('desde') ?? '', dur(s.get('duracion')), Number(s.get('medico')) || null, Number(s.get('excluir')) || null, recs(s.get('recursos'))),
    lista_espera: async () => ({ rows: await listaEspera() }),
    pacientes: async () => ({ rows: await pacientesCita(s.get('q') ?? '', Number(s.get('id')) || 0, { libre: fichaLibre(q), medico: propio }) }),
    seguros: async () => { // fin-9a: los seguros del paciente para la cita (SEG-AG-002: solo de un paciente con cita visible)
      const pac = Number(s.get('paciente')) || 0;
      await exigirPacienteVisible(pac, fichaLibre(q), propio);
      return segurosDe(pac);
    },
    cobertura: () => coberturaSugerida(Number(s.get('ars')) || 0, recs(s.get('items')), s.get('plan') ?? ''), // fin-9b: tarifario de la ARS para llenar la cita
    metodos_pago: () => metodosPago(),
    recibo: () => recibo(q, Number(s.get('id')) || 0, peticionDe(req)),
    ticket: () => ticket(q, Number(s.get('id')) || 0, peticionDe(req)),
    cierre: () => cierre(q, s),
    produccion: () => produccion(q, s),
    por_revisar: () => porRevisar(q),
    en_centro: async () => ({ rows: await enCentro() }), // pon-4b (A12)
    avisos: async () => ({ ...(await estadoAvisos()), esquema: await esquema(), ...(await leerAjustes()) }),
  };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

/** POST /api/agenda/:accion — escrituras (cada una revisa su permiso y queda en la bitácora y el historial de la cita). */
export const POST = conAuth<P>('puede_ver_citas', async (req, ctx, { accion }) => {
  const i = porAccion(esquemasAgenda, accion, await leerObjeto(req, TOPE_AGENDA)); // N3-03
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  const p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = {
    estado: () => cambiarEstado(q, i, p),
    flujo: () => flujo(q, i, p),
    llamar: () => volverALlamar(q, i, p),
    guardar: () => guardarCita(q, i, p),
    mover: () => moverCita(q, i, p),
    serie_previa: () => previaSerie(q, i), serie_accion: () => accionSerie(q, i, p), // ag-1d: citas repetidas
    eliminar: () => eliminarCita(q, i, p),
    restaurar: () => restaurarCita(q, i, p),
    espera_guardar: () => guardarEspera(q, i, p),
    espera_estado: () => estadoEspera(q, i, p),
    cobrar: () => cobrar(q, i, p),
    anular_cobro: () => anularCobro(q, i, p),
    corregir_cobro: () => corregirCobro(q, i, p),
    completar_facturas: () => completarFacturas(q, p),
    cierre_impreso: () => cierreImpreso(q, i, p),
    recordatorio: () => recordatorioManual(q, i, p),
    sms_manual: () => smsManual(q, i, p),
    avisos_guardar: () => guardarAvisos(q, i, p),
    cierre_auto: () => guardarCierreAuto(q, i, p),
    tv_enlace: () => crearEnlaceTv(q, p),
    llamar_prueba: () => llamadoPrueba(q, p),
    resumen_diario_prueba: () => resumenDiarioPrueba(q, p),
    resumen_meta: () => guardarMeta(q, i, p), // tanda L: meta de citas por día del Resumen
    resumen_pdf: () => exportarResumen(q, i, p),
  };
  if (!w[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await idempotente(req, ctx.usuarioId, `agenda.${accion}`, i, w[accion]), SIN_CACHE); // fin-14b
});
