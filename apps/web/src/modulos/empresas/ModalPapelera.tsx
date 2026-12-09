import { useEffect, useState } from 'react';
import { Boton, Modal, Vacio, toast } from '@/kit';
import { api } from '@/lib/api';
import { refrescar } from './api';
import { Checkbox } from '@/components/ui/checkbox';
import { CAJA } from './clases';

/** Papelera de empresas (empresas-2): las eliminadas con cuándo, quién y el motivo; se restauran una o varias (superadmin). */
interface Borrada { id: number; nombre: string; rnc: string; motivo: string; fecha: string; por: string }

export function ModalPapelera({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const [l, setL] = useState<Borrada[] | null>(null);
  const [sel, setSel] = useState<number[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const cargar = () => api<Borrada[]>('/api/empresas/papelera', { cache: 'no-store' }).then(setL).catch((e: Error) => (toast('error', e.message), setL([])));
  useEffect(() => { if (abierto) (setSel([]), setL(null), void cargar()); }, [abierto]);
  const restaurar = async () => {
    setOcupado(true);
    try {
      toast('ok', (await api<{ mensaje: string }>('/api/empresas/papelera', { method: 'POST', body: JSON.stringify({ ids: sel }) })).mensaje);
      refrescar(); setSel([]); await cargar();
    } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Papelera de empresas" icono="trash-2" tamano="lg" subtitulo="Restaurar una empresa la devuelve al directorio con todos sus datos."
      pie={<><Boton onClick={onCerrar}>Cerrar</Boton><Boton variante="primary" icono="rotate-ccw" ocupado={ocupado} disabled={!sel.length} onClick={() => void restaurar()}>Restaurar {sel.length || ''}</Boton></>}>
      {!l ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : !l.length ? <Vacio icono="trash-2" titulo="La papelera está vacía" /> : (
        <ul className="m-0 grid list-none gap-2 p-0">{l.map((x) => (
          <li key={x.id}><label className={`${CAJA} cursor-pointer items-start`}>
            <Checkbox className="mt-0.5" checked={sel.includes(x.id)} onCheckedChange={(v) => setSel((a) => (v === true ? [...a, x.id] : a.filter((y) => y !== x.id)))} aria-label={`Restaurar ${x.nombre}`} />
            <span className="min-w-0 wrap-anywhere"><b>{x.nombre}</b>{x.rnc && <small> · RNC {x.rnc}</small>}<small className="block text-muted-foreground">Eliminada el {x.fecha.split(' ')[0]!.split('-').reverse().join('/')}{x.por ? ` por ${x.por}` : ''}{x.motivo ? ` · «${x.motivo}»` : ''}</small></span>
          </label></li>))}</ul>)}
    </Modal>
  );
}
