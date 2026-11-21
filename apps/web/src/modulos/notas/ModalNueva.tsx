import { useEffect, useState } from 'react';
import type { OrigenBusca } from '@ecovita/shared';
import { Icono, Modal, Vacio, fecha } from '@/kit';
import * as api from './api';

/**
 * «Nueva nota de evolución» (NotaEvol.nueva / nuevaParaPaciente del CRM): busca entre las evaluaciones finalizadas y, desde
 * notas-1, también las consultas de Historia clínica (F1, docs/plan-flujo-clinico.md). Con `paciente`, solo las suyas.
 */
export function ModalNueva({ abierto, paciente = 0, onCerrar, elegir }: { abierto: boolean; paciente?: number; onCerrar: () => void; elegir: (o: OrigenBusca) => void }) {
  const [q, setQ] = useState(''), [res, setRes] = useState<OrigenBusca[] | null>(null), [error, setError] = useState('');
  useEffect(() => { if (!abierto) return; setQ(''); }, [abierto]);
  useEffect(() => {
    if (!abierto) return;
    setRes(null); setError('');
    const t = window.setTimeout(() => api.origenes(q.trim(), paciente).then(setRes, (e: Error) => setError(e.message)), q ? 320 : 0);
    return () => window.clearTimeout(t);
  }, [q, abierto, paciente]);
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Nueva nota de evolución" icono="notebook-pen" subtitulo="Elige la evaluación o la consulta a la que pertenece el control.">
      <div className="nt-nueva">
        {!paciente && <div className="ck-search"><Icono n="search" /><input type="search" className="ck-input" autoFocus value={q} onChange={(e) => setQ(e.target.value)}
          placeholder="Paciente, cédula o código de evaluación…" aria-label="Buscar evaluación o consulta" /></div>}
        {error ? <Vacio icono="triangle-alert" error titulo="No se pudo buscar" detalle={error} />
          : !res ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>
          : !res.length ? <Vacio icono="search-x" titulo={paciente ? 'Este paciente no tiene evaluaciones finalizadas ni consultas' : 'Sin evaluaciones finalizadas ni consultas que coincidan'}
            detalle="La nota de evolución sigue a una evaluación médica finalizada o a una consulta de Historia clínica." />
          : <ul className="nt-origenes">{res.map((o) => (
            <li key={`${o.origen}-${o.id}`}><button type="button" className="nt-origen-btn" onClick={() => elegir(o)}>
              <span className="nt-origen-btn__ico" data-o={o.origen}><Icono n={o.origen === 'consulta' ? 'dna' : 'stethoscope'} /></span>
              <span className="nt-origen-btn__t"><b>{o.paciente}</b><small>{o.origen === 'consulta' ? 'Consulta de Historia clínica' : `Evaluación ${o.codigo}`} · {fecha(o.fecha)}{o.documento ? ` · ${o.documento}` : ''}</small>
                <small>{o.detalle}</small></span><Icono n="chevron-right" /></button></li>))}</ul>}
      </div>
    </Modal>
  );
}
