import { useEffect, useRef, useState } from 'react';
import type { PedidoHcMasivo, RespuestaHcMasivo } from '@ecovita/shared';
import { Boton, Icono, Modal, nf, plural } from '@/kit';
import { Barra } from '@/components/ecognia/Avance';
import { Aviso } from '@/components/ecognia/Bloques';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { armarZip, type Avance } from './zip';

/**
 * «Exportar HC» de la lista: pide las historias (hasta 100), arma un PDF por paciente y el
 * ZIP aquí mismo, con barra de avance y opción de cancelar.
 */
const LINEA = 'flex items-start gap-2';

type Estado =
  | { paso: 'leyendo' }
  | { paso: 'armando'; a: Avance }
  | { paso: 'listo'; ok: number; sinHc: number; errores: string[]; url: string; nombre: string }
  | { paso: 'error'; msg: string };

export function ModalHcZip({ pedido, onCerrar }: { pedido: PedidoHcMasivo | null; onCerrar: () => void }) {
  const [e, setE] = useState<Estado>({ paso: 'leyendo' });
  const cancelado = useRef(false);

  useEffect(() => {
    if (!pedido) return;
    cancelado.current = false;
    setE({ paso: 'leyendo' });
    let url = '';
    void (async () => {
      try {
        const d = await api<RespuestaHcMasivo>('/api/pacientes/hc-masivo', { method: 'POST', body: JSON.stringify(pedido) });
        if (cancelado.current) return;
        if (!d.expedientes.length) {
          setE({ paso: 'error', msg: d.sinHc.length ? 'Ninguno de los pacientes tiene historia clínica registrada.' : 'No hay pacientes con historia clínica en esta selección.' });
          return;
        }
        const r = await armarZip(d, (a) => setE({ paso: 'armando', a }), () => cancelado.current);
        if (!r || cancelado.current) return;
        if (!r.ok) return setE({ paso: 'error', msg: `No se pudo generar ningún PDF. ${r.errores[0] ?? ''}` });
        url = URL.createObjectURL(r.blob);
        setE({ paso: 'listo', ok: r.ok, sinHc: d.sinHc.length, errores: r.errores, url, nombre: r.nombre });
        descargar(url, r.nombre);
      } catch (err) {
        if (!cancelado.current) setE({ paso: 'error', msg: (err as Error).message || 'No se pudo preparar el ZIP.' });
      }
    })();
    return () => {
      cancelado.current = true;
      if (url) window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    };
  }, [pedido]);

  const pct = e.paso === 'armando' ? Math.round((e.a.hechos / Math.max(1, e.a.total)) * 100) : e.paso === 'listo' ? 100 : 0;
  const trabajando = e.paso === 'leyendo' || e.paso === 'armando';
  return (
    <Modal
      abierto={!!pedido}
      onCerrar={onCerrar}
      titulo="Historias clínicas en ZIP"
      subtitulo="Un PDF por paciente, con el mismo contenido que la historia clínica impresa"
      icono="package"
      tamano="sm"
      pie={
        <>
          <Boton onClick={onCerrar}>{trabajando ? 'Cancelar' : 'Cerrar'}</Boton>
          {e.paso === 'listo' && <Boton variante="primary" icono="download" onClick={() => descargar(e.url, e.nombre)}>Descargar de nuevo</Boton>}
        </>
      }
    >
      <div className="grid gap-4 text-sm" aria-live="polite">
        {e.paso === 'error' ? <Aviso tono="peligro" titulo="No se pudo preparar el ZIP">{e.msg}</Aviso> : (
          <>
            <div className="grid gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <b>{e.paso === 'leyendo' ? 'Leyendo las historias clínicas…' : e.paso === 'armando' ? `Generando PDF ${Math.min(e.a.hechos + 1, e.a.total)} de ${e.a.total}` : 'ZIP listo'}</b>
                <span className="text-muted-foreground tabular-nums">{pct} %</span>
              </div>
              <Barra valor={e.paso === 'leyendo' ? 4 : pct} clase="h-2" />
              {e.paso === 'armando' && e.a.actual && <span className="break-words text-muted-foreground">{e.a.actual}</span>}
            </div>
            {e.paso === 'listo' && (
              <ul className="m-0 grid list-none gap-2 p-0 [&_svg]:size-4 [&_svg]:flex-none">
                <li className={cn(LINEA, 'text-ok-texto')}><Icono n="file-check-2" /> {plural(e.ok, 'historia clínica', 'historias clínicas')} en PDF</li>
                {e.sinHc > 0 && <li className={cn(LINEA, 'text-aviso-texto')}><Icono n="clipboard-x" /> {nf(e.sinHc)} sin historia clínica (la lista va dentro del ZIP)</li>}
                {e.errores.length > 0 && <li className={cn(LINEA, 'text-destructive-texto')}><Icono n="triangle-alert" /> {nf(e.errores.length)} con error (detalle en _errores.txt, dentro del ZIP)</li>}
              </ul>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

function descargar(url: string, nombre: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
}
