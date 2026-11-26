import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Medico, OpcionesMedicos, PacienteMedico } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Paginacion, Vacio, fecha, hace, nf } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { clavePacientes, pacientes } from '../api';
import { Avatar, Cabeza, hoyIso } from '../piezas';
import { Evolucion } from './Evolucion';
import '@/kit/estilos/modulos/medicos.css';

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
      <div className="ck-card ck-lista md-ptable">
        {error && !d ? <Vacio error icono="wifi-off" titulo="No se pudieron cargar los pacientes" detalle={error} extra={<Boton tamano="sm" variante="soft" icono="refresh-cw" onClick={() => void recargar()}>Reintentar</Boton>} />
          : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
            : !d.rows.length ? <Vacio icono="users-round" titulo={busca ? 'Sin resultados' : 'Todavía no hay pacientes'} detalle={busca ? undefined : 'Aparecerán cuando atienda consultas o tenga citas asignadas en la Agenda.'} />
              : (
                <div className="ck-filas-cont"><div className="ck-filas is-sinchk md-pfilas" role="table" aria-label="Pacientes del médico">
                  <div className="ck-fila is-cab" role="row">
                    <span role="columnheader">Paciente</span><span role="columnheader">Último diagnóstico</span><span role="columnheader">Última atención</span>
                    <span role="columnheader">Próximo control</span><span role="columnheader">Consultas</span><span role="columnheader" className="ck-fila__acts">Acciones</span>
                  </div>
                  {d.rows.map((r, i) => (
                    <div key={r.id} role="row" className="ck-fila is-click" style={{ ['--i' as string]: i, ['--k' as string]: r.alergia ? '#ef4444' : 'var(--ck-acc)' }}
                      onClick={(e) => { if (!(e.target as HTMLElement).closest('a, button')) setVer(r); }}>
                      <div className="ck-fila__main ck-rec"><Avatar foto={r.foto} nombre={r.nombre} sexo={r.sexo} tam="sm" />
                        <div className="ck-rec__t"><span className="ck-rec__name">{r.nombre}{r.alergia && <span className="ck-tag ck-tag--danger" title="Alergia severa"><Icono n="shield-alert" /></span>}</span>
                          <span className="ck-rec__meta">{[r.edad, r.documento, r.expediente].filter(Boolean).join(' · ')}</span></div></div>
                      <div><span className="ck-fila__lbl">Último diagnóstico</span>{r.dx ? <><b className="md-dx">{r.dx.nombre}</b>{r.dx.cie10 && <> <span className="ck-code">{r.dx.cie10}</span></>}</> : <span className="ck-muted">—</span>}</div>
                      <div><span className="ck-fila__lbl">Última atención</span><div className="ck-when"><b>{fecha(r.ultima)}</b><small>{hace(r.ultima)}</small></div></div>
                      <div><span className="ck-fila__lbl">Próximo control</span>{r.proximoControl ? <span className={`ck-tag ck-tag--${r.proximoControl < hoy ? 'danger' : 'info'}`}>{fecha(r.proximoControl)}</span> : <span className="ck-muted">—</span>}</div>
                      <div><span className="ck-fila__lbl">Consultas</span><b>{nf(r.consultas)}</b>{r.citas > 0 && <small className="ck-muted"> · {r.citas} cita{r.citas === 1 ? '' : 's'}</small>}</div>
                      <div className="ck-fila__acts">
                        <BotonIcono icono="git-commit-vertical" etiqueta="Evolución" onClick={() => setVer(r)} />
                        <Link className="ck-iconbtn" to={`/pacientes/${r.id}`} aria-label="Abrir expediente" title="Abrir expediente"><Icono n="folder-open" /></Link>
                      </div>
                    </div>
                  ))}
                </div></div>
              )}
        {d && !!d.total && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde} hasta={d.hasta} onIr={setPage} />}
      </div>
      <Evolucion medicoId={m.id} p={ver} onCerrar={() => setVer(null)} hc={op.perm.hc} />
    </>
  );
}
