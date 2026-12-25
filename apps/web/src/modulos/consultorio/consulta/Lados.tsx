import { useState, type ReactNode } from 'react';
import { Alternar, Icono, LineaTiempo, Tarjeta } from '@/kit';
import { Aviso, SeccionPanel } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import { ESTUDIOS, PACIENTE, PREVIAS } from '../muestra';

/** Los dos lados de la consulta: la ficha del paciente (izquierda) y su historial (derecha). */
const Lineas = ({ children }: { children: ReactNode }) => <ul className="m-0 grid list-none gap-2 p-0 text-sm">{children}</ul>;

function DatosFicha() {
  const p = PACIENTE;
  return (
    <div className="grid gap-6">
      <Aviso tono="peligro" icono="shield-alert" titulo="Alergias">
        <Lineas>{p.alergias.map((a) => <li key={a.agente}><b>{a.agente}</b><br /><span className="text-xs">{a.detalle}</span></li>)}</Lineas>
      </Aviso>
      <SeccionPanel titulo="Condiciones crónicas" icono="heart-pulse" extra={<Insignia>Sangre {p.sangre}</Insignia>}>
        <Lineas>{p.cronicas.map((x) => <li key={x}>{x}</li>)}</Lineas>
      </SeccionPanel>
      <SeccionPanel titulo="Medicación activa" icono="pill">
        <Lineas>{p.medicacion.map((m) => <li key={m.nombre}><b className="font-semibold">{m.nombre}</b><br /><span className="text-xs text-muted-foreground">{m.dosis} {m.uso}</span></li>)}</Lineas>
      </SeccionPanel>
      <SeccionPanel titulo="Antecedentes" icono="history"><Lineas>{p.antecedentes.map((x) => <li key={x}>{x}</li>)}</Lineas></SeccionPanel>
      <SeccionPanel titulo="Nota" icono="sticky-note"><p className="m-0 text-sm">{p.nota}</p></SeccionPanel>
    </div>
  );
}

/** En pantallas anchas es una columna; en tablet y celular se pliega arriba, con las alergias siempre a la vista. */
export function Ficha() {
  return (
    <>
      <Tarjeta como="aside" clase="max-xl:hidden" aria-label="Ficha del paciente"><DatosFicha /></Tarjeta>
      <Tarjeta libre como="aside" clase="xl:hidden" aria-label="Ficha del paciente">
        <details className="group">
          <summary className="flex min-h-12 cursor-pointer list-none flex-wrap items-center gap-2 p-4 text-sm font-semibold">
            <Icono n="contact-round" className="size-4" /> Ficha del paciente
            <Insignia tono="peligro" icono="shield-alert">{PACIENTE.alergias.map((a) => a.agente).join(' y ')}</Insignia>
            <Icono n="chevron-down" className="ml-auto size-4 transition-transform group-open:rotate-180" />
          </summary>
          <div className="p-4 pt-0"><DatosFicha /></div>
        </details>
      </Tarjeta>
    </>
  );
}

export function Historial() {
  const [ver, setVer] = useState('consultas');
  return (
    <Tarjeta como="aside" aria-label="Historial del paciente">
      <SeccionPanel titulo="Historial" icono="folder-heart">
        <Alternar className="justify-self-start" etiqueta="Qué ver del historial" valor={ver} onCambiar={setVer} opciones={[{ valor: 'consultas', etiqueta: 'Consultas' }, { valor: 'estudios', etiqueta: 'Estudios' }]} />
        <LineaTiempo eventos={ver === 'consultas' ? PREVIAS.map((x) => ({ ...x, icono: 'stethoscope' })) : ESTUDIOS.map((x) => ({ ...x, icono: 'scan' }))} />
      </SeccionPanel>
    </Tarjeta>
  );
}
