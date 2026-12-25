import { extraVacio, type FormEval, type PdfCtxEval } from '@ecovita/shared';
import { api } from '@/lib/api';
import type { DocEval } from './tipos';

/**
 * doc-4a: la evaluación de ejemplo con la que se diseña la hoja (Plantillas › Diseño de la hoja). Paciente y valores
 * FICTICIOS; de la base solo sale el membrete del centro y sus ajustes del PDF (pdf_ctx sin evaluación).
 */
let ctx: Promise<PdfCtxEval> | null = null;
const TEXTO = 'Texto de ejemplo: aquí va el texto que la clínica configura en Evaluaciones.';

export async function evalEjemplo(): Promise<DocEval> {
  ctx ??= api<PdfCtxEval>('/api/evaluaciones/pdf_ctx?id=0', { cache: 'no-store' }).catch((e) => { ctx = null; throw e; });
  const c = await ctx;
  const f: FormEval = {
    id: 0, codigo: 'EVAL-EJEMPLO', estado: 'borrador', soloLectura: true,
    paciente: { id: 0, nombre: 'Ana María', apellido: 'Ejemplo Prueba', cedula: '000-0000000-0', pasaporte: '', fecha_nacimiento: '1992-03-12', edad: 34, sexo: 'F',
      telefono: '809-000-0000', email: '', direccion: 'Calle Ficticia 1', foto: null, empresa_id: null },
    valores: { sv_presion_sistolica: 118, sv_presion_diastolica: 76, sv_fc: 72, sv_fr: 16, sv_temperatura: 36.5, sv_spo2: 98, sv_peso: 62, sv_talla: 165,
      impresion_clinica: 'Paciente sano (ejemplo).', observaciones_medicas: 'Sin hallazgos de relevancia. Texto de ejemplo.' },
    extra: extraVacio(), motivo: { cat: [], op: [], txt: {} }, peso_unidad: 'kg', medico_firma_id: null, empresa_id: null, dias_vigencia: 365,
    fecha_vencimiento: null, dias_restantes: null, medicos: [], empresas: [],
    cfg: { aptSiempre: false, toxNormal: '', clinica: c.centro.nombre, textos: { declaracion: TEXTO, autorizacion: TEXTO, confidencial: TEXTO }, vigDefecto: 365, umbrales: {} as FormEval['cfg']['umbrales'] },
    perm: { crear: false, eliminar: false, empresas: false, legales: false, crearLegal: false, config: false, entregar: false },
    firmado: null, cita: null, doc_id: null, plantillaConsentimiento: null, notas: 0,
  };
  return { f, v: f.valores, ex: f.extra, motivo: f.motivo, unidad: 'kg', empresa: null, dias: 365, ctx: { ...c, diseno: null }, previa: true };
}
