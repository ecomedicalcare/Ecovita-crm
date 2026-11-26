import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import type { Medico } from '@ecovita/shared';
import { Icono, Paginacion, Vacio, nf } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveConsultas, consultas, enCrm } from '../api';
import { Cabeza, fechaLarga, hora, tipoConsulta } from '../piezas';
import '@/kit/estilos/modulos/medicos.css';

/** Consultas del médico en la Historia clínica, filtradas por período o borradores (accion=consultas). */
const FILTROS: [string, string][] = [['', 'Todas'], ['hoy', 'Hoy'], ['semana', '7 días'], ['mes', '30 días'], ['borrador', 'Borradores']];

export function Consultas({ m, activa, contar }: { m: Medico; activa: boolean; contar: (n: number) => void }) {
  const [fil, setFil] = useState('');
  const [page, setPage] = useState(1);
  const periodo = fil === 'borrador' ? '' : fil;
  const estado = fil === 'borrador' ? 'borrador' : '';
  const { datos: d, error } = useConsulta(claveConsultas(m.id, periodo, estado, page), () => consultas(m.id, periodo, estado, page), { activa, mantener: true });
  useEffect(() => { if (d && !fil) contar(d.total); }, [d, fil, contar]);
  return (
    <>
      <Cabeza ico="stethoscope" titulo="Consultas" sub="Cada consulta registrada en la Historia clínica con este médico." />
      <div className="ck-chips md-cfil" role="group" aria-label="Filtrar consultas">
        {FILTROS.map(([v, l]) => <button key={v} type="button" className={`ck-chip${fil === v ? ' is-active' : ''}`} aria-pressed={fil === v} onClick={() => (setFil(v), setPage(1))}>{l}</button>)}
      </div>
      {error && !d ? <Vacio error icono="circle-x" titulo={error} />
        : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>
          : !d.rows.length ? <Vacio icono="stethoscope" titulo="Sin consultas en este filtro" />
            : (
              <div className="md-clist">
                {d.rows.map((c, i) => {
                  const t = tipoConsulta(c.tipo);
                  return (
                    <Link key={c.id} className={`md-ci${c.estado === 'borrador' ? ' is-draft' : ''}`} style={{ ['--k' as string]: t.c, ['--i' as string]: i }} to={enCrm.consulta(c.hcId, c.id)}>
                      <span className="md-ci__ico"><Icono n={t.ico} /></span>
                      <div className="md-ci__t"><b>{c.paciente}</b><small>{fechaLarga(c.fecha)} · {hora(c.fecha)} · {t.l}{c.edad ? ` · ${c.edad}` : ''}</small></div>
                      <div className="md-ci__dx">{c.dx ? <>{c.dx}{c.cie10 && <> <span className="ck-code">{c.cie10}</span></>}</> : <span className="ck-muted">{c.motivo ?? ''}</span>}</div>
                      <div className="md-ci__sv">{c.pa && <span>PA {c.pa}</span>}{c.imc !== null && <span>IMC {nf(c.imc, 1)}</span>}</div>
                      {c.estado === 'borrador' ? <span className="ck-tag ck-tag--warn"><Icono n="file-pen-line" /> Borrador</span> : <span className="md-ci__go"><Icono n="chevron-right" /></span>}
                    </Link>
                  );
                })}
              </div>
            )}
      {d && !!d.total && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde} hasta={d.hasta} onIr={setPage} />}
    </>
  );
}
