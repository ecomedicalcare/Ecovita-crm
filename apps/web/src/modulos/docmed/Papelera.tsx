import { useEffect, useState } from 'react';
import type { OpcionesDocs } from '@ecovita/shared';
import { Boton, Cargando, Modal, Vacio, toast } from '@/kit';
import { PILA, SIMBOLO_MINI, SUB, conK } from './clases';
import { enviar, papelera, tipoDe, type Ambito } from './api';

/** Papelera de Recetas u Órdenes: lo borrado en los últimos 90 días, con quién y por qué; restaurar. */
export function Papelera({ abierto, onCerrar, ambito, op }: { abierto: boolean; onCerrar: () => void; ambito: Ambito; op: OpcionesDocs }) {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof papelera>> | null>(null);
  const cargar = () => papelera(ambito).then(setRows).catch((e: Error) => { toast('error', e.message); setRows([]); });
  useEffect(() => { if (abierto) { setRows(null); void cargar(); } }, [abierto]); // eslint-disable-line react-hooks/exhaustive-deps
  const restaurar = async (id: number) => { try { toast('ok', (await enviar('restaurar', { ids: [id] })).msg); void cargar(); } catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo restaurar.'); } };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Papelera" subtitulo="Lo borrado en los últimos 90 días" icono="trash-2" tamano="lg">
      {!rows ? <Cargando n={2} /> : !rows.length ? <Vacio icono="trash-2" titulo="La papelera está vacía" /> : (
        <ul className={PILA}>
          {rows.map((r) => { const t = tipoDe(op.tipos, r.tipo); return (
            <li key={r.id} className="flex flex-wrap items-center gap-4 rounded-lg border border-border p-4" style={conK(t.color)}>
              <span className={SIMBOLO_MINI} aria-hidden="true">{t.simbolo}</span>
              <span className="flex min-w-0 flex-1 flex-col"><b>{r.numero} · {r.paciente}</b><small className={SUB}>Borrado {r.borrado}{r.por ? ` por ${r.por}` : ''}{r.motivo ? ` · ${r.motivo}` : ''}</small></span>
              {op.perm.restaurar && <Boton variante="soft" tamano="sm" icono="rotate-ccw" onClick={() => void restaurar(r.id)}>Restaurar</Boton>}
            </li>); })}
        </ul>
      )}
    </Modal>
  );
}
