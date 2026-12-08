import qrcode from 'qrcode-generator';
import { h } from '../../evaluaciones/pdf/piezas';
import { urlValidarRs, type EmisionRs } from '../api';

/**
 * Pie de un reporte EMITIDO (M6): código y fecha, firma y sello del médico responsable y el QR de verificación pública
 * (`/validar/reporte-salud?token=`). Sin emisión no se imprime (el PDF de trabajo no es un documento oficial).
 */
function qrSvg(t: string) {
  const q = qrcode(0, 'M');
  q.addData(t); q.make();
  return q.createSvgTag({ cellSize: 3, margin: 0, scalable: true });
}

export function bloqueFirmaRs(e: EmisionRs): string {
  const m = e.medico, rect = m?.sello_forma === 'rectangular';
  const sello = m?.sello ? `<img src="${m.sello}" style="${rect ? 'width:40mm;height:22mm' : 'width:28mm;height:28mm'};object-fit:contain" alt="">` : '';
  return `<table class="ev-tb ev-firma" style="border-top:1.5px solid #164e63;margin-top:10px;page-break-inside:avoid"><tr>
<td style="width:46%;vertical-align:bottom;padding:4px"><span class="lbl">M&eacute;dico responsable &mdash; Salud ocupacional</span><br>
${m?.firma ? `<img src="${m.firma}" style="width:45mm;height:18mm;object-fit:contain" alt=""><br>` : '<div style="height:18mm">&nbsp;</div>'}
<div class="ev-linea" style="width:75%"></div>
<strong style="font-size:10pt;color:#0f172a">${m ? h(m.nombre) : 'Firma del m&eacute;dico responsable'}</strong><br>
${m?.especialidad ? `<span style="font-size:8pt;color:#334155">${h(m.especialidad)}</span><br>` : ''}
<span style="font-size:8pt;color:#334155">${[m?.exequatur && `Exequ&aacute;tur No.: ${h(m.exequatur)}`, m?.cmd && `CMD: ${h(m.cmd)}`].filter(Boolean).join(' &nbsp;|&nbsp; ')}</span></td>
<td style="width:24%;vertical-align:bottom;text-align:center;padding:4px">${sello}</td>
<td style="width:30%;vertical-align:bottom;text-align:center;padding:4px">${e.token ? `<div style="width:26mm;height:26mm;margin:0 auto">${qrSvg(urlValidarRs(e.token))}</div>` : ''}
<div style="font-size:7pt;color:#475569;margin-top:2px">Reporte <strong>${h(e.codigo)}</strong><br>Emitido ${h(e.fecha.split(' ')[0]!.split('-').reverse().join('/'))}${e.token ? ' &middot; verif&iacute;calo con el QR' : ' &middot; vista previa sin firma'}</div></td></tr></table>`;
}
