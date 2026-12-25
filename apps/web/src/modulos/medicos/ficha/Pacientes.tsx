import { useEffect, useState } from 'react';
import type { Medico, OpcionesMedicos, PacienteMedico } from '@ecovita/shared';
import { BarraLista, Boton, BotonIcono, Buscador, Cargando, Celda, CeldaAcciones, CeldaPrincipal, Codigo, Fila, Lista, Paginacion, Tabla, Vacio, fecha, hace, nf } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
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
  const vacioGris = <span className="text-muted-foreground">Sin dato</span>;
  return (
    <div className="flex flex-col gap-6">
      <Cabeza ico="users-round" titulo={m.esMio ? 'Mis pacientes' : 'Pacientes atendidos'} sub="Los que ha visto en consulta o tuvieron cita. Toca uno para ver su evolución consulta a consulta." />
      <Lista etiqueta="Pacientes del médico">
        <BarraLista etiqueta="Buscar paciente"><Buscador valor={q} onCambiar={setQ} placeholder="Buscar paciente por nombre, cédula o código…" etiqueta="Buscar paciente" /></BarraLista>
        {error && !d ? <Vacio error icono="wifi-off" titulo="No se pudieron cargar los pacientes" detalle={error} extra={<Boton tamano="sm" variante="soft" icono="refresh-cw" onClick={() => void recargar()}>Reintentar</Boton>} />
          : !d ? <Cargando clase="p-4" />
            : !d.rows.length ? <Vacio icono="users-round" titulo={busca ? 'Sin resultados' : 'Todavía no hay pacientes'} detalle={busca ? undefined : 'Aparecerán cuando atienda consultas o tenga citas asignadas en la Agenda.'} />
              : (
                <Tabla etiqueta="Pacientes del médico" cols="minmax(14rem, 1.6fr) minmax(0, 1.3fr) minmax(7rem, .8fr) minmax(7rem, .8fr) minmax(5rem, .6fr) 6rem"
                  cabeceras={['Paciente', 'Último diagnóstico', 'Última atención', 'Próximo control', { texto: 'Consultas', num: true }]}
                  paginacion={<Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde} hasta={d.hasta} onIr={setPage} />}>
                  {d.rows.map((r) => (
                    <Fila key={r.id} color={r.alergia ? 'var(--color-destructive)' : undefined} onAbrir={() => setVer(r)}>
                      <CeldaPrincipal inicio={<Avatar foto={r.foto} nombre={r.nombre} sexo={r.sexo} tam="sm" />} nombre={r.nombre} onAbrir={() => setVer(r)}
                        junto={r.alergia && <Insignia tono="peligro" icono="shield-alert">Alergia severa</Insignia>}
                        detalle={[r.edad, r.documento, r.expediente].filter(Boolean).join(' · ')} />
                      <Celda etiqueta="Último diagnóstico">{r.dx ? <span><b className="font-semibold">{r.dx.nombre}</b>{r.dx.cie10 && <> <Codigo>{r.dx.cie10}</Codigo></>}</span> : vacioGris}</Celda>
                      <Celda etiqueta="Última atención"><b className="font-semibold">{fecha(r.ultima)}</b><small className="text-xs text-muted-foreground">{hace(r.ultima)}</small></Celda>
                      <Celda etiqueta="Próximo control">{r.proximoControl ? <Insignia tono={r.proximoControl < hoy ? 'peligro' : 'info'}>{fecha(r.proximoControl)}</Insignia> : vacioGris}</Celda>
                      <Celda etiqueta="Consultas" num><b>{nf(r.consultas)}</b>{r.citas > 0 && <small className="text-xs text-muted-foreground">{r.citas} cita{r.citas === 1 ? '' : 's'}</small>}</Celda>
                      <CeldaAcciones>
                        <BotonIcono icono="git-commit-vertical" etiqueta="Evolución" onClick={() => setVer(r)} />
                        <BotonIcono icono="folder-open" etiqueta="Abrir expediente" href={`/pacientes/${r.id}`} />
                      </CeldaAcciones>
                    </Fila>
                  ))}
                </Tabla>
              )}
      </Lista>
      <Evolucion medicoId={m.id} p={ver} onCerrar={() => setVer(null)} hc={op.perm.hc} />
    </div>
  );
}
