import { anotar } from '@/lib/http';
import type { DatosPlantillasIm, PdfDoc, PedidoGuardarIm, RespGuardarIm, ResumenPlantillas } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import { cfgTexto, recargarConfig } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { exigir, log, puede, type Quien } from '../docmed/comun';
import { canales } from '../docmed/envio';
import { centroYCfg } from '../docmed/pdf';
import { ticketDemo } from '../visitas/ticket';
import { tipoDoc } from '../docmed/tipos';
import { disenoActivo } from '../docmed/diseno';
import { hoyRd, sumar, vigencia } from '../docmed/util';
import { guardarAjustes, leerAjustes, porDefecto } from './ajustes';
import { guardarPlantillas, leerPlantillas, usoDelMes } from './lista';

/**
 * Módulo Plantillas: la pestaña Indicación médica de Configuraciones del CRM (mismo permiso: «Entrar a Configuraciones»
 * + «Configuraciones por sección › Indicación médica», perm_cfg_puede('indicaciones')) y el resumen de las plantillas
 * de Certificados y Médico-legales (cada una con su propio permiso, como en sus módulos).
 */
export const puedeIndicaciones = (q: Quien) => puede(q, 'puede_configurar_sistema') && puede(q, 'puede_cfg_indicaciones');
const exigirIm = (q: Quien) => exigir(puedeIndicaciones(q), 'No tienes permiso para configurar esta sección. Contacta al superadministrador.');

/** Firma y sello de ejemplo (la vista previa del CRM también los dibuja: «Dra. Ana Pérez»). */
const svg = (s: string) => `data:image/svg+xml;utf8,${encodeURIComponent(s)}`;
const FIRMA = svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 30"><path d="M4 22c10-14 16-16 18-8s-4 12 2 6 10-14 14-10-2 12 6 6 8-8 12-4 4 6 12 2 10-6 16-4 12 2 18 0" fill="none" stroke="#1e3a8a" stroke-width="1.6" stroke-linecap="round"/></svg>');
const SELLO = svg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="none" stroke="#1d4ed8" stroke-width="3"/><circle cx="50" cy="50" r="38" fill="none" stroke="#1d4ed8" stroke-width="1.2"/><text x="50" y="47" font-family="Arial" font-size="10" font-weight="700" fill="#1d4ed8" text-anchor="middle">DRA. ANA PÉREZ</text><text x="50" y="61" font-family="Arial" font-size="9" fill="#1d4ed8" text-anchor="middle">EXEQ. 000-00</text></svg>');

/** Medicamentos de ejemplo de la receta (ficticios). */
const MEDS: PdfDoc['medicamentos'] = [
  { nombre_medicamento: 'Amoxicilina', concentracion: '500 mg', forma_farmaceutica: 'Cápsula', dosis: '1 cápsula', frecuencia: 'cada 8 horas', duracion: '7 días' },
  { nombre_medicamento: 'Paracetamol', concentracion: '500 mg', forma_farmaceutica: 'Tableta', dosis: '1 tableta', frecuencia: 'cada 6 horas si hay fiebre', duracion: '3 días' },
];

async function muestra(clave = 'laboratorio'): Promise<PdfDoc> {
  const hoy = hoyRd(), T = await tipoDoc(clave);
  return {
    id: 0, numero: `${T.prefijo}-${hoy.slice(0, 4)}-0001`, tipo: T.clave, T, estado: 'activa', fecha_emision: hoy, cuerpo: T.texto, diagnostico: 'J06.9 · Infección aguda de vías respiratorias',
    signos: clave === 'receta' ? { ta: '120/80', fc: '72', temp: '36.8', peso: '74', peso_u: 'kg' } : null, qr: '00000000000000000000000000000000', medicamentos: clave === 'receta' ? MEDS : [], vig: vigencia({ fecha_emision: hoy, dias_vigencia: 30 }, 30),
    paciente: { nombre: 'Juan Ejemplo Rosario', edad: 34, sexo: 'M', cedula: '001-0000000-1', pasaporte: '', telefono: '809-555-0101', ars: 'ARS Ejemplo', poliza: '000000' },
    medico: { nombre: 'Ana Pérez', sexo: 'F', especialidad: 'Medicina Interna', subespecialidad: '', exequatur: '000-00', cmd: '', firma: FIRMA, sello: SELLO, sello_forma: 'circular' },
    ...(await centroYCfg()),
  };
}

export async function datos(q: Quien, origen: string): Promise<DatosPlantillasIm> {
  exigirIm(q);
  const [ajustes, plantillas, uso, pulso, c] = await Promise.all([leerAjustes(), leerPlantillas(), usoDelMes(),
    uno<{ mes: number; recetas: number; vigentes: number }>(`SELECT count(*)::int AS mes, count(*) FILTER (WHERE tipo = 'receta')::int AS recetas,
      count(*) FILTER (WHERE coalesce(fecha_vencimiento, current_date) >= current_date)::int AS vigentes FROM documentos.indicaciones
      WHERE estado <> 'anulada' AND deleted_at IS NULL AND fecha_emision >= date_trunc('month', current_date)`).catch(anotar('plantillas', null)), canales()]);
  const yo = await uno<{ nombre: string }>('SELECT nombre FROM seguridad.usuarios WHERE id = :id', { id: q.uid });
  const r = await ticketDemo(origen, String(yo?.nombre ?? ''));
  return {
    ajustes, porDefecto: porDefecto(), plantillas, uso, pulso: pulso ?? { mes: 0, recetas: 0, vigentes: 0 }, anio: hoyRd().slice(0, 4),
    clinica: await cfgTexto('clinic_name', 'Ecognia'), telefono: await cfgTexto('clinic_phone', ''),
    listos: { email: c.email.listo, whatsapp: c.whatsapp.api, sms: c.sms.listo }, muestra: await muestra(), recibo: r,
    muestraReceta: await muestra('receta'), disenoNuevo: await disenoActivo(),
  };
}

export async function guardar(q: Quien, i: PedidoGuardarIm, p: Peticion): Promise<RespGuardarIm> {
  exigirIm(q);
  const n = await guardarAjustes(q.uid, (i.ajustes ?? {}) as Record<string, unknown>);
  const pl = Array.isArray(i.plantillas) ? await guardarPlantillas(q.uid, i.plantillas) : { guardadas: 0, eliminadas: 0 };
  recargarConfig();
  const extra = pl.guardadas || pl.eliminadas
    ? ` Plantillas: ${pl.guardadas} guardada${pl.guardadas === 1 ? '' : 's'}${pl.eliminadas ? `, ${pl.eliminadas} eliminada${pl.eliminadas === 1 ? '' : 's'}` : ''}.` : '';
  await log(q, 'guardar', `Configuración de Indicación Médica (con receta) actualizada: ${n} ajuste(s).${extra}`, p);
  return { ok: true, msg: `Configuración de Indicación Médica guardada.${extra}`, guardadas: pl.guardadas, eliminadas: pl.eliminadas };
}

/** Lo que muestra el centro de Plantillas por familia, según los permisos de cada quien. */
export async function resumen(q: Quien): Promise<ResumenPlantillas> {
  const n = async (sql: string) => (await uno<{ a: number; b: number }>(sql).catch(anotar('plantillas', null))) ?? { a: 0, b: 0 };
  let indicaciones: ResumenPlantillas['indicaciones'] = null;
  if (puedeIndicaciones(q)) {
    const pl = await leerPlantillas();
    indicaciones = { tipos: pl.length, propias: pl.filter((x) => x.tipo === 'propia').length, apagadas: pl.filter((x) => !x.activo).length };
  }
  const cert = puede(q, 'puede_editar_certificados') ? await n(`SELECT count(DISTINCT (tipo_certificado, coalesce(idioma, 'es')))::int AS a, 12 AS b
      FROM documentos.certificado_plantillas WHERE coalesce(activo, true) AND deleted_at IS NULL`) : null;
  const leg = puede(q, 'puede_gestionar_plantillas_doc') ? await n(`SELECT count(*) FILTER (WHERE coalesce(activo, true))::int AS a, count(*)::int AS b
      FROM documentos.medico_legal_plantillas WHERE deleted_at IS NULL`) : null;
  return { indicaciones, certificados: cert && { personalizadas: cert.a, total: cert.b }, legales: leg && { activas: leg.a, total: leg.b } };
}
