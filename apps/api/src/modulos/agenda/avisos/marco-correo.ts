import { cfgTexto } from '../../acceso/config';
import { cabeceraCorreo } from '../../marco/identidad';

/**
 * Marco de los correos de cita al paciente (identidad Ecognia, Carlos 1-ene-2027; docs/marca-ecognia.md §2 y §11): son de
 * la clínica (su logo y su nombre arriba, sus datos abajo) y solo llevan el pie pequeño «Con tecnología de Ecognia».
 * Sin emojis, sin los azules viejos y con el acento aguamarina legible (#0F766E, 5,5:1 sobre blanco).
 */
const ACENTO = '#0F766E';
const h = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Los datos de la cita en filas (Fecha · Hora · Estudio), ya escapados. */
export const filasCita = (filas: [string, string][]) =>
  `<table role="presentation" style="width:100%;border-collapse:collapse;font-size:15px;color:#0F1D3A">${filas
    .map(([k, v]) => `<tr><td style="padding:9px 12px 9px 0;color:#64748B;width:90px;border-top:1px solid #E2E8F0">${h(k)}</td><td style="padding:9px 0;border-top:1px solid #E2E8F0"><b>${h(v)}</b></td></tr>`)
    .join('')}</table>`;

export interface MarcoCita {
  clinica: string;
  titulo: string;
  /** Saludo ya armado, p. ej. «Estimado(a) <strong>Juan</strong>:»; va escapado por quien lo arma. */
  saludo: string;
  /** Cuerpo en HTML seguro (escapado por quien lo arma). */
  cuerpo: string;
  enlace?: { url: string; texto: string; nota: string };
  ingles?: boolean;
}

export async function marcoCorreoCita(m: MarcoCita): Promise<string> {
  const [tel, dir] = [await cfgTexto('clinic_phone'), await cfgTexto('clinic_address')];
  const datos = [m.clinica, dir, tel].filter(Boolean).map(h).join(' · ');
  const auto = m.ingles
    ? tel ? 'Automatic email: to reach us, use the details above.' : 'Automatic email, please do not reply.'
    : tel ? 'Correo automático: para escribirnos, use los datos de arriba.' : 'Correo automático, por favor no responda.';
  const boton = m.enlace
    ? `<p style="margin:22px 0 6px"><a href="${h(m.enlace.url)}" style="display:inline-block;background:${ACENTO};color:#ffffff;text-decoration:none;padding:13px 22px;border-radius:10px;font-weight:bold">${h(m.enlace.texto)}</a></p><p style="font-size:13px;color:#64748B;margin:0">${h(m.enlace.nota)}</p>`
    : '';
  return `<div${m.ingles ? ' lang="en"' : ''} style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;">${await cabeceraCorreo(m.clinica)}
<div style="border:1px solid #E2E8F0;border-radius:14px;overflow:hidden;background:#ffffff"><div style="height:5px;background:${ACENTO}"></div>
<div style="padding:26px 30px"><h1 style="margin:0 0 6px;font-size:24px;color:#0F1D3A">${h(m.titulo)}</h1>
<p style="margin:0 0 18px;font-size:15px;color:#475569">${m.saludo}</p>${m.cuerpo}${boton}</div>
<div style="padding:14px 30px;background:#F8FAFC;font-size:12px;color:#64748B;line-height:1.5">${datos}<br>${auto}<br><span style="color:#94A3B8">${m.ingles ? 'Powered by Ecognia' : 'Con tecnología de Ecognia'}</span></div></div></div>`;
}
