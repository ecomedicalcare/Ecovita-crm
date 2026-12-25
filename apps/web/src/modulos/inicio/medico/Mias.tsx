import type { CifrasMedicoDash, ClasePorFirmar, DiaMedicoDash, PorFirmar } from '@ecovita/shared';
import { ListaBarras, corta, nf } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { useAuth } from '@/auth/AuthContext';
import { hora } from '../../historia/util';
import { HOY_CIFRAS } from '../clases';
import { oculto } from '../usePanel';
import { FilaMia, Filas, SinFilas, TarjetaMia } from '../piezas';

/** Las otras tres tarjetas del médico: documentos por firmar, su agenda de los próximos días y sus cifras. */
const CLASE: Record<ClasePorFirmar, [string, (id: number, crea: boolean) => string]> = {
  evaluacion: ['Evaluación médica', (id, crea) => `/evaluacion_medica/${id}${crea ? '/editar' : ''}`],
  nota: ['Nota de evolución', (id) => `/notas-evolucion/${id}`],
  informe: ['Informe de PACS', (id) => `/pacs/${id}/informe`],
};

export function PorFirmarHoy({ x, privado }: { x: { total: number; filas: PorFirmar[] }; privado: boolean }) {
  const crea = useAuth().puede('puede_crear_evaluaciones');
  return (
    <TarjetaMia icono="signature" titulo="Por firmar" total={x.total} nota={x.total > x.filas.length ? `Los ${x.filas.length} más recientes de ${nf(x.total)}` : 'Evaluaciones, notas e informes en borrador'}>
      {x.filas.length ? <Filas>{x.filas.map((f) => (
        <FilaMia key={`${f.clase}${f.id}`} cuando={f.fecha ? corta(f.fecha) : '—'} titulo={oculto(privado, f.paciente || 'Sin paciente', 'nombre')} detalle={[CLASE[f.clase][0], f.codigo].filter(Boolean).join(' · ')}
          a={CLASE[f.clase][1](f.id, crea)} estado={<Insignia tono="aviso">Borrador</Insignia>} />
      ))}</Filas> : <SinFilas icono="badge-check">No hay documentos por firmar.</SinFilas>}
    </TarjetaMia>
  );
}

const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const hm = (h: string) => hora(`2000-01-01 ${h}`);
export function MiAgenda({ dias, todos }: { dias: DiaMedicoDash[]; todos: boolean }) {
  const { puede } = useAuth(), abre = puede('puede_ver_citas'), total = dias.reduce((s, d) => s + d.citas, 0);
  return (
    <TarjetaMia icono="calendar-days" titulo={todos ? 'Agenda' : 'Mi agenda'} nota="Citas de los próximos 7 días" total={total} ver={abre ? { a: '/agenda', texto: 'Abrir la agenda' } : undefined}>
      <Filas>{dias.map((d) => (
        <FilaMia key={d.dia} cuando={DIAS[new Date(`${d.dia}T12:00:00`).getDay()]!} sub={corta(d.dia)} titulo={d.citas ? `${nf(d.citas)} ${d.citas === 1 ? 'cita' : 'citas'}` : 'Sin citas'}
          detalle={[d.desde && (d.desde === d.hasta ? hm(d.desde) : `${hm(d.desde)} a ${hm(d.hasta!)}`), d.nota].filter(Boolean).join(' · ')} a={abre ? `/agenda?dia=${d.dia}` : undefined}
          estado={d.sin_confirmar ? <Insignia>{nf(d.sin_confirmar)} sin confirmar</Insignia> : undefined} />
      ))}</Filas>
    </TarjetaMia>
  );
}

const frente = (v: number, antes: number, cual: string) => (v === antes ? `igual que ${cual}` : `${nf(Math.abs(v - antes))} ${v > antes ? 'más' : 'menos'} que ${cual}`);
export function MisCifras({ x, todos }: { x: CifrasMedicoDash; todos: boolean }) {
  return (
    <TarjetaMia icono="chart-column" titulo={todos ? 'Cifras' : 'Mis cifras'} nota="Consultas finalizadas, comparadas a la misma altura">
      <div className={HOY_CIFRAS}>
        <div><b>{nf(x.semana)}</b><span>esta semana<em>{frente(x.semana, x.semana_prev, 'la anterior')}</em></span></div>
        <div><b>{nf(x.mes)}</b><span>este mes<em>{frente(x.mes, x.mes_prev, 'el anterior')}</em></span></div>
      </div>
      <div className="grid gap-2">
        <h3 className="m-0 text-sm font-bold text-foreground">Diagnósticos frecuentes <small className="text-xs font-normal text-muted-foreground">últimos 90 días</small></h3>
        <ListaBarras completa etiqueta="Diagnósticos frecuentes de los últimos 90 días" vacio="Todavía no hay consultas finalizadas con diagnóstico."
          filas={x.dx.map((k) => ({ clave: `${k.codigo}${k.nombre}`, etiqueta: k.nombre, titulo: k.nombre, n: k.n, extra: k.codigo ? <small className="flex-none text-xs text-muted-foreground">{k.codigo}</small> : undefined }))} />
      </div>
    </TarjetaMia>
  );
}
