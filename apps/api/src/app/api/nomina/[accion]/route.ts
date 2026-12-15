import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { quitarDocumento, subirDocumento, verDocumento } from '@/modulos/nomina/documentos';
import {
  cambiarSalario, darBaja, eliminarEmpleado, guardarDependiente, guardarEmpleado, guardarFormacion, quitarFila, reactivar,
} from '@/modulos/nomina/empleados-escribir';
import { enlaces, estructura, fichaEmpleado, listarEmpleados } from '@/modulos/nomina/empleados-leer';
import { eliminarEstructura, guardarCargo, guardarCentro, guardarDepartamento } from '@/modulos/nomina/estructura';
import { importarEmpleados } from '@/modulos/nomina/importar';
import { parametros } from '@/modulos/nomina/leer';
import { confirmarCategoria, resumen, sugerencia } from '@/modulos/nomina/resumen';
import { exigirDetalle, exigirEditar } from '@/modulos/nomina/comun';
import { catalogoNomina, guardarConcepto, listarConceptos } from '@/modulos/nomina/conceptos';
import { guardarNovedad, listarNovedades, quitarNovedad, revisarNovedades } from '@/modulos/nomina/novedades';
import { abonar, desembolsar } from '@/modulos/nomina/prestamos-dinero';
import { anularPrestamo, crearPrestamo, pausarCuota, revisarPrestamo } from '@/modulos/nomina/prestamos-escribir';
import { listarPrestamos, resumenNovedades, topeEmpleado, verPrestamo } from '@/modulos/nomina/prestamos-leer';
import { guardarEscala, guardarParametro } from '@/modulos/nomina/parametros-escribir';
import { aprobarQuincena, calcularQuincena, reabrirQuincena } from '@/modulos/nomina/quincenas-escribir';
import { guardarConfigBanco, verConfigBanco } from '@/modulos/nomina/banco-formato';
import { exportarBanco } from '@/modulos/nomina/quincenas-banco';
import { pagarRecibos } from '@/modulos/nomina/quincenas-pago';
import { exportarDecl, excluirNovedad, presentarDecl } from '@/modulos/nomina/declaraciones-escribir';
import { guardarConfigDecl, verConfigDecl, verDeclaraciones } from '@/modulos/nomina/declaraciones-leer';
import { pagarDecl } from '@/modulos/nomina/declaraciones-pago';
import { anularAusencia, cobrarSubsidio, guardarAusencia, quitarAusencia, revisarAusencias } from '@/modulos/nomina/ausencias-escribir';
import { citasAusencia, contarDias, listarAusencias, mesAusencias, saldoAusencias } from '@/modulos/nomina/ausencias-leer';
import { enviarVolantes, verVolante } from '@/modulos/nomina/quincenas-volante';
import { exportarQuincena, listarQuincenas, verQuincena, verRecibo } from '@/modulos/nomina/quincenas-leer';
import { verReporte } from '@/modulos/nomina/reportes';
import { exportarReporte, reporteParaImprimir } from '@/modulos/nomina/reportes-exportar';
import { ajustarBaseRegalia, calcularEspecial, quitarAjusteRegalia, regaliaEstimada } from '@/modulos/nomina/especiales-escribir';
import { utilidadContable } from '@/modulos/nomina/especiales-datos';
import { anularLiquidacion, comunicadaDgt, guardarSalida, recalcularLiquidacion } from '@/modulos/nomina/liquidacion-escribir';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** GET /api/nomina/:accion — lecturas de Nómina (puede_ver_nomina). El documento sale como archivo, con bitácora. */
export const GET = conAuth<P>('puede_ver_nomina', async (req, ctx, { accion }) => {
  const s = new URL(req.url).searchParams;
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  const r: Record<string, () => Promise<unknown>> = {
    parametros: () => parametros(), resumen: () => resumen(q), categoria: () => sugerencia(q),
    empleados: () => listarEmpleados(q, s), empleado: () => fichaEmpleado(q, Number(s.get('id')) || 0),
    estructura: () => estructura(), enlaces: () => enlaces(),
    conceptos: () => listarConceptos(), novedades: () => listarNovedades(q, s), prestamos: () => listarPrestamos(q, s),
    prestamo: () => verPrestamo(q, Number(s.get('id')) || 0), tope: () => { exigirEditar(q); return topeEmpleado(Number(s.get('empleado')) || 0); },
    'resumen-novedades': () => resumenNovedades(), catalogo: () => catalogoNomina(q),
    quincenas: () => listarQuincenas(), quincena: () => verQuincena(q, Number(s.get('id')) || 0, s.get('reporte') === '1' ? peticionDe(req) : undefined, s.get('doc')),
    'regalia-estimada': () => { exigirDetalle(q); return regaliaEstimada(Number(s.get('empleado')) || 0); },
    utilidad: () => { exigirEditar(q); return utilidadContable(Number(s.get('anio')) || 0).then((utilidad) => ({ utilidad })); },
    recibo: () => verRecibo(q, Number(s.get('id')) || 0), 'exportar-quincena': () => exportarQuincena(q, Number(s.get('id')) || 0, peticionDe(req)),
    'banco-config': () => verConfigBanco(q),
    declaraciones: () => verDeclaraciones(q, s), 'decl-config': () => verConfigDecl(q), 'decl-archivo': () => exportarDecl(q, s, peticionDe(req)),
    ausencias: () => listarAusencias(q, s), 'ausencias-mes': () => mesAusencias(q, s), 'ausencia-saldo': () => saldoAusencias(Number(s.get('empleado')) || 0),
    'ausencia-dias': () => contarDias(s), 'ausencia-citas': () => citasAusencia(q, Number(s.get('id')) || 0),
    volante: () => verVolante(q, Number(s.get('id')) || 0, peticionDe(req)),
    'exportar-banco': () => exportarBanco(q, Number(s.get('id')) || 0, peticionDe(req)),
    documento: () => verDocumento(q, Number(s.get('id')) || 0, s.get('descargar') === '1', peticionDe(req)),
    reporte: () => (s.get('imprimir') === '1' ? reporteParaImprimir(q, s, peticionDe(req)) : verReporte(q, s)), 'exportar-reporte': () => exportarReporte(q, s, peticionDe(req)),
  };
  const hacer = Object.hasOwn(r, accion) ? r[accion] : undefined;
  if (!hacer) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  const v = await hacer();
  return v instanceof Response ? v : json(v, SIN_CACHE);
});

/** POST /api/nomina/:accion — escrituras; cada servicio revisa el permiso fino y deja la bitácora. */
export const POST = conAuth<P>('puede_ver_nomina', async (req, ctx, { accion }) => {
  const i = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  const p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = {
    'guardar-empleado': () => guardarEmpleado(q, i, p), salario: () => cambiarSalario(q, i, p), baja: () => darBaja(q, i, p),
    reactivar: () => reactivar(q, i, p), 'eliminar-empleado': () => eliminarEmpleado(q, i, p),
    dependiente: () => guardarDependiente(q, i, p), formacion: () => guardarFormacion(q, i, p), 'quitar-fila': () => quitarFila(q, i, p),
    'subir-documento': () => subirDocumento(q, i, p), 'quitar-documento': () => quitarDocumento(q, i, p),
    departamento: () => guardarDepartamento(q, i, p), cargo: () => guardarCargo(q, i, p), centro: () => guardarCentro(q, i, p),
    'eliminar-estructura': () => eliminarEstructura(q, i, p), importar: () => importarEmpleados(q, i, p),
    'confirmar-categoria': () => confirmarCategoria(q, p),
    concepto: () => guardarConcepto(q, i, p), novedad: () => guardarNovedad(q, i, p), 'revisar-novedades': () => revisarNovedades(q, i, p),
    'quitar-novedad': () => quitarNovedad(q, i, p), prestamo: () => crearPrestamo(q, i, p), 'revisar-prestamo': () => revisarPrestamo(q, i, p),
    desembolsar: () => desembolsar(q, i, p), abonar: () => abonar(q, i, p), 'pausar-cuota': () => pausarCuota(q, i, p),
    'anular-prestamo': () => anularPrestamo(q, i, p),
    'calcular-quincena': () => calcularQuincena(q, i, p), 'aprobar-quincena': () => aprobarQuincena(q, i, p),
    'reabrir-quincena': () => reabrirQuincena(q, i, p), 'calcular-especial': () => calcularEspecial(q, i, p),
    salida: () => guardarSalida(q, i, p), 'recalcular-liquidacion': () => recalcularLiquidacion(q, i, p),
    'anular-liquidacion': () => anularLiquidacion(q, i, p), 'dgt-liquidacion': () => comunicadaDgt(q, i, p),
    'ajuste-regalia': () => ajustarBaseRegalia(q, i, p), 'quitar-ajuste-regalia': () => quitarAjusteRegalia(q, i, p), 'pagar-recibos': () => pagarRecibos(q, i, p),
    'enviar-volantes': () => enviarVolantes(q, i, p), 'banco-config': () => guardarConfigBanco(q, i, p),
    'decl-config': () => guardarConfigDecl(q, i, p), 'decl-presentar': () => presentarDecl(q, i, p), 'decl-pagar': () => pagarDecl(q, i, p),
    'decl-excluir': () => excluirNovedad(q, i, p), ausencia: () => guardarAusencia(q, i, p), 'revisar-ausencias': () => revisarAusencias(q, i, p),
    'anular-ausencia': () => anularAusencia(q, i, p), 'quitar-ausencia': () => quitarAusencia(q, i, p), 'cobro-subsidio': () => cobrarSubsidio(q, i, p), parametro: () => guardarParametro(q, i, p), escala: () => guardarEscala(q, i, p),
  };
  const hacer = Object.hasOwn(w, accion) ? w[accion] : undefined;
  if (!hacer) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await hacer(), SIN_CACHE);
});
