import { conAuth } from '@/lib/auth/guard';
import { leerObjeto } from '@/lib/cuerpo';
import { porAccion } from '@/lib/esquema';
import { HttpError, json } from '@/lib/http';
import { esquemasConfiguracion, TOPE_IMAGEN_CFG } from '@/modulos/configuracion/esquemas';
import { exigirConfirmacion } from '@/modulos/acceso/confirmacion';
import { exigirEnSeccion } from '@/modulos/acceso/delicados';
import { peticionDe } from '@/modulos/acceso/peticion';
import { centroCfg } from '@/modulos/configuracion/centro';
import { guardarClinica, leerClinica, quitarImagenClinica, selloLegal, subirImagenClinica } from '@/modulos/configuracion/clinica';
import { deshacerCambio } from '@/modulos/configuracion/escribir';
import { guardarHorarios, leerHorarios } from '@/modulos/configuracion/horarios';
import { guardarSeccion, leerSeccion } from '@/modulos/configuracion/secciones';
import { accionSeg, monitorSeg } from '@/modulos/configuracion/seguridad';
import { probarCanal } from '@/modulos/configuracion/hub';
import { guardarPrefijos, leerPrefijos } from '@/modulos/configuracion/prefijos';
import { enviosHub, estadoBrevo, verificarWhatsapp } from '@/modulos/configuracion/hub2';
import { estadoCanal, probarProveedor, reactivarProveedor } from '@/modulos/comunicacion/estado';
import { accionImpuesto, guardarImpuesto, listarImpuestos } from '@/modulos/configuracion/impuestos';
import { leerNcf } from '@/modulos/fiscal/ncf';
import { accionSucursales, guardarSucursal, guardarTipoVendedor, guardarVendedor, leerSucursales } from '@/modulos/configuracion/sucursales';
import { accionSecuencia, alternarTipo, anularNcf, guardarSecuencia } from '@/modulos/fiscal/ncfEscribir';
import { resumenDiarioPrueba } from '@/modulos/agenda/avisos/resumenDiario';
import { detalleBitacora, exportarBitacora, leerBitacora } from '@/modulos/configuracion/bitacora';
import { guardarRecurso, leerRecursos } from '@/modulos/configuracion/recursos';
import { enlaceTurnos, guardarTurnos, leerTurnos, pruebaTurnos } from '@/modulos/configuracion/turnos';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** GET /api/configuracion/:accion — entrar a Configuraciones pide «Configurar el sistema»; cada sección, su permiso. */
export const GET = conAuth<P>('puede_ver_configuracion', async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims }, sp = new URL(req.url).searchParams;
  if (accion === 'seccion') await exigirEnSeccion(q.uid, ctx.claims.fam, sp.get('tab'));
  const r: Record<string, () => Promise<unknown>> = { centro: () => centroCfg(q), clinica: () => leerClinica(q), horarios: () => leerHorarios(q), turnos: () => leerTurnos(q), seccion: () => leerSeccion(q, new URL(req.url).searchParams.get('tab') ?? ''),
    monitor_seguridad: () => monitorSeg(q), bitacora: () => leerBitacora(q, sp), bitacora_detalle: () => detalleBitacora(q, Number(sp.get('id')) || 0),
    bitacora_exportar: () => exportarBitacora(q, sp, peticionDe(req)), prefijos: () => leerPrefijos(q),
    envios_hub: () => enviosHub(q, sp), estado_brevo: () => estadoBrevo(q), proveedores: () => estadoCanal(q, sp), impuestos: () => listarImpuestos(q), ncf: () => leerNcf(q), recursos: () => leerRecursos(q), sucursales: () => leerSucursales(q) };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

/** POST /api/configuracion/:accion — cada guardado revisa el permiso de su sección y queda en la bitácora. */
export const POST = conAuth<P>('puede_ver_configuracion', async (req, ctx, { accion }) => {
  const i = porAccion(esquemasConfiguracion, accion, await leerObjeto(req, accion === 'subir_imagen' ? TOPE_IMAGEN_CFG : 1_000_000)), q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  if (accion === 'guardar_seccion') await exigirEnSeccion(q.uid, ctx.claims.fam, i.tab);
  const w: Record<string, () => Promise<unknown>> = {
    guardar_clinica: () => guardarClinica(q, i, p), subir_imagen: () => subirImagenClinica(q, i, p), quitar_imagen: () => quitarImagenClinica(q, i, p),
    sello_legal: () => selloLegal(q, i, p), guardar_horarios: () => guardarHorarios(q, i, p),
    guardar_turnos: () => guardarTurnos(q, i, p), enlace_turnos: () => enlaceTurnos(q, p), prueba_turnos: () => pruebaTurnos(q, p), guardar_seccion: () => guardarSeccion(q, i, p), deshacer: () => deshacerCambio(q, i.id, p, (tab) => exigirEnSeccion(q.uid, ctx.claims.fam, tab)),
    accion_seguridad: async () => { if (i.accion === 'cerrar_todas') await exigirConfirmacion(req, ctx); return accionSeg(q, i, p); }, probar_canal: () => probarCanal(q, i, p), guardar_prefijos: () => guardarPrefijos(q, i, p),
    verificar_whatsapp: () => verificarWhatsapp(q, p), probar_resumen: () => resumenDiarioPrueba(q, p),
    probar_proveedor: () => probarProveedor(q, i, p), reactivar_proveedor: () => reactivarProveedor(q, i, p),
    guardar_impuesto: () => guardarImpuesto(q, i, p), accion_impuesto: () => accionImpuesto(q, i, p),
    recurso_guardar: () => guardarRecurso(q, i, p), // ag-1c: salas y equipos
    ncf_guardar: () => guardarSecuencia(q, i, p), ncf_accion: () => accionSecuencia(q, i, p), ncf_tipo: () => alternarTipo(q, i, p), ncf_anular: () => anularNcf(q, i, p),
    sucursal_guardar: () => guardarSucursal(q, i, p), tipo_vendedor_guardar: () => guardarTipoVendedor(q, i, p), vendedor_guardar: () => guardarVendedor(q, i, p), sucursales_accion: () => accionSucursales(q, i, p),
  };
  return json(await w[accion]!(), SIN_CACHE);
});
