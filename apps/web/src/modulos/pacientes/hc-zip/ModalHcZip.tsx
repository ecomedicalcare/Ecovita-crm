import { useEffect, useRef, useState } from 'react';
import type { PedidoHcMasivo, RespuestaHcMasivo } from '@ecovita/shared';
import { Boton, Icono, Modal } from '@/kit';
import { Progress } from '@/components/ui/progress';
import { api } from '@/lib/api';
import { armarZip, type Avance } from './zip';

/**
 * «Exportar HC» de la lista: pide las historias (hasta 100), arma un PDF por paciente y el
 * ZIP aquí mismo, con barra de avance y opción de cancelar. Antes el CRM dejaba la pestaña en blanco hasta terminar.
 */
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
      <div className="grid gap-2.5" aria-live="polite">
        {e.paso === 'error' ? (
          <p className="m-0 flex items-start gap-2 text-sm text-destructive-texto wrap-anywhere"><Icono n="circle-alert" className="mt-0.5 flex-none" /> {e.msg}</p>
        ) : (
          <>
            <div className="flex items-baseline justify-between gap-4">
              <b>{e.paso === 'leyendo' ? 'Leyendo las historias clínicas…' : e.paso === 'armando' ? `Generando PDF ${Math.min(e.a.hechos + 1, e.a.total)} de ${e.a.total}` : 'ZIP listo'}</b>
              <span className="text-muted-foreground tabular-nums">{pct} %</span>
            </div>
            <Progress value={e.paso === 'leyendo' ? 4 : pct} aria-label="Avance del ZIP" className="h-2.5" />
            {e.paso === 'armando' && e.a.actual && <p className="m-0 text-sm text-muted-foreground wrap-anywhere">{e.a.actual}</p>}
            {e.paso === 'listo' && (
              <ul className="m-0 mt-1 grid list-none gap-2 p-0 text-sm *:flex *:items-center *:gap-2">
                <li><Icono n="file-check-2" className="text-primary dark:text-primary-claro" /> {e.ok} historia{e.ok === 1 ? '' : 's'} clínica{e.ok === 1 ? '' : 's'} en PDF</li>
                {e.sinHc > 0 && <li><Icono n="clipboard-x" className="text-aviso-texto" /> {e.sinHc} sin historia clínica (anotados en el manifiesto)</li>}
                {e.errores.length > 0 && <li><Icono n="triangle-alert" className="text-destructive-texto" /> {e.errores.length} con error (ver _errores.txt)</li>}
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
