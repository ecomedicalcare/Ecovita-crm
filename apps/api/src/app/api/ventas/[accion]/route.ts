import { enviarEcfAhora, xmlEcfDoc } from '@/modulos/fiscal/ecf/documento';
import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { leerObjeto } from '@/lib/cuerpo';
import { porAccion } from '@/lib/esquema';
import { esquemasVentas, TOPE_ENVIO } from '@/modulos/ventas/esquemas';
import { peticionDe } from '@/modulos/acceso/peticion';
import { abrirCaja, estadoCaja } from '@/modulos/ventas/caja';
import { aprobarCaja, cerrarCaja, reabrirCaja } from '@/modulos/ventas/cajaCierre';
import { anularCobro, anularVenta, cobrarVenta } from '@/modulos/ventas/cobros';
import { convertirCotizacion, emitirVenta } from '@/modulos/ventas/emitir';
import { enviarVenta } from '@/modulos/ventas/envio';
import { guardarDesdeEditor } from '@/modulos/ventas/guardarUuid';
import { emitirNotaCredito } from '@/modulos/ventas/notaCredito';
import { reemitirEcf } from '@/modulos/fiscal/ecf/reemitir';
import { buscarClientes, catalogoVentas, clientePaciente, leerVenta, listarVentas } from '@/modulos/ventas/leer';
import { ajustesPdf, pdfVenta } from '@/modulos/ventas/pdf';
import { catalogoPos, venderPos } from '@/modulos/ventas/pos';
import { opcionesVenta } from '@/modulos/ventas/vendedor';
import { listarEquipos, pedirBloques, registrarEquipo, revocarEquipo } from '@/modulos/ventas/posEquipos';
import { subirVenta } from '@/modulos/ventas/posSubir';
import { monitorPos, pulsoEquipo } from '@/modulos/ventas/posMonitor';
import { citasHoyPaciente } from '@/modulos/ventas/posCita';

import { tasaDe } from '@/modulos/tesoreria/tasas';
import { porFacturar } from '@/modulos/ventas/porFacturar';
import { idempotente } from '@/lib/idempotencia';
import { idInterno, resolverIds, type Recurso } from '@/lib/idPublico';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };
/** fin-14c: los campos que nombran una factura o un cobro se resuelven con el alcance del usuario (lib/idPublico.ts). */
const IDS_GET = new Set(['documento', 'pdf', 'ecf_xml']);
const V: Record<string, Recurso> = { id: 'venta' };
const IDS_POST: Record<string, Record<string, Recurso>> = { guardar: V, emitir: V, convertir: V, cobrar: V, ecf_reemitir: V, anular: V, enviar: V, ecf_enviar: V,
  anular_cobro: { cobro_id: 'cobro' }, nota_credito: { factura_id: 'venta' } };

/**
 * /api/ventas/:accion — Ventas (fin-4a, docs/plan-finanzas.md). Entrar pide «Ver facturas»; cada acción revisa además
 * su permiso del CRM: crear, emitir y cobrar con «Facturar»; anular facturas o cobros con «Anular facturas». El POS (pos-1)
 * usa pos_catalogo y pos_vender, con «Facturar»; los equipos sin conexión (pos-3) se activan y revocan con «Anular
 * facturas» y piden sus bloques con «Facturar» y el token del equipo.
 */
export const GET = conAuth<P>('puede_ver_facturas', async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims }, sp = new URL(req.url).searchParams;
  const id = IDS_GET.has(accion) ? await idInterno(q, 'venta', sp.get('id'), peticionDe(req)) : 0;
  if (accion === 'ecf_xml') return xmlEcfDoc(q, id, peticionDe(req));
  const r: Record<string, () => Promise<unknown>> = { lista: () => listarVentas(q, sp), documento: () => leerVenta(q, id),
    clientes: () => buscarClientes(q, sp.get('q') ?? ''), catalogo: () => catalogoVentas(q, sp.get('q') ?? ''), pdf: () => pdfVenta(q, id, peticionDe(req)), pdf_ajustes: () => ajustesPdf(), caja: () => estadoCaja(q), por_facturar: () => porFacturar(q, sp.get('vista') ?? '', sp.get('dia') ?? ''), pos_catalogo: () => catalogoPos(q), opciones_venta: () => opcionesVenta(q), pos_monitor: () => monitorPos(q), pos_citas_hoy: () => citasHoyPaciente(q, sp.get('tipo') ?? 'paciente', Number(sp.get('id') ?? sp.get('paciente')) || 0), pos_equipos: () => listarEquipos(q), cliente_paciente: () => clientePaciente(q, Number(sp.get('id')) || 0),
    tasa: async () => ({ tasa: await tasaDe(sp.get('moneda') ?? 'DOP', /^\d{4}-\d{2}-\d{2}$/.test(sp.get('fecha') ?? '') ? sp.get('fecha')! : new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10)) }) };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

export const POST = conAuth<P>('puede_ver_facturas', async (req, ctx, { accion }) => {
  const crudo = await leerObjeto(req, accion === 'enviar' ? TOPE_ENVIO : 500_000), q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  const i = porAccion(esquemasVentas, accion, IDS_POST[accion] ? await resolverIds(q, crudo, IDS_POST[accion], p) : crudo); // N3-03
  const w: Record<string, () => Promise<unknown>> = { // flu-1 / H6: la cita solo la pone el servidor (facturarCita); ag-4 / H9: UUID del editor
    guardar: () => guardarDesdeEditor(q, i, p), emitir: () => emitirVenta(q, Number(i.id) || 0, p),
    convertir: () => convertirCotizacion(q, Number(i.id) || 0, p), cobrar: () => cobrarVenta(q, i, p), anular_cobro: () => anularCobro(q, i, p), nota_credito: () => emitirNotaCredito(q, i, p), ecf_reemitir: () => reemitirEcf(q, i, p), anular: () => anularVenta(q, i, p),
    enviar: () => enviarVenta(q, i, p, new URL(req.url).origin), caja_abrir: () => abrirCaja(q, i, p), caja_cerrar: () => cerrarCaja(q, i, p), caja_reabrir: () => reabrirCaja(q, i, p), caja_aprobar: () => aprobarCaja(q, i, p), ecf_enviar: () => enviarEcfAhora(q, Number(i.id) || 0, p),
    pos_vender: () => venderPos(q, i, p), pos_equipo_registrar: () => registrarEquipo(q, i, p), pos_equipo_revocar: () => revocarEquipo(q, i, p),
    pos_bloques: () => pedirBloques(q, i, p), pos_subir: () => subirVenta(q, i, p), pos_pulso: () => pulsoEquipo(q, i) };
  return json(await idempotente(req, ctx.usuarioId, `ventas.${accion}`, crudo, w[accion]!)); // fin-14b (la huella, del cuerpo tal como llegó)
});
