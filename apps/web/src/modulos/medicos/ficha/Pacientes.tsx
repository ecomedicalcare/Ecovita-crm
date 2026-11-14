import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Medico, OpcionesMedicos, PacienteMedico } from '@ecovita/shared';
import { BotonIcono, FilaError, FilaVacia, FilasCargando, Icono, Paginacion, fecha, hace, nf } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { clavePacientes, pacientes } from '../api';
import { Avatar, Cabeza, hoyIso } from '../piezas';
import { Evolucion } from './Evolucion';

/** Pacientes atendidos (en consulta o con cita) con su último diagnóstico, próximo control y la evolución en un panel. */
export function Pacientes({ m, op, activa, contar }: { m: Medico; op: OpcionesMedicos; activa: boolean; contar: (n: number) => void }) {
  const [q, setQ] = useState('');
  const [busca, setBusca] = useState('');
  const [page, setPage] = useState(1);
  const [ver, setVer] = useState<PacienteMedico | null>(null);
  useEffect(() => {
    const t = window.setTimeout(() => (setBusca(q.trim()), setPage(1)), 280);
    return () => window.clearTimeout(t);
  }, [q]);
  const { datos: d, error, recargar } = useConsulta(clavePacientes(m.id, busca, page), () => pacientes(m.id, busca, page), { activa, mantener: true });
  useEffect(() => { if (d && !busca) contar(d.total); }, [d, busca, contar]);
  const hoy = hoyIso();
  return (
    <>
      <Cabeza ico="users-round" titulo={m.esMio ? 'Mis pacientes' : 'Pacientes atendidos'} sub="Los que ha visto en consulta o tuvieron cita. Toca uno para ver su evolución consulta a consulta." />
      <label className="ck-search md-ptools"><Icono n="search" />
        <input type="search" className="ck-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar paciente por nombre, cédula o código…" aria-label="Buscar paciente" autoComplete="off" /></label>
      <div className="ck-card ck-tablecard md-ptable">
        <div className="ck-tablewrap">
          <table className="ck-table">
            <thead><tr><th>Paciente</th><th>Último diagnóstico</th><th>Última atención</th><th>Próximo control</th><th className="c-num">Consultas</th><th className="c-act">Acciones</th></tr></thead>
            <tbody>
              {error && !d ? <FilaError columnas={6} mensaje={error} onReintentar={() => void recargar()} />
                : !d ? <FilasCargando columnas={6} filas={4} />
                  : !d.rows.length ? <FilaVacia columnas={6} icono="users-round" titulo={busca ? 'Sin resultados' : 'Todavía no hay pacientes'} detalle={busca ? undefined : 'Aparecerán cuando atienda consultas o tenga citas asignadas en la Agenda.'} />
                    : d.rows.map((r) => (
                      <tr key={r.id} className="ck-row ck-row--click" onClick={() => setVer(r)}>
                        <td className="c-main"><div className="ck-rec"><Avatar foto={r.foto} nombre={r.nombre} sexo={r.sexo} tam="sm" />
                          <div className="ck-rec__t"><span className="ck-rec__name">{r.nombre}{r.alergia && <span className="ck-tag ck-tag--danger" title="Alergia severa"><Icono n="shield-alert" /></span>}</span>
                            <span className="ck-rec__meta">{[r.edad, r.documento, r.expediente].filter(Boolean).join(' · ')}</span></div></div></td>
                        <td data-label="Último diagnóstico">{r.dx ? <><b className="md-dx">{r.dx.nombre}</b>{r.dx.cie10 && <> <span className="ck-code">{r.dx.cie10}</span></>}</> : <span className="ck-muted">—</span>}</td>
                        <td data-label="Última atención"><div className="ck-when"><b>{fecha(r.ultima)}</b><small>{hace(r.ultima)}</small></div></td>
                        <td data-label="Próximo control">{r.proximoControl ? <span className={`ck-tag ck-tag--${r.proximoControl < hoy ? 'danger' : 'info'}`}>{fecha(r.proximoControl)}</span> : <span className="ck-muted">—</span>}</td>
                        <td className="c-num" data-label="Consultas"><b>{nf(r.consultas)}</b>{r.citas > 0 && <small className="ck-muted"> · {r.citas} cita{r.citas === 1 ? '' : 's'}</small>}</td>
                        <td className="c-act" onClick={(e) => e.stopPropagation()}><div className="ck-acts">
                          <BotonIcono icono="git-commit-vertical" etiqueta="Evolución" onClick={() => setVer(r)} />
                          <Link className="ck-iconbtn" to={`/pacientes/${r.id}`} aria-label="Abrir expediente" title="Abrir expediente"><Icono n="folder-open" /></Link>
                        </div></td>
                      </tr>
                    ))}
            </tbody>
          </table>
        </div>
        {d && !!d.total && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde} hasta={d.hasta} onIr={setPage} />}
      </div>
      <Evolucion medicoId={m.id} p={ver} onCerrar={() => setVer(null)} hc={op.perm.hc} />
    </>
  );
}
