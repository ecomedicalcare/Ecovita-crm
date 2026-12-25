import { useEffect, useRef, useState } from 'react';
import { Boton, Modal, toast } from '@/kit';
import { Progress } from '@/components/ui/progress';
import { zipLote, type AvanceLote, type OrigenLote } from './api';
import { pedirEnvio, usePedidoEnvio } from './estado';
import { ModalEmpresas } from './ModalEmpresas';
import { ModalEnviar } from './ModalEnviar';

/** Los modales de envío de la evaluación (paciente, empresas y ZIP). Se monta en la lista y en la evaluación. */
export function EnviosEval() {
  const p = usePedidoEnvio(), cerrar = () => pedirEnvio(null);
  if (!p) return null;
  if (p.tipo === 'paciente') return <ModalEnviar id={p.id} cerrar={cerrar} />;
  if (p.tipo === 'empresas') return <ModalEmpresas origen={p.origen} cerrar={cerrar} />;
  return <ModalZip origen={p.origen} cerrar={cerrar} />;
}

/** ZIP de la selección o del filtro , con su avance y «Cancelar». */
function ModalZip({ origen, cerrar }: { origen: OrigenLote; cerrar: () => void }) {
  const [av, setAv] = useState<AvanceLote>({ hechos: 0, total: 0, actual: 'Buscando las evaluaciones firmadas…' });
  const [fin, setFin] = useState(false);
  const corte = useRef(false);
  useEffect(() => {
    zipLote(origen, setAv, () => corte.current).then((r) => {
      if (r) toast(r.errores ? 'warn' : 'ok', `${r.ok} evaluación(es) en el ZIP.${r.errores ? ` ${r.errores} con error (ver _errores.txt).` : ''}${r.omitidas ? ` ${r.omitidas} sin firmar quedaron fuera.` : ''}${r.tope ? ' Se incluyeron las primeras 100.' : ''}`);
      setFin(true); cerrar();
    }).catch((e: Error) => { toast('error', e.message); setFin(true); cerrar(); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pct = av.total ? Math.round((av.hechos / av.total) * 100) : 0;
  return (
    <Modal abierto onCerrar={() => { corte.current = true; cerrar(); }} titulo="Preparando el ZIP" icono="package" tamano="sm" subtitulo="Cada evaluación firmada en su PDF"
      pie={<Boton variante="ghost" disabled={fin} onClick={() => { corte.current = true; cerrar(); }}>Cancelar</Boton>}>
      <div className="grid gap-4">
        <Progress value={pct} aria-label="Avance del ZIP" />
        <p className="m-0 flex flex-wrap gap-x-2 gap-y-1 text-sm" role="status"><b className="font-semibold tabular-nums">{av.total ? `${av.hechos} de ${av.total}` : '…'}</b>
          {av.actual && <span className="min-w-0 break-words text-muted-foreground">{av.actual}</span>}</p>
      </div>
    </Modal>
  );
}
