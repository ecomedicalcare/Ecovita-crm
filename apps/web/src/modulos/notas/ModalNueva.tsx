import { useEffect, useState } from 'react';
import type { OrigenBusca } from '@ecovita/shared';
import { Buscador, Cargando, Icono, Modal, Vacio, fecha } from '@/kit';
import { CajaIcono } from '@/components/ecognia/Insignias';
import * as api from './api';
import { FILA_BOTON, LISTA } from './clases';

/**
 * «Nueva nota de evolución»: busca entre las evaluaciones finalizadas y las consultas cerradas de Historia clínica (F1,
 * docs/plan-flujo-clinico.md). Con `paciente`, solo las suyas.
 */
export function ModalNueva({ abierto, paciente = 0, onCerrar, elegir }: { abierto: boolean; paciente?: number; onCerrar: () => void; elegir: (o: OrigenBusca) => void }) {
  const [q, setQ] = useState(''), [res, setRes] = useState<OrigenBusca[] | null>(null), [error, setError] = useState('');
  useEffect(() => { if (abierto) setQ(''); }, [abierto]);
  useEffect(() => {
    if (!abierto) return;
    let vivo = true; // una respuesta que llega tarde no pisa la de la última búsqueda
    setRes(null); setError('');
    const t = window.setTimeout(() => api.origenes(q.trim(), paciente).then((r) => { if (vivo) setRes(r); }, (e: Error) => { if (vivo) setError(e.message); }), q ? 320 : 0);
    return () => { vivo = false; window.clearTimeout(t); };
  }, [q, abierto, paciente]);
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Nueva nota de evolución" icono="notebook-pen" subtitulo="La evaluación abre su nota; el paciente de una consulta, su control en el Consultorio.">
      <div className="flex min-h-40 min-w-0 flex-col gap-4">
        {!paciente && <Buscador valor={q} onCambiar={setQ} placeholder="Paciente, cédula o código…" etiqueta="Buscar evaluación o consulta" clase="flex-none" />}
        {error ? <Vacio icono="triangle-alert" error titulo="No se pudo buscar" detalle={error} />
          : !res ? <Cargando n={2} />
          : !res.length ? <Vacio icono="search-x" titulo={paciente ? 'Este paciente no tiene nada que seguir todavía' : 'Nada coincide con la búsqueda'}
            detalle="La nota sigue a una evaluación médica finalizada o a una consulta cerrada de Historia clínica." />
          : <ul className={LISTA}>{res.map((o) => (
            <li key={`${o.origen}-${o.id}`}><button type="button" className={FILA_BOTON} onClick={() => elegir(o)}>
              <CajaIcono icono={o.origen === 'consulta' ? 'dna' : 'stethoscope'} />
              <span className="grid min-w-0 flex-1 gap-1"><b className="font-semibold break-words">{o.paciente}</b>
                <span className="text-xs text-muted-foreground">{[o.origen === 'consulta' ? 'Control en el Consultorio' : `Evaluación ${o.codigo}`, fecha(o.fecha), o.documento].filter(Boolean).join(' · ')}</span>
                {o.detalle && <span className="line-clamp-2 text-xs">{o.detalle}</span>}</span>
              <Icono n="chevron-right" className="size-4 flex-none text-muted-foreground" /></button></li>))}</ul>}
      </div>
    </Modal>
  );
}
