import { sinMovimiento, htmlIcono } from '@/kit';
import { SELLO } from './clases';

/**
 * El sello de la clínica y las marcas de firma (documentos_legales_sello.js · ronda 40c): preparar, estampar, quitar,
 * firma (esquinas + «Firmado ✓»), timbre de goma, códigos que ruedan, grupos de la huella y la tarjeta «Firmado y sellado».
 * Solo transform y opacity; respeta «reducir movimiento».
 */
const HEX = '0123456789ABCDEF';
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const espera = (ms: number) => new Promise<void>((r) => window.setTimeout(r, sinMovimiento() ? 0 : ms));
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.5 19 7"/></svg>';
export { sinMovimiento };

/** El golpe: la hoja se hunde un pelo y vuelve. */
export function golpe(host: Element | null | undefined) {
  if (!host || sinMovimiento() || !(host as HTMLElement).animate) return;
  (host as HTMLElement).animate([{ transform: 'none' }, { transform: 'translateY(3px) scale(.996)', offset: 0.32 }, { transform: 'translateY(-1px) scale(1.001)', offset: 0.7 }, { transform: 'none' }],
    { duration: 560, easing: 'cubic-bezier(.3,1.3,.5,1)' });
}

/** Sello circular de respaldo cuando Configuraciones no tiene imagen. */
export function selloSvg(nombre: string, fecha?: string) {
  const n = String(nombre || 'Clínica').toUpperCase().slice(0, 34);
  const f = fecha || new Date().toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase();
  const id = `dlsArc${Math.random().toString(36).slice(2, 8)}`;
  return `<svg class="dls-svg" viewBox="0 0 200 200" role="img" aria-label="Sello ${esc(nombre)}">
    <defs><path id="${id}a" d="M100,100 m-72,0 a72,72 0 1,1 144,0"/><path id="${id}b" d="M100,100 m-80,0 a80,80 0 0,0 160,0"/></defs>
    <circle cx="100" cy="100" r="94" fill="none" stroke="currentColor" stroke-width="5"/><circle cx="100" cy="100" r="58" fill="none" stroke="currentColor" stroke-width="2.5"/>
    <text font-size="15" font-weight="800" letter-spacing="2.5" fill="currentColor" text-anchor="middle"><textPath href="#${id}a" startOffset="50%">${esc(n)}</textPath></text>
    <text font-size="12" font-weight="700" letter-spacing="3" fill="currentColor" text-anchor="middle"><textPath href="#${id}b" startOffset="50%">★ DOCUMENTO SELLADO ★</textPath></text>
    <text x="100" y="96" font-size="13" font-weight="800" letter-spacing="1.5" fill="currentColor" text-anchor="middle">SELLADO</text>
    <text x="100" y="116" font-size="11" font-weight="700" letter-spacing="1" fill="currentColor" text-anchor="middle">${esc(f)}</text></svg>`;
}

export function preparar(el: HTMLElement | null, o: { clinica?: string; fecha?: string; hint?: string | false; puesto?: boolean } = {}) {
  if (!el) return;
  el.classList.add('dls-sello');
  const vacio = el.querySelector('.dl-sello-vacio');
  if (vacio) { const d = document.createElement('div'); d.className = 'dls-sello__svg'; d.innerHTML = selloSvg(o.clinica ?? '', o.fecha); vacio.replaceWith(d); }
  if (!el.querySelector('.dls-sello__hint') && o.hint !== false) {
    const h = document.createElement('span'); h.className = 'dls-sello__hint'; h.setAttribute('aria-hidden', 'true');
    h.textContent = o.hint || 'Se sella al completar las firmas'; el.appendChild(h);
  }
  if (!o.puesto) el.classList.add('is-espera');
}
export async function estampar(el: HTMLElement | null, o: { host?: Element | null; retraso?: number } = {}) {
  if (!el || el.classList.contains('is-puesto')) return false;
  await espera(o.retraso || 0);
  el.classList.remove('is-espera', 'is-quita'); void el.offsetWidth; el.classList.add('is-puesto');
  await espera(300);
  golpe(o.host || el.closest('.dls-host')); el.classList.add('is-tinta');
  el.dispatchEvent(new CustomEvent('dls:sellado', { bubbles: true }));
  return true;
}
export function quitar(el: HTMLElement | null) {
  if (!el || !el.classList.contains('is-puesto')) return;
  el.classList.remove('is-puesto', 'is-tinta'); el.classList.add('is-quita');
  window.setTimeout(() => { el.classList.remove('is-quita'); el.classList.add('is-espera'); }, sinMovimiento() ? 0 : 320);
}

/** Una firma: cuatro esquinas la recortan y queda «Firmado ✓». */
export function firma(slot: HTMLElement | null, on: boolean, o: { caja?: string; texto?: string; quieto?: boolean } = {}) {
  if (!slot) return;
  const caja = slot.querySelector<HTMLElement>(o.caja || '.dlp-firma__trazo') || slot;
  let tag = slot.querySelector('.dls-firmado');
  if (!on) { slot.classList.remove('is-dls-ok'); tag?.remove(); return; }
  if (slot.classList.contains('is-dls-ok') && tag) return;
  tag?.remove(); // React pudo cambiar la clase del contenedor: no se duplica la marca
  slot.classList.add('is-dls-ok');
  tag = document.createElement('span'); tag.className = 'dls-firmado'; tag.innerHTML = `${CHECK}<b>${esc(o.texto || 'Firmado')}</b>`; caja.appendChild(tag);
  if (o.quieto || sinMovimiento() || !slot.getClientRects().length) { tag.classList.add('is-on', 'is-quieto'); return; }
  const rs = slot.getBoundingClientRect(), rc = caja.getBoundingClientRect(), L = 14;
  const ini = [[6, 6], [rs.width - L - 6, 6], [6, rs.height - L - 6], [rs.width - L - 6, rs.height - L - 6]];
  const x0 = rc.left - rs.left - 3, y0 = rc.top - rs.top - 3, x1 = rc.right - rs.left + 3 - L, y1 = rc.bottom - rs.top + 3 - L;
  const fin = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]];
  const esq = fin.map((_, i) => { const s = document.createElement('span'); s.className = `dls-esq dls-e${i}`; s.setAttribute('aria-hidden', 'true');
    s.style.transform = `translate(${ini[i]![0]}px,${ini[i]![1]}px)`; slot.appendChild(s); return s; });
  const t = tag;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    esq.forEach((s, i) => { s.classList.add('is-cierra'); s.style.transform = `translate(${fin[i]![0]}px,${fin[i]![1]}px)`; });
    window.setTimeout(() => { t.classList.add('is-on'); golpe(slot); }, 380);
    window.setTimeout(() => esq.forEach((s) => s.classList.add('is-va')), 820);
    window.setTimeout(() => esq.forEach((s) => s.remove()), 1300);
  }));
}

/** Timbre de goma: VÁLIDO / ALTERADO / REVOCADO / ANULADO / LISTO. */
const TIMBRES: Record<string, string> = { ok: 'Válido', alt: 'Alterado', rev: 'Revocado', anu: 'Anulado', pend: 'Por firmar', listo: 'Listo' };
export async function timbre(caja: HTMLElement | null, o: { estado?: string; texto?: string; codigo?: string; retraso?: number; host?: Element | null; sinGolpe?: boolean } = {}) {
  if (!caja) return null;
  const est = o.estado && TIMBRES[o.estado] ? o.estado : 'ok';
  let t = caja.querySelector<HTMLElement>(':scope > .dls-timbre');
  if (!t) { t = document.createElement('span'); caja.appendChild(t); }
  t.className = `dls-timbre dls-timbre--${est}`; t.setAttribute('role', 'img');
  t.setAttribute('aria-label', (o.texto || TIMBRES[est]!) + (o.codigo ? ` · ${o.codigo}` : ''));
  t.innerHTML = `<span class="dls-timbre__sup">${est === 'ok' || est === 'listo' ? CHECK : ''}${esc(o.texto || TIMBRES[est])}</span>${o.codigo ? `<span class="dls-timbre__cod">${esc(o.codigo)}</span>` : ''}`;
  await espera(o.retraso || 0);
  void t.offsetWidth; t.classList.add('is-puesto');
  if (!o.sinGolpe) window.setTimeout(() => golpe(o.host || caja), sinMovimiento() ? 0 : 240);
  return t;
}

/** Los caracteres «ruedan» hasta su valor. */
export function rodar(el: Element | null, texto: string, o: { dur?: number; retraso?: number } = {}) {
  if (!el) return;
  const fin = String(texto ?? '');
  if (sinMovimiento() || !fin) { el.textContent = fin; return; }
  const dur = o.dur || 900, t0 = performance.now() + (o.retraso || 0), fijo = /[\s\-·:.]/;
  const paso = (t: number) => {
    const k = (t - t0) / dur;
    if (k < 0) { requestAnimationFrame(paso); return; }
    let s = '';
    for (let i = 0; i < fin.length; i++) { const c = fin[i]!; s += fijo.test(c) || k > 0.25 + 0.75 * (i / fin.length) ? c : HEX[(Math.random() * 16) | 0]; }
    el.textContent = s;
    if (k < 1) requestAnimationFrame(paso); else el.textContent = fin;
  };
  requestAnimationFrame(paso);
}
export const grupos = (h: string, n = 5, l = 4) => String(h || '').toUpperCase().replace(/[^0-9A-F]/g, '').slice(0, n * l).match(new RegExp(`.{1,${l}}`, 'g')) || [];

/** Tarjeta final «Firmado y sellado» (personal). `sub` y `aviso` van como HTML: quien llama escapa lo del usuario. */
export function listo(o: { codigo: string; huella: string; sello: string; clinica: string; firmas: string[]; sub: string; aviso?: string; pdf?: () => void; titulo?: string; ir?: string }) {
  const previo = document.activeElement as HTMLElement | null, g = grupos(o.huella);
  const ov = document.createElement('div');
  ov.className = `dls-listo ${SELLO}`; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'dlsListoT');
  const sello = o.sello ? `<img src="${esc(o.sello)}" alt="Sello de la clínica">` : `<div class="dls-sello__svg">${selloSvg(o.clinica)}</div>`;
  ov.innerHTML = `<div class="dls-listo__card dls-host"><div class="dls-listo__hoja" aria-hidden="true">
      <i class="dls-listo__l is-t"></i><i class="dls-listo__l"></i><i class="dls-listo__l"></i><i class="dls-listo__l is-c"></i>
      <div class="dls-listo__firmas">${o.firmas.map((f) => `<span><i></i><small>${esc(f)}</small></span>`).join('')}</div>
      <div class="dls-sello dls-sello--hoja is-espera">${sello}</div><div class="dls-listo__timbre"></div></div>
    <h2 id="dlsListoT">${esc(o.titulo || 'Documento firmado y sellado')}</h2><p>${o.sub}</p>
    <div class="dls-huella" aria-label="Huella SHA-256"><small><span class="dls-huella__ico">${CHECK}</span> Huella SHA-256 · código ${esc(o.codigo || '—')}</small>
      <div class="dls-huella__g">${g.map((x) => `<b>${esc(x)}</b>`).join('')}</div></div>
    ${o.aviso ? `<p class="dls-listo__aviso">${o.aviso}</p>` : ''}
    <div class="dls-listo__acts">${o.pdf ? `<button type="button" class="ck-btn ck-btn--primary dls-btn" data-dls-pdf>${htmlIcono('file-down')} Abrir PDF</button>` : ''}
      <button type="button" class="ck-btn ck-btn--ghost dls-btn" data-dls-ir>${htmlIcono('arrow-right')} ${esc(o.ir || 'Ir al documento')}</button></div></div>`;
  document.body.appendChild(ov);
  requestAnimationFrame(() => ov.classList.add('is-on'));
  const card = ov.querySelector('.dls-listo__card'), hoja = ov.querySelector('.dls-listo__hoja')!;
  void espera(380).then(() => { hoja.classList.add('is-firmas'); return espera(620); })
    .then(() => estampar(ov.querySelector('.dls-sello'), { host: card }))
    .then(() => timbre(ov.querySelector('.dls-listo__timbre'), { estado: 'ok', texto: 'Firmado', codigo: o.codigo, retraso: 120, host: card }))
    .then(() => ov.querySelectorAll('.dls-huella__g b').forEach((b, i) => rodar(b, b.textContent ?? '', { retraso: i * 90, dur: 700 })));
  return new Promise<void>((res) => {
    const cerrar = () => { document.removeEventListener('keydown', tecla); ov.classList.remove('is-on'); window.setTimeout(() => ov.remove(), 260); previo?.focus?.(); res(); };
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') cerrar(); };
    document.addEventListener('keydown', tecla);
    const ir = ov.querySelector<HTMLButtonElement>('[data-dls-ir]')!;
    ir.addEventListener('click', cerrar);
    ov.querySelector('[data-dls-pdf]')?.addEventListener('click', () => o.pdf?.());
    window.setTimeout(() => (ov.querySelector<HTMLElement>('[data-dls-pdf]') || ir).focus(), 60);
  });
}
