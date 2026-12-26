import { useEffect, useRef, useState } from 'react';
import { Boton, Icono, Modal } from '@/kit';
import { useMarco } from '@/marco/useDatosMarco';
import { zipDocs, type AvanceZip } from '../pdf/zip';
import { ModalVisor } from '../visor/ModalVisor';
import { ModalEnvio } from './ModalEnvio';

/**
 * Montado una vez en Recetas y Órdenes: escucha «dm-enviar» (abre «Enviar al paciente» desde la lista, el expediente
 * o un menú) y «dm-zip» (descarga masiva en ZIP con su progreso y «Cancelar»).
 */
type Estado = { paso: 'armando'; a: AvanceZip } | { paso: 'listo'; ok: number; errores: string[] } | { paso: 'error'; msg: string };

export function HostDocs({ puedeEnviar }: { puedeEnviar: boolean }) {
  const [envio, setEnvio] = useState<number | null>(null);
  const [vis, setVis] = useState<{ ids: number[]; i: number } | null>(null);
  const [zip, setZip] = useState<number[] | null>(null);
  const [e, setE] = useState<Estado>({ paso: 'armando', a: { hechos: 0, total: 0, actual: '' } });
  const cancelado = useRef(false);
  const centro = useMarco()?.clinica?.nombreCom || 'Ecognia';

  useEffect(() => {
    const ve = (x: Event) => setEnvio((x as CustomEvent<number>).detail);
    const vz = (x: Event) => setZip((x as CustomEvent<number[]>).detail);
    const vv = (x: Event) => setVis((x as CustomEvent<{ ids: number[]; i: number }>).detail);
    window.addEventListener('dm-enviar', ve); window.addEventListener('dm-zip', vz); window.addEventListener('dm-visor', vv);
    return () => { window.removeEventListener('dm-enviar', ve); window.removeEventListener('dm-zip', vz); window.removeEventListener('dm-visor', vv); };
  }, []);

  useEffect(() => {
    if (!zip) return;
    cancelado.current = false;
    setE({ paso: 'armando', a: { hechos: 0, total: Math.min(zip.length, 200), actual: '' } });
    void zipDocs(zip, centro, (a) => setE({ paso: 'armando', a }), () => cancelado.current)
      .then((r) => { if (!r || cancelado.current) return; setE(r.ok ? { paso: 'listo', ...r } : { paso: 'error', msg: `No se pudo generar ningún PDF. ${r.errores[0] ?? ''}` }); })
      .catch((err: Error) => !cancelado.current && setE({ paso: 'error', msg: err.message || 'No se pudo preparar el ZIP.' }));
    return () => { cancelado.current = true; };
  }, [zip]); // eslint-disable-line react-hooks/exhaustive-deps

  const pct = e.paso === 'armando' ? Math.round((e.a.hechos / Math.max(1, e.a.total)) * 100) : e.paso === 'listo' ? 100 : 0;
  return (
    <>
      <ModalVisor ids={vis?.ids ?? null} inicio={vis?.i ?? 0} onCerrar={() => setVis(null)} puedeEnviar={puedeEnviar} />
      <ModalEnvio id={envio} onCerrar={() => setEnvio(null)} />
      <Modal abierto={!!zip} onCerrar={() => setZip(null)} titulo="Documentos en ZIP" subtitulo="Un PDF por documento, con el mismo diseño del impreso" icono="package" tamano="sm"
        pie={<Boton onClick={() => setZip(null)}>{e.paso === 'armando' ? 'Cancelar' : 'Cerrar'}</Boton>}>
        <div className="grid gap-2" aria-live="polite">
          {e.paso === 'error' ? <p className="m-0 flex gap-2 text-sm text-destructive-texto [&>svg]:size-4 [&>svg]:flex-none"><Icono n="circle-alert" /> {e.msg}</p> : <>
            <div className="flex justify-between gap-2 text-sm"><b>{e.paso === 'armando' ? `Generando PDF ${Math.min(e.a.hechos + 1, e.a.total)} de ${e.a.total}` : 'ZIP listo y descargado'}</b><span className="tabular-nums">{pct}%</span></div>
            <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Avance del ZIP"><i className="block h-full rounded-full bg-primary animable:transition-all" style={{ width: `${Math.max(pct, 3)}%` }} /></div>
            {e.paso === 'armando' && e.a.actual && <p className="m-0 truncate text-xs text-muted-foreground">{e.a.actual}</p>}
            {e.paso === 'listo' && <ul className="m-0 grid list-none gap-2 p-0 text-sm [&_li]:flex [&_li]:items-center [&_li]:gap-2 [&_svg]:size-4"><li className="[&>svg]:text-ok-texto"><Icono n="file-check-2" /> {e.ok} documento{e.ok === 1 ? '' : 's'} en PDF</li>
              {e.errores.length > 0 && <li className="text-destructive-texto"><Icono n="circle-alert" /> {e.errores.length} con error (ver _errores.txt)</li>}
              {zip && zip.length > 200 && <li><Icono n="info" /> Solo los primeros 200 (límite por descarga).</li>}</ul>}
          </>}
        </div>
      </Modal>
    </>
  );
}
