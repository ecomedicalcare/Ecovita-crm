import { useEffect, useState } from 'react';
import type { OpcionesDocs } from '@ecovita/shared';
import { Boton, Modal, Vacio, toast } from '@/kit';
import { enviar, papelera, tipoDe, type Ambito } from './api';

/** Papelera de Recetas u Órdenes (papelera-indicaciones.php): lo borrado en los últimos 90 días, con quién y por qué; restaurar. */
export function Papelera({ abierto, onCerrar, ambito, op }: { abierto: boolean; onCerrar: () => void; ambito: Ambito; op: OpcionesDocs }) {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof papelera>> | null>(null);
  const cargar = () => papelera(ambito).then(setRows).catch((e: Error) => { toast('error', e.message); setRows([]); });
  useEffect(() => { if (abierto) { setRows(null); void cargar(); } }, [abierto]); // eslint-disable-line react-hooks/exhaustive-deps
  const restaurar = async (id: number) => { try { toast('ok', (await enviar('restaurar', { ids: [id] })).msg); void cargar(); } catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo restaurar.'); } };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Papelera" subtitulo="Lo borrado en los últimos 90 días" icono="trash-2" tamano="lg">
      {!rows ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : !rows.length ? <Vacio icono="trash-2" titulo="La papelera está vacía" /> : (
        <ul className="dm-pap">
          {rows.map((r) => { const t = tipoDe(op.tipos, r.tipo); return (
            <li key={r.id} style={{ ['--k' as string]: t.color }}>
              <span className="dm-sym is-mini">{t.simbolo}</span>
              <span className="dm-pap__t"><b>{r.numero} · {r.paciente}</b><small>Borrado {r.borrado}{r.por ? ` por ${r.por}` : ''}{r.motivo ? ` · ${r.motivo}` : ''}</small></span>
              {op.perm.restaurar && <Boton variante="soft" tamano="sm" icono="rotate-ccw" onClick={() => void restaurar(r.id)}>Restaurar</Boton>}
            </li>); })}
        </ul>
      )}
    </Modal>
  );
}
