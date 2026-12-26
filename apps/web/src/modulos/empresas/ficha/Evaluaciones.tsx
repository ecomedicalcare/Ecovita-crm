import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { FichaEmp } from '@ecovita/shared';
import { BotonEnlace, BotonIcono, Celda, CeldaAcciones, CeldaPrincipal, Codigo, Fila, Lista, Seleccion, Tabla, Vacio, fecha } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { BARRA, TONO } from '../clases';

const TODOS = '_todos';

/** Estados de la evaluación con su etiqueta y el tono de su insignia. */
const ESTADOS: Record<string, [string, string]> = { finalizado: ['Finalizada', 'ok'], borrador: ['Borrador', 'warn'], anulado: ['Anulada', 'danger'], solicitada: ['Solicitada', 'info'] };

/** Pestaña Evaluaciones: las últimas 30 evaluaciones de la empresa, con filtro por estado. */
export function Evaluaciones({ d, id }: { d: FichaEmp; id: number }) {
  const nav = useNavigate();
  const [estado, setEstado] = useState('');
  const filas = d.evals.filter((v) => !estado || v.estado === estado);
  if (!d.evals.length) return <Vacio icono="stethoscope" titulo="Sin evaluaciones todavía" detalle="Las evaluaciones médicas de sus empleados aparecen aquí." />;
  return (
    <Lista etiqueta="Evaluaciones de la empresa">
      <div className={BARRA}>
        <Seleccion className="sm:w-56" aria-label="Estado" valor={estado || TODOS} onCambiar={(v) => setEstado(v === TODOS ? '' : v)}
          opciones={[{ valor: TODOS, etiqueta: 'Todos los estados' }, ...Object.entries(ESTADOS).map(([k, [t]]) => ({ valor: k, etiqueta: t }))]} />
        <span className="flex-1 text-sm text-muted-foreground">{filas.length} de las últimas {d.evals.length}</span>
        {d.stats.evaluaciones > d.evals.length && <BotonEnlace variante="ghost" icono="list" href={`/evaluacion_medica?empresa=${id}`}>Ver las {d.stats.evaluaciones}</BotonEnlace>}
      </div>
      {!filas.length ? <Vacio icono="search-x" titulo="Ninguna con ese estado" detalle="Elige otro estado." /> : (
        <Tabla etiqueta="Evaluaciones de la empresa" cols="minmax(14rem, 2fr) minmax(7rem, .8fr) minmax(7rem, .8fr) 3.5rem" cabeceras={['Empleado', 'Estado', 'Fecha']}>
          {filas.map((v) => { const [t, tono] = ESTADOS[v.estado] ?? [v.estado, ''];
            return (
              <Fila key={v.id} onAbrir={() => nav(`/evaluacion_medica/${v.id}`)}>
                <CeldaPrincipal nombre={v.paciente} href={`/evaluacion_medica/${v.id}`} detalle={<Codigo>{v.codigo}</Codigo>} />
                <Celda etiqueta="Estado"><Insignia tono={TONO[tono] ?? 'neutro'}>{t}</Insignia></Celda>
                <Celda etiqueta="Fecha"><span className="tabular-nums">{v.fecha ? fecha(v.fecha) : '—'}</span></Celda>
                <CeldaAcciones><BotonIcono icono="eye" etiqueta={`Abrir la evaluación ${v.codigo}`} href={`/evaluacion_medica/${v.id}`} /></CeldaAcciones>
              </Fila>
            ); })}
        </Tabla>
      )}
    </Lista>
  );
}
