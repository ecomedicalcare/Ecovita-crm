import type { FichaMedicoPdf } from '@ecovita/shared';
import { cfgBool, cfgNum, cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { imgPara } from '../docmed/archivo';
import { pdfCtx } from '../evaluaciones/pdf';
import { registrarLog } from '../perfil/registro';
import type { Quien } from './acceso';
import { medico } from './ficha';

/**
 * Datos de la ficha del médico en PDF (medico-ficha-pdf.php): el médico, su horario, su firma y su sello «en archivo»,
 * el director médico que la certifica con el sello del centro y las opciones de Configuraciones › Médicos y
 * especialidades (ficha_medica_* y los tamaños de firma/sello). La ve quien puede ver al médico; queda en la bitácora.
 */
export async function fichaPdf(q: Quien, id: number, p: Peticion): Promise<FichaMedicoPdf | null> {
  const m = await medico(q, id);
  if (!m) return null;
  const n = (k: string, d: number, a: number, b: number) => cfgNum(k, d, a, b);
  const [centro, firma, sello, dFirma, sCentro] = await Promise.all([(await pdfCtx(q, 0, 0)).centro, imgPara(m.firmaPath), imgPara(m.selloPath),
    imgPara(await cfgTexto('clinic_director_firma_path', '')), imgPara(await cfgTexto('clinic_sello_path', ''))]);
  await registrarLog(q.uid, 'exportar_ficha_medico', 'medicos', `Ficha PDF del médico #${id}: ${m.nombreCompleto}`, p, { referencia: id });
  return {
    centro: centro as unknown as FichaMedicoPdf['centro'], medico: m, firma: firma || null, sello: sello || null,
    director: { nombre: await cfgTexto('clinic_director', ''), exequatur: await cfgTexto('clinic_exequatur', ''), cmd: await cfgTexto('clinic_director_cmd', ''),
      cargo: (await cfgTexto('clinic_director_cargo', '')) || 'Director Médico', firma: dFirma || null },
    selloCentro: sCentro || null,
    cfg: {
      horarios: await cfgBool('ficha_medica_mostrar_horarios', true), notas: await cfgBool('ficha_medica_mostrar_notas', true),
      selloCentro: await cfgBool('ficha_medica_mostrar_sello_centro', true), selloMedico: await cfgBool('ficha_medica_mostrar_sello_medico', true),
      firma: await cfgBool('ficha_medica_mostrar_firma', true), papel: (await cfgTexto('ficha_medica_formato_papel', 'Letter')) === 'A4' ? 'A4' : 'Letter',
      pie: (await cfgTexto('ficha_medica_pie_texto', '')) || 'Documento generado por el sistema. Uso interno administrativo.',
      firma_w: await n('firma_medico_width_mm', 45, 20, 90), firma_h: await n('firma_medico_height_mm', 12, 6, 30), sello_mm: await n('sello_medico_size_mm', 22, 10, 50),
      sello_w: await n('sello_medico_ancho_mm', 30, 10, 60), sello_h: await n('sello_medico_alto_mm', 18, 10, 60), selloCentro_mm: await n('clinic_sello_size_mm', 25, 10, 60),
    },
  };
}
