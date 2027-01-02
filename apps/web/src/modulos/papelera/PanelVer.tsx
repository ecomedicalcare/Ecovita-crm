import type { ReactNode } from 'react';
import { tipoPapelera, type FilaPapeleraGeneral } from '@ecovita/shared';
import { Boton, Cargando, EstadoCarga, Icono, Panel, TITULO_SECCION, fecha, fechaHora, nf } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { plazo, seConserva } from './plazo';
import type { EstadoPapelera } from './usePapelera';

const Dato = ({ rotulo, ancho, children }: { rotulo: string; ancho?: boolean; children: ReactNode }) => (
  <div className={`flex min-w-0 flex-col gap-1 rounded-md bg-muted p-2 text-sm wrap-anywhere ${ancho ? 'sm:col-span-2' : ''}`}>
    <dt className="text-xs text-muted-foreground">{rotulo}</dt><dd className="m-0 font-semibold">{children}</dd>
  </div>
);
const Seccion = ({ icono, titulo, children }: { icono: string; titulo: string; children: ReactNode }) => (
  <section className="flex flex-col gap-2"><h3 className={TITULO_SECCION}><Icono n={icono} /> {titulo}</h3>{children}</section>
);
const REJILLA = 'm-0 grid grid-cols-1 gap-2 sm:grid-cols-2';

/** Lo que llega de la API al abrir: los choques, el aviso de «lo borraste tú» y lo que vuelve con él. */
function Cuerpo({ fila: f, consulta: c }: { fila: FilaPapeleraGeneral; consulta: ReturnType<typeof useDetalle> }) {
  const d = c.datos, v = plazo(f), guarda = seConserva(f);
  return (
    <div className="flex flex-col gap-6">
      {!!d?.choques.length && <Aviso tono={d.sobrecupo ? 'aviso' : 'peligro'} titulo={d.sobrecupo ? 'Su hora está ocupada' : 'No se puede restaurar todavía'}>
        {d.choques.map((x) => <p key={x} className="m-0">{x}</p>)}
        {d.sobrecupo && <p className="m-0">Puedes restaurarla a la misma hora porque tienes permiso para agendar sobrecupos.</p>}</Aviso>}
      {f.propio && !d?.choques.length && <Aviso tono="info" icono="undo-2">Lo borraste tú hace menos de 24 horas.</Aviso>}
      <Seccion icono="info" titulo="Qué era">
        <dl className={REJILLA}>
          <Dato rotulo="Tipo">{tipoPapelera(f.tipo)?.nombre}</Dato>
          {f.codigo && <Dato rotulo="Código">{f.codigo}</Dato>}
          {f.paciente && f.paciente !== f.titulo && <Dato rotulo="Paciente">{f.paciente}</Dato>}
          {f.subtitulo && <Dato rotulo="Detalle" ancho>{f.subtitulo}</Dato>}
        </dl>
      </Seccion>
      <Seccion icono="trash-2" titulo="Cuándo y por qué">
        <dl className={REJILLA}>
          <Dato rotulo="Lo borró">{f.borrado_por ?? 'Sin registrar'}</Dato><Dato rotulo="Cuándo">{fechaHora(f.borrado_en)}</Dato>
          <Dato rotulo="Motivo" ancho>{f.motivo || 'No se anotó motivo'}</Dato>
        </dl>
      </Seccion>
      <Seccion icono="hourglass" titulo="Plazo">
        <div className="flex flex-wrap items-center gap-2 text-sm"><Insignia className="[&>span]:whitespace-normal" tono={v.tono} icono={v.icono}>{v.texto}</Insignia>
          <span>{guarda ? 'Se puede restaurar en cualquier momento.' : 'Mientras siga aquí, se puede restaurar.'}</span></div>
        {f.proteccion.motivo && <p className="m-0 text-sm text-muted-foreground">{f.proteccion.motivo}{guarda && f.proteccion.destruible_desde && ` Se podrá borrar para siempre desde el ${fecha(f.proteccion.destruible_desde)}.`}</p>}
      </Seccion>
      <EstadoCarga q={c} secundario titulo="No se pudo revisar qué vuelve con él" cargando={<Cargando n={2} />}>
        {!!d?.arrastra.length && <Seccion icono="layers" titulo="Vuelve con él">
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">{d.arrastra.map((a) => <li key={a.etiqueta}><Insignia>{a.etiqueta}: {nf(a.n)}</Insignia></li>)}</ul>
        </Seccion>}
      </EstadoCarga>
    </div>
  );
}

const useDetalle = (f: FilaPapeleraGeneral, activa: boolean) => { const k = api.claveDetalle(f); return useConsulta(k, () => api.detalle(k), { frescoMs: 0, activa }); };

function PanelAbierto({ fila: f, abierto, p }: { fila: FilaPapeleraGeneral; abierto: boolean; p: EstadoPapelera }) {
  const c = useDetalle(f, abierto), d = c.datos, frena = !!d?.choques.length;
  return (
    <Panel abierto={abierto} onCerrar={() => p.setVer(null)} sinAvisoCambios antetitulo="Papelera" iconoAntetitulo="trash-2" nombre={f.titulo}
      meta={<span className="flex flex-wrap items-center gap-2"><Insignia tono="peligro" icono="trash-2">En la papelera</Insignia>
        {f.proteccion.clase === 'expediente' && <Insignia tono="info" icono="lock">Expediente clínico</Insignia>}</span>}
      pie={f.puede_restaurar ? (frena && d?.sobrecupo
        ? <Boton variante="primary" icono="calendar-plus" className="h-auto min-h-9 min-w-0 shrink py-2 whitespace-normal pointer-coarse:min-h-12" disabled={p.ocupado} onClick={() => void p.restaurar([f], true)}>Restaurar como sobrecupo</Boton>
        : <Boton variante="primary" icono="rotate-ccw" disabled={p.ocupado || frena} onClick={() => void p.restaurar([f])}>Restaurar</Boton>)
        : <span className="text-sm text-muted-foreground">No tienes permiso para restaurarlo. Pídeselo a un administrador.</span>}>
      <Cuerpo fila={f} consulta={c} />
    </Panel>
  );
}

/** «Ver» de la Papelera: panel en solo lectura. Un documento clínico no se imprime ni se envía desde aquí. */
export function PanelVerPapelera({ p, ultima }: { p: EstadoPapelera; ultima: FilaPapeleraGeneral | null }) {
  return ultima && <PanelAbierto key={api.claveDetalle(ultima)} fila={ultima} abierto={!!p.ver} p={p} />;
}
