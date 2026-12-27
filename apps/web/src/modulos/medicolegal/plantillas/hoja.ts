import { htmlIcono } from '@/kit';
import { urlArchivo } from '@/lib/archivos';
import { logoEnGrupo } from '@/lib/logoDoc';
import { estampar, firma, preparar, sinMovimiento } from '../firma/sello';
import { marcarTitulos, type CfgPl } from './tipos';

/**
 * TplHoja: UNA hoja para la vista en vivo, «Previsualizar» y el ojo de la lista, con un
 * paciente de ejemplo. Mismo orden que el documento real; «Probar el sellado»: cada firma entra con su marca y cae el sello.
 */
const esc = (t: unknown) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const TRAZOS: Record<string, string> = {
  pac: 'M6 40c10-22 18-30 24-18s-6 26 6 14 14-30 22-14-4 18 8 6 12-16 18-4 10 6 22-6 14-6 22 2', tes: 'M8 34c8-14 16-18 20-6s2 14 12 0 10-16 16-2 8 8 18-6 12-8 20 4 8 4 24-10',
  med: 'M6 38c14-26 22-26 22-8s-14 10 4-8 18-18 18-2 6 12 18-4 10-10 16 0 18 2 30-10', dir: 'M8 36c6-20 20-28 22-12s-10 18 6 4 16-24 22-8-6 14 10 0 14-10 20 0 16 4 26-6',
};
const tinta = (k: string) => `<svg class="tplg-tinta" viewBox="0 0 180 56" aria-hidden="true"><path d="${TRAZOS[k]}" pathLength="1"/></svg>`;

export function ejemplo(html: string, c: CfgPl) {
  const cl = c.clinica, s = cl.sello, d = new Date(), selloImg = !s.mostrar ? '' : s.ruta ? `<img class="dl-sello-img" src="${esc(urlArchivo(s.ruta))}" alt="Sello" style="width:${s.mm}mm;height:${s.mm}mm">`
    : `<div class="dl-sello-vacio" style="width:${s.mm}mm;height:${s.mm}mm">Sello</div>`;
  const r: Record<string, string> = { nombre: 'Pérez García, Juan Carlos', cedula: '001-0101990-1', edad: '35', sexo: 'Masculino', fecha: d.toLocaleDateString('es-DO'),
    hora: d.toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' }), medico: 'Dr. Rodríguez Medina', procedimiento: 'Sonografía Abdominal', clinica: esc(cl.nombre),
    clinica_comercial: esc(cl.comercial), clinica_slogan: esc(cl.eslogan), clinica_direccion: esc(cl.direccion), clinica_telefono: esc(cl.telefono), clinica_whatsapp: esc(cl.whatsapp),
    clinica_rnc: esc(cl.rnc), clinica_email: esc(cl.email), clinica_web: esc(cl.web), clinica_redes: '', logo_url: esc(urlArchivo(cl.logo)),
    firma_paciente_img: '<div style="min-height:60px;border-bottom:2px solid #1e293b;width:200px;display:inline-block"></div>',
    firma_medico_img: '<div style="min-height:52px;border-bottom:1.5px solid #1e293b;width:180px;display:inline-block"></div>',
    director_firma_img: cl.director.firma ? `<img src="${esc(urlArchivo(cl.director.firma))}" style="max-height:52px;max-width:180px">` : '',
    director: esc(cl.director.nombre), director_cmd: esc(cl.director.cmd), director_cargo: esc(cl.director.cargo), sello_clinica_img: selloImg, el_la: 'el', El_La: 'El', o_a: 'o' };
  return html.replace(/\{\{([A-Za-z_]+)\}\}/g, (m, k: string) => r[k] ?? m);
}

function firmaH(c: CfgPl, k: string, rol: string, nombre: string, sub: string) {
  const s = c.clinica.sello, dirF = c.clinica.director.firma;
  const traz = k === 'dir' && dirF ? `<img class="tplg-tinta tplg-tinta--img" src="${esc(urlArchivo(dirF))}" alt="">` : tinta(k);
  const sello = k === 'dir' && s.mostrar ? `<div class="tplg-sello">${s.ruta ? `<img src="${esc(urlArchivo(s.ruta))}" alt="Sello de la clínica">` : '<div class="dl-sello-vacio"></div>'}</div>` : '';
  return `<div class="tplg-papel__f" data-f="${k}"><span class="tplg-papel__rol">${esc(rol)}</span><span class="tplg-papel__trazo">${traz}</span><i class="tplg-papel__linea"></i><b>${esc(nombre)}</b><small>${esc(sub)}</small>${sello}</div>`;
}

export function hojaHtml(c: CfgPl, o: { contenido: string; nombre: string; desc: string; puntos: string[]; grande?: boolean }) {
  const cl = c.clinica, conTes = c.testigo && c.testigo !== 'oculto', pts = o.puntos.slice(0, 8);
  const linea = [cl.rnc && `RNC ${esc(cl.rnc)}`, cl.telefono && `Tel. ${esc(cl.telefono)}`, cl.direccion && esc(cl.direccion)].filter(Boolean).join(' · ');
  return `<header class="tplg-papel__memb">${cl.logo && logoEnGrupo('legales') ? `<img class="tplg-papel__logo" src="${esc(urlArchivo(cl.logo))}" alt="">` : ''}
    <div class="tplg-papel__cli"><b>${esc(cl.nombre || 'Clínica')}</b>${o.grande && linea ? `<small>${linea}</small>` : ''}</div><span class="tplg-papel__folio">DL-2026-000123</span></header>
    <h4 class="tplg-papel__t">${esc((o.nombre || 'Nombre del documento').toUpperCase())}</h4>${o.desc ? `<p class="tplg-papel__d">${esc(o.desc)}</p>` : ''}
    <div class="tplg-papel__ficha"><span><small>Paciente</small><b>Pérez García, Juan Carlos</b></span><span><small>Procedimiento</small><b>Sonografía Abdominal</b></span></div>
    <div class="doc-body cuerpo-dl tplg-papel__cuerpo">${ejemplo(marcarTitulos(o.contenido || ''), c)}</div>
    ${pts.length ? `<div class="tplg-papel__puntos"><small>El paciente confirmó, antes de firmar:</small>${pts.map((p) => `<span>${htmlIcono('square-check')} ${esc(p)}</span>`).join('')}</div>` : ''}
    <div class="tplg-papel__otorga"><small class="tplg-papel__g">Quien otorga el consentimiento</small>
      <div class="tplg-papel__firmas${conTes ? '' : ' is-solo'}">${firmaH(c, 'pac', 'El paciente', 'Pérez García, Juan Carlos', 'Cédula 001-0101990-1')}${conTes ? firmaH(c, 'tes', `Testigo${c.testigo === 'obligatorio' ? ' · obligatorio' : ''}`, 'Nombre del testigo', 'Presenció la lectura y la firma') : ''}</div>
      <small class="tplg-papel__g">Por la institución</small>
      <div class="tplg-papel__firmas">${firmaH(c, 'med', 'Médico que realiza', 'Dr. Rodríguez Medina', 'Médico que realiza el procedimiento')}${firmaH(c, 'dir', cl.director.cargo || 'Director médico', cl.director.nombre || '—', cl.director.cmd ? `CMD ${cl.director.cmd}` : cl.nombre)}</div></div>
    ${o.grande ? `<footer class="tplg-papel__pie">${htmlIcono('fingerprint')} Al firmar, el texto queda congelado y sellado con una huella SHA-256 que el QR del PDF permite verificar.</footer>` : ''}`;
}

/** Hoja ya firmada y sellada, sin animación (vista en vivo). */
export function quieta(raiz: HTMLElement, c: CfgPl) {
  raiz.querySelectorAll<HTMLElement>('.tplg-papel__f').forEach((f) => { f.classList.add('is-firmada'); firma(f, true, { caja: '.tplg-papel__trazo', quieto: true }); });
  const s = raiz.querySelector<HTMLElement>('.tplg-sello');
  if (s) { preparar(s, { clinica: c.clinica.nombre, hint: false, puesto: true }); s.classList.add('is-puesto'); }
}
let corriendo = 0;
export async function probar(raiz: HTMLElement | null, c: CfgPl) {
  if (!raiz) return;
  const yo = ++corriendo, fs = [...raiz.querySelectorAll<HTMLElement>('.tplg-papel__f')], s = raiz.querySelector<HTMLElement>('.tplg-sello');
  const pausa = (ms: number) => new Promise((r) => window.setTimeout(r, sinMovimiento() ? 0 : ms));
  fs.forEach((f) => { f.classList.remove('is-firmada'); firma(f, false); });
  if (s) { preparar(s, { clinica: c.clinica.nombre }); s.classList.remove('is-puesto', 'is-tinta', 'is-quita'); s.classList.add('is-espera'); }
  raiz.querySelector('.tplg-papel__otorga')?.scrollIntoView({ behavior: sinMovimiento() ? 'auto' : 'smooth', block: 'center' });
  await pausa(500);
  for (const f of fs) { if (yo !== corriendo) return; f.classList.add('is-firmada'); await pausa(420); firma(f, true, { caja: '.tplg-papel__trazo' }); await pausa(520); }
  if (yo === corriendo && s) await estampar(s, { host: raiz });
}
