import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Medico, OpcionesMedicos, PacienteMedico } from '@ecovita/shared';
import { BarraLista, Boton, BotonIcono, Buscador, Cargando, Celda, CeldaAcciones, CeldaPrincipal, Codigo, Fila, Lista, Paginacion, Tabla, Vacio, fecha, hace, nf } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { useConsulta } from '@/lib/consulta';
import { clavePacientes, pacientes } from '../api';
import { Avatar, Cabeza, hoyIso } from '../piezas';
import { rutaExp } from '../../historia/rutas';

/**
 * Pacientes atendidos (en consulta o con cita) con su último diagnóstico y próximo control. La evolución consulta a consulta
 * es la del expediente en Historia clínica (fcu-2: una sola línea de tiempo).
 */
export function Pacientes({ m, op, activa, contar }: { m: Medico; op: OpcionesMedicos; activa: boolean; contar: (n: number) => void }) {
  const [q, setQ] = useState('');
  const [busca, setBusca] = useState('');
  const [page, setPage] = useState(1);
  const navegar = useNavigate();
  // Con Historia clínica y expediente: sus consultas; si no, la ficha del paciente
  const abrir = (r: PacienteMedico) => navegar(op.perm.hc && r.hcId ? rutaExp(r.hcId, { tab: 'consultas' }) : `/pacientes/${r.id}`);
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
      <Cabeza ico="users-round" titulo={m.esMio ? 'Mis pacientes' : 'Pacientes atendidos'} sub="Los que ha visto en consulta o tuvieron cita. Toca uno para ver sus consultas en la Historia clínica." />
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
                    <Fila key={r.id} color={r.alergia ? 'var(--color-destructive)' : undefined} onAbrir={() => abrir(r)}>
                      <CeldaPrincipal inicio={<Avatar foto={r.foto} nombre={r.nombre} sexo={r.sexo} tam="sm" />} nombre={r.nombre} onAbrir={() => abrir(r)}
                        junto={r.alergia && <Insignia tono="peligro" icono="shield-alert">Alergia severa</Insignia>}
                        detalle={[r.edad, r.documento, r.expediente].filter(Boolean).join(' · ')} />
                      <Celda etiqueta="Último diagnóstico">{r.dx ? <span><b className="font-semibold">{r.dx.nombre}</b>{r.dx.cie10 && <> <Codigo>{r.dx.cie10}</Codigo></>}</span> : vacioGris}</Celda>
                      <Celda etiqueta="Última atención"><b className="font-semibold">{fecha(r.ultima)}</b><small className="text-xs text-muted-foreground">{hace(r.ultima)}</small></Celda>
                      <Celda etiqueta="Próximo control">{r.proximoControl ? <Insignia tono={r.proximoControl < hoy ? 'peligro' : 'info'}>{fecha(r.proximoControl)}</Insignia> : vacioGris}</Celda>
                      <Celda etiqueta="Consultas" num><b>{nf(r.consultas)}</b>{r.citas > 0 && <small className="text-xs text-muted-foreground">{r.citas} cita{r.citas === 1 ? '' : 's'}</small>}</Celda>
                      <CeldaAcciones>
                        {op.perm.hc && r.hcId && <BotonIcono icono="folder-heart" etiqueta="Consultas en la Historia clínica" href={rutaExp(r.hcId, { tab: 'consultas' })} />}
                        <BotonIcono icono="user-round" etiqueta="Ficha del paciente" href={`/pacientes/${r.id}`} />
                      </CeldaAcciones>
                    </Fila>
                  ))}
                </Tabla>
              )}
      </Lista>
    </div>
  );
}
