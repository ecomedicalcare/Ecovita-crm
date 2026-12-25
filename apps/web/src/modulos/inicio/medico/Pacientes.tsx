import type { FilaConsultorio, ListaMedicoDash } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { BotonEnlace } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { ESTADOS, momento } from '../../consultorio/textos';
import { rutaHc } from '../../historia/rutas';
import { oculto } from '../usePanel';
import { FilaMia, Filas, SinFilas, TarjetaMia } from '../piezas';

/** Las tres listas de pacientes del médico: por atender, en consulta y seguimientos. Mismos textos que el Consultorio. */
interface P { l: ListaMedicoDash; privado: boolean; todos: boolean }
const clave = (f: FilaConsultorio) => `${f.cita_id}-${f.consulta_id}`;
const detalle = (f: FilaConsultorio, todos: boolean, nota?: string) => [nota, f.motivo, todos ? f.medico : ''].filter(Boolean).join(' · ') || 'Sin motivo escrito';
const Estado = ({ f }: { f: FilaConsultorio }) => <Insignia tono={ESTADOS[f.estado][1]}>{ESTADOS[f.estado][0]}</Insignia>;
const cuandoDe = (f: FilaConsultorio, hoy: string) => { const [t, nota] = momento(f, hoy); const [a, b] = t.split(' · '); return { cuando: b ?? a!, sub: b ? a : undefined, nota }; };

export function PorAtender({ l, hoy, privado, todos }: P & { hoy: string }) {
  const historia = useAuth().puede('puede_ver_historia_clinica');
  return (
    <TarjetaMia icono="users" titulo="Por atender hoy" total={l.total} nota={l.total ? `Toca un paciente para ${historia ? 'ver su historia' : 'abrir el consultorio'}` : 'Pacientes de hoy sin consulta'} ver={{ a: '/consultorio?tab=atender', texto: 'Ver todos' }}>
      {l.filas.length ? <Filas>{l.filas.map((f) => {
        const { cuando, nota } = cuandoDe(f, hoy);
        return <FilaMia key={clave(f)} cuando={cuando} titulo={oculto(privado, f.nombre, 'nombre')} detalle={detalle(f, todos, f.minutos !== null ? nota : '')} a={historia && f.paciente_id ? rutaHc(f.hc_id, f.paciente_id) : '/consultorio?tab=atender'}
          estado={<>{f.alergias.length > 0 && <Insignia tono="peligro" icono="shield-alert">Alergia</Insignia>}<Estado f={f} /></>} />;
      })}</Filas> : <SinFilas icono="circle-check">No hay pacientes por atender.</SinFilas>}
    </TarjetaMia>
  );
}

export function EnConsulta({ l, hoy, privado, todos }: P & { hoy: string }) {
  return (
    <TarjetaMia icono="file-pen-line" titulo="En consulta" total={l.total} nota={l.total ? 'Toca una para continuarla' : 'Consultas abiertas sin finalizar'} ver={{ a: '/consultorio?tab=consulta', texto: 'Ver todas' }}>
      {l.filas.length ? <Filas>{l.filas.map((f) => {
        const { cuando, sub } = cuandoDe(f, hoy);
        return <FilaMia key={clave(f)} cuando={cuando} sub={sub} titulo={oculto(privado, f.nombre, 'nombre')} detalle={detalle(f, todos)} a={`/consultorio/${f.consulta_id}`}
          estado={f.falta.length ? <Insignia tono="aviso">Falta {f.falta.join(' y ')}</Insignia> : <Estado f={f} />} />;
      })}</Filas> : <SinFilas icono="circle-check">No hay consultas abiertas.</SinFilas>}
    </TarjetaMia>
  );
}

export function Seguimientos({ l, privado, todos }: P) {
  return (
    <TarjetaMia icono="calendar-clock" titulo="Seguimientos" total={l.total} nota={l.destacadas ? `${l.destacadas} ${l.destacadas === 1 ? 'vencido' : 'vencidos'} · toca uno para ver su consulta` : 'Controles de los próximos 14 días'} ver={{ a: '/consultorio?tab=seguimiento', texto: 'Ver todos' }}>
      {l.filas.length ? <Filas>{l.filas.map((f) => {
        const [cuando, nota] = momento(f, '');
        return <FilaMia key={clave(f)} cuando={cuando} titulo={oculto(privado, f.nombre, 'nombre')} detalle={detalle(f, todos, nota)} a={`/consultorio/${f.consulta_id}`} estado={<Estado f={f} />}
          accion={f.telefono && !privado ? <BotonEnlace tamano="sm" icono="phone" href={`tel:${f.telefono.replace(/[^\d+]/g, '')}`} aria-label={`Llamar a ${f.nombre}, ${f.telefono}`}>Llamar</BotonEnlace> : undefined} />;
      })}</Filas> : <SinFilas icono="calendar-check">No hay controles próximos ni vencidos.</SinFilas>}
    </TarjetaMia>
  );
}
