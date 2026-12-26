import { Boton, Cargando, Modal, Vacio, confirmar, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import { claveLotes, deshacer, lotes } from './api-empleados';
import { Insignia } from '@/components/ecognia/Insignias';
import { CAJA } from '../clases';

/** Importaciones de la nómina (empresas-3): cada lote con su resumen y el botón para deshacerlo. */
export function ModalLotes({ empresa, abierto, onCerrar, editar }: { empresa: number; abierto: boolean; onCerrar: () => void; editar: boolean }) {
  const { datos: l, recargar } = useConsulta(claveLotes(empresa), () => lotes(empresa), { frescoMs: 0, activa: abierto });
  const quitar = async (id: number) => {
    if (!(await confirmar({ title: `¿Deshacer el lote ${id}?`, text: 'Se quitan los pacientes que creó (si no tienen nada clínico), los vinculados vuelven a su empresa anterior y las bajas se reactivan.',
      icon: 'warning', confirmButtonText: 'Deshacer' })).isConfirmed) return;
    try { toast('ok', (await deshacer(empresa, id)).mensaje); void recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} tamano="lg" icono="history" titulo="Importaciones de la nómina" pie={<Boton onClick={onCerrar}>Cerrar</Boton>}>
      {!l ? <Cargando n={2} /> : !l.length ? <Vacio icono="file-spreadsheet" titulo="Todavía no se ha importado ninguna nómina" /> : (
        <ul className="m-0 grid list-none gap-2 p-0">{l.map((x) => (
          <li key={x.id} className={cn(CAJA, 'flex-wrap', x.deshecho && 'opacity-65')}>
            <span className="grid min-w-0 flex-1 basis-56 gap-0.5 text-sm">
              <b className="wrap-anywhere">Lote {x.id}{x.archivo && ` · ${x.archivo}`}</b>
              <small className="text-muted-foreground">{x.fecha.split(' ')[0]!.split('-').reverse().join('/')} {x.fecha.split(' ')[1]}{x.por && ` · ${x.por}`}</small>
              <small>{x.nuevos} nuevos · {x.vinculados} vinculados · {x.actualizados} actualizados · {x.omitidos} omitidos{x.bajas ? ` · ${x.bajas} bajas` : ''}</small>
            </span>
            {x.deshecho ? <Insignia tono="neutro" icono="undo-2">Deshecho</Insignia>
              : editar && <Boton variante="danger-ghost" tamano="sm" icono="undo-2" onClick={() => void quitar(x.id)}>Deshacer</Boton>}
          </li>))}</ul>)}
    </Modal>
  );
}
