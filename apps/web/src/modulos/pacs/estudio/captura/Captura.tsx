import { useEffect, useRef, useState } from 'react';
import { Boton, Icono, Modal, Seleccion, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { subirConProgreso } from '@/lib/api';
import { refrescar } from '../../api';
import { MIME_MP4, useCaptura } from './useCaptura';

/**
 * pacs-d5a · «Capturar desde el equipo», para los equipos sin DICOM (o mientras se instala el puente): la imagen del
 * equipo entra por una capturadora USB y se ve aquí en vivo. «Tomar imagen» (o la barra espaciadora) guarda el cuadro
 * en PNG en el estudio; «Grabar clip» guarda un MP4 de hasta 60 s con su primer cuadro. Cada captura se sube al momento.
 */
const hora = () => new Date().toLocaleTimeString('es-DO', { hour12: false }).replace(/:/g, '-');
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function Captura({ estudioId, abierto, onCerrar }: { estudioId: number; abierto: boolean; onCerrar: (huboCambios: boolean) => void }) {
  const c = useCaptura(abierto);
  const [hechas, setHechas] = useState({ img: 0, clip: 0 }), [subiendo, setSubiendo] = useState(0), cambios = useRef(false);
  useEffect(() => { if (abierto) { setHechas({ img: 0, clip: 0 }); cambios.current = false; } }, [abierto]);

  const subir = async (imagen: Blob, clip?: Blob) => {
    setSubiendo((n) => n + 1);
    const fd = new FormData(), n = `Captura ${hora()}`;
    fd.append('estudio_id', String(estudioId)); fd.append('imagen', imagen, `${n}.png`);
    if (clip) fd.append('video', clip, `${n}.mp4`);
    try {
      await subirConProgreso('/api/pacs/subir', fd);
      cambios.current = true; setHechas((h) => (clip ? { ...h, clip: h.clip + 1 } : { ...h, img: h.img + 1 }));
    } catch (e) { toast('error', `No se guardó ${clip ? 'el clip' : 'la imagen'}: ${(e as Error).message}`); }
    setSubiendo((x) => x - 1);
  };
  const tomar = async () => { const b = await c.cuadro(); if (b) void subir(b); };
  useEffect(() => {
    if (!abierto) return undefined;
    const t = (e: KeyboardEvent) => { if (e.code === 'Space' && !(e.target as HTMLElement).closest('input,select,textarea,button,[role=combobox]')) { e.preventDefault(); void tomar(); } };
    window.addEventListener('keydown', t); return () => window.removeEventListener('keydown', t);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  const cerrar = () => { c.detener(); if (cambios.current) refrescar(); onCerrar(cambios.current); };
  const total = hechas.img + hechas.clip;

  return (
    <Modal abierto={abierto} onCerrar={cerrar} titulo="Capturar desde el equipo" icono="monitor" tamano="xl"
      subtitulo="La imagen del equipo entra por la capturadora USB. Cada captura se guarda en el estudio al momento."
      pie={<>
        <Boton variante="ghost" onClick={cerrar}>Cerrar</Boton>
        {MIME_MP4 && (c.grabando ? <Boton variante="ghost" icono="square" onClick={c.detener}>Detener · {mmss(c.grabando)}</Boton>
          : <Boton variante="ghost" icono="circle-dot" disabled={!c.listo} onClick={() => void c.grabar((clip, primero) => void subir(primero, clip))}>Grabar clip</Boton>)}
        <Boton variante="primary" icono="camera" disabled={!c.listo} onClick={() => void tomar()} title="También con la barra espaciadora" aria-keyshortcuts="Space">Tomar imagen</Boton>
      </>}>
      <div className="grid gap-4">
        {c.error ? <Aviso tono="aviso">{c.error}</Aviso> : null}
        {c.entradas.length > 1 && <Seleccion etiqueta="Entrada de video" valor={c.entrada || c.entradas[0]?.deviceId} onCambiar={c.setEntrada}
          opciones={c.entradas.map((d, i) => ({ valor: d.deviceId, etiqueta: d.label || `Entrada ${i + 1}` }))} />}
        <div className="relative grid aspect-video w-full place-items-center overflow-hidden rounded-md bg-visor text-visor-tenue">
          <video ref={c.video} className="size-full object-contain" autoPlay muted playsInline aria-label="Imagen en vivo del equipo" />
          {!c.listo && !c.error && <Icono n="loader" className="absolute size-6 animate-spin" />}
          {c.grabando > 0 && <span className="absolute top-2 left-2 inline-flex items-center gap-2 rounded-sm bg-visor-velo px-2 py-1 text-xs font-semibold text-visor-texto">
            <span className="size-2 rounded-full bg-destructive" /> Grabando {mmss(c.grabando)} de {mmss(c.maxSegundos)}</span>}
        </div>
        <p className="m-0 flex flex-wrap items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
          <Icono n={subiendo ? 'loader' : 'circle-check'} className="size-4" />
          {subiendo ? 'Guardando en el estudio…' : total ? `Guardadas: ${hechas.img} ${hechas.img === 1 ? 'imagen' : 'imágenes'}${MIME_MP4 ? ` y ${hechas.clip} ${hechas.clip === 1 ? 'clip' : 'clips'}` : ''}.` : 'Todavía no hay capturas.'}
          {!MIME_MP4 && ' Este navegador no graba clips en MP4: usa Chrome o Edge al día.'}
        </p>
      </div>
    </Modal>
  );
}
