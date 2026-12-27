import { useEffect, useRef } from 'react';
import type { PrepFirmaDl } from '@ecovita/shared';
import type { EstadoFirma } from './estado';
import { sinMovimiento, estampar, firma, golpe, preparar, quitar, rodar, timbre } from './sello';

/** DlfSellado: cada firma que entra queda «Firmado ✓»; con todas, el sello cae solo sobre «Por la institución»; si se borra una, se levanta. */
export function useSellado(d: PrepFirmaDl, e: EstadoFirma | null) {
  const listo = useRef(false);
  useEffect(() => { if (e) preparar(document.getElementById('dlpSello'), { clinica: d.clinica.nombre }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!e) return;
    const q = (s: string) => document.querySelector<HTMLElement>(`#dlFirmas ${s}`), med = document.getElementById('dlFirmaMedico');
    firma(q('.dlp-firma.is-decl'), e.pasos.firma!.ok);
    firma(document.getElementById('dlfTesSlot'), !!(e.tes.nombre.trim() && e.tes.firma));
    firma(med, !!(e.pasos.medico!.ok && med?.querySelector('.dlp-firma__trazo img')));
    const dir = q('.dlp-firma.is-dir'), sello = document.getElementById('dlpSello'), hoja = document.getElementById('dlFirmas');
    if (e.todo && !listo.current) {
      listo.current = true;
      const golpeFinal = () => { if (dir?.querySelector('.dlp-firma__trazo img')) firma(dir, true); if (sello) void estampar(sello, { host: document.getElementById('docPaper'), retraso: 200 }); else golpe(document.getElementById('docPaper')); };
      const r = hoja?.getBoundingClientRect();
      if (hoja && r && !(r.top > 40 && r.bottom < window.innerHeight - 40)) { hoja.scrollIntoView({ behavior: sinMovimiento() ? 'auto' : 'smooth', block: 'center' }); window.setTimeout(golpeFinal, sinMovimiento() ? 0 : 520); }
      else golpeFinal();
    } else if (!e.todo && listo.current) { listo.current = false; quitar(sello); firma(dir, false); }
  });
}

/** Documento ya firmado: al llegar a las firmas se marcan, cae el sello y el pie muestra su timbre (VÁLIDO / ALTERADO / REVOCADO / ANULADO). */
export function useSelloVista(d: PrepFirmaDl) {
  useEffect(() => {
    if (d.modo !== 'ver' || !d.doc) return;
    const firmas = document.getElementById('dlFirmas'), sello = document.getElementById('dlpSello'), verif = document.querySelector<HTMLElement>('.dlp-verif__cod');
    const est = d.doc.estado_ef === 'firmado' ? (d.doc.integro === false ? 'alt' : 'ok') : d.doc.estado_ef === 'revocado' ? 'rev' : 'anu';
    if (sello) preparar(sello, { clinica: d.clinica.nombre, hint: false });
    const ver = () => {
      document.querySelectorAll<HTMLElement>('#dlFirmas .dlp-firma').forEach((f) => { if (f.querySelector('.dlp-firma__trazo img')) firma(f, true, { quieto: true }); });
      if (sello) void estampar(sello, { host: document.getElementById('docPaper') });
      if (verif) { verif.classList.add('dls-verif'); const b = verif.querySelector('b'); if (b) rodar(b, b.textContent ?? '', { dur: 800 }); void timbre(verif, { estado: est, retraso: 700, sinGolpe: true }); }
    };
    if (!firmas || !('IntersectionObserver' in window)) { ver(); return; }
    const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { io.disconnect(); ver(); } }, { threshold: 0.25 });
    io.observe(firmas);
    return () => io.disconnect();
  }, [d]);
}
