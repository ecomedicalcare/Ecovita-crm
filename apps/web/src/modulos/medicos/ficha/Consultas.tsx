import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import type { Medico } from '@ecovita/shared';
import { Cargando, Codigo, Icono, Paginacion, Vacio, nf } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { useConsulta } from '@/lib/consulta';
import { claveConsultas, consultas, enCrm } from '../api';
import { Cabeza, fechaLarga, hora, tipoConsulta } from '../piezas';

/** Consultas del médico en la Historia clínica, filtradas por período o borradores (accion=consultas). */
/** Renglón de una consulta: tipo, paciente, diagnóstico, signos y estado; en el celular el diagnóstico baja de línea. */
const FILA = 'grid grid-cols-md-consulta items-center gap-3 rounded-lg border border-border bg-card px-3 py-2 text-foreground no-underline hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-ring md:grid-cols-md-consulta-ancha';
const FILTROS: [string, string][] = [['', 'Todas'], ['hoy', 'Hoy'], ['semana', '7 días'], ['mes', '30 días'], ['borrador', 'Borradores']];

export function Consultas({ m, activa, contar }: { m: Medico; activa: boolean; contar: (n: number) => void }) {
  const [fil, setFil] = useState('');
  const [page, setPage] = useState(1);
  const periodo = fil === 'borrador' ? '' : fil;
  const estado = fil === 'borrador' ? 'borrador' : '';
  const { datos: d, error } = useConsulta(claveConsultas(m.id, periodo, estado, page), () => consultas(m.id, periodo, estado, page), { activa, mantener: true });
  useEffect(() => { if (d && !fil) contar(d.total); }, [d, fil, contar]);
  return (
    <div className="flex flex-col gap-6">
      <Cabeza ico="stethoscope" titulo="Consultas" sub="Cada consulta registrada en la Historia clínica con este médico." />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar consultas">
        {FILTROS.map(([v, l]) => <Chip key={v} seleccionado={fil === v} aria-pressed={fil === v} onClick={() => (setFil(v), setPage(1))}>{l}</Chip>)}
      </div>
      {error && !d ? <Vacio error icono="circle-x" titulo={error} />
        : !d ? <Cargando n={2} />
          : !d.rows.length ? <Vacio icono="stethoscope" titulo="Sin consultas en este filtro" />
            : (
              <ul className="m-0 grid list-none gap-2 p-0">
                {d.rows.map((c) => {
                  const t = tipoConsulta(c.tipo);
                  return (
                    <li key={c.id}><Link className={cn(FILA, c.estado === 'borrador' && 'border-dashed')} to={enCrm.consulta(c.hcId, c.id)}>
                      <Insignia color={t.c} icono={t.ico} className="self-center">{t.l}</Insignia>
                      <div className="flex min-w-0 flex-col"><b>{c.paciente}</b><small className="text-xs text-muted-foreground">{fechaLarga(c.fecha)} · {hora(c.fecha)}{c.edad ? ` · ${c.edad}` : ''}</small></div>
                      <div className="min-w-0 text-sm max-md:col-span-full">{c.dx ? <>{c.dx}{c.cie10 && <> <Codigo>{c.cie10}</Codigo></>}</> : <span className="text-muted-foreground">{c.motivo ?? ''}</span>}</div>
                      <div className="flex gap-2 text-xs text-muted-foreground tabular-nums max-md:col-span-full">{c.pa && <span>PA {c.pa}</span>}{c.imc !== null && <span>IMC {nf(c.imc, 1)}</span>}</div>
                      {c.estado === 'borrador' ? <Insignia tono="aviso" icono="file-pen-line">Borrador</Insignia> : <Icono n="chevron-right" className="text-muted-foreground" />}
                    </Link></li>
                  );
                })}
              </ul>
            )}
      {d && !!d.total && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde} hasta={d.hasta} onIr={setPage} />}
    </div>
  );
}
