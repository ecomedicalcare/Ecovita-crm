import { useCallback, useEffect, useRef, useState } from 'react';
import type { EstadoTv, LlamadoTv } from '@ecovita/shared';
import { api, ErrorApi } from '@/lib/api';
import { activar, decir, ding, espera, prepararVoz, textoAnuncio } from './audio';

/**
 * Sondeo de la sala y anuncio de los llamados (agenda-tv.php): pide el estado cada `refresco` segundos sin recargar,
 * y cada llamado nuevo (seq mayor al último visto) se anuncia uno por uno: aviso grande + timbre + voz repetida.
 * Lo que ya estaba llamado al abrir no se vuelve a anunciar, ni los llamados de más de 150 s (el TV estuvo apagado).
 */
export function useSala(token: string | null) {
  const [d, setD] = useState<EstadoTv | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enVivo, setEnVivo] = useState<{ ok: boolean; hora: Date }>({ ok: true, hora: new Date() });
  const [aviso, setAviso] = useState<LlamadoTv | null>(null);
  const [audioOk, setAudioOk] = useState(false);
  const [, setVoces] = useState(0);
  const r = useRef({ seq: -1, cola: [] as LlamadoTv[], anunciando: false, fallos: 0, audio: false, d: null as EstadoTv | null });

  const anunciar = useCallback(async (it: LlamadoTv) => {
    const o = r.current.d?.opc;
    if (!o) return;
    setAviso(it);
    const t0 = Date.now();
    if (r.current.audio) {
      if (o.sonido) { ding(); await espera(1300); }
      if (o.voz) {
        const txt = textoAnuncio(it, o);
        for (let i = 0; i < (it.prueba ? 1 : o.vozRepetir || 1); i++) { await decir(txt, o.vozVel); await espera(700); }
      }
    }
    const resta = (o.aviso || 10) * 1000 - (Date.now() - t0);
    if (resta > 0) await espera(resta);
    setAviso(null);
    await espera(450);
  }, []);

  const procesar = useCallback(async () => {
    const x = r.current;
    if (x.anunciando) return;
    x.anunciando = true;
    try { while (x.cola.length) await anunciar(x.cola.shift()!); } finally { x.anunciando = false; }
  }, [anunciar]);

  const recibir = useCallback((e: EstadoTv) => {
    const x = r.current;
    x.d = e;
    if (x.seq < 0) x.seq = e.seq; // al abrir: lo ya llamado no se anuncia
    if (e.seq < x.seq) x.seq = e.seq; // se reinició el día
    for (const l of e.llamados.filter((l) => l.s > x.seq).sort((a, b) => a.s - b.s)) {
      x.seq = Math.max(x.seq, l.s);
      if (l.edad > 150) continue;
      if (l.id && x.cola.some((c) => c.id === l.id)) continue;
      x.cola.push(l);
    }
    setD(e);
    void procesar();
  }, [procesar]);

  useEffect(() => {
    let vivo = true, timer = 0;
    const url = token ? `/api/tv?t=${encodeURIComponent(token)}` : '/api/tv';
    const cargar = async () => {
      try {
        recibir(await api<EstadoTv>(url, { cache: 'no-store' }));
        r.current.fallos = 0; setError(null); setEnVivo({ ok: true, hora: new Date() });
      } catch (e) {
        if (e instanceof ErrorApi && (e.status === 403 || e.status === 401)) setError(e.message);
        if (++r.current.fallos >= 2) setEnVivo((v) => ({ ...v, ok: false }));
      }
      if (vivo) timer = window.setTimeout(cargar, Math.max(3, r.current.d?.opc.refresco ?? 5) * 1000);
    };
    void cargar();
    return () => { vivo = false; clearTimeout(timer); };
  }, [token, recibir]);

  useEffect(() => { prepararVoz(() => setVoces((n) => n + 1)); }, []);

  const activarAudio = useCallback(() => {
    activar(); r.current.audio = true; setAudioOk(true); ding();
  }, []);
  const prueba = useCallback((it: LlamadoTv) => { r.current.cola.push(it); void procesar(); }, [procesar]);

  return { d, error, enVivo, aviso, audioOk, activarAudio, prueba };
}
