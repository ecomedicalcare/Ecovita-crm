import { useState, type CSSProperties } from 'react';
import { Boton, BotonEnlace, Icono, Tarjeta, iniciales, nf } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { AccionesPrio, EstadoPrio, type PermPrio } from './AccionesPrio';
import { rutas, type PrioSegRs } from './api';
import { APOYO, INICIALES_K } from './clases';

/**
 * Pacientes prioritarios: urgentes (requieren especialista) primero y en seguimiento (enfermo sin tratamiento o con
 * hábito tóxico activo), con sus motivos, la acción recomendada y el enlace a la evaluación. En la vista interna, cada
 * uno con sus acciones y su seguimiento (M11); los atendidos van al final.
 */
const NIVEL = { urgente: ['Urgente', 'peligro', 'siren', 'var(--ck-danger)'], seguimiento: ['Seguimiento', 'aviso', 'search-check', 'var(--ck-warn)'] } as const;
const MAX = 24;

export function PrioritariosRs({ lista: l0, verEval, ocultos = 0, perm }: { lista: PrioSegRs[]; verEval: boolean; ocultos?: number; perm?: PermPrio }) {
  const lista = [...l0].sort((a, b) => Number(!!a.seg?.atendido_en) - Number(!!b.seg?.atendido_en));
  const [nivel, setNivel] = useState<'' | 'urgente' | 'seguimiento'>('');
  const [todos, setTodos] = useState(false);
  const urg = lista.filter((p) => p.nivel === 'urgente').length;
  const vis = lista.filter((p) => !nivel || p.nivel === nivel);
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar prioritarios">
        <Chip seleccionado={!nivel} contador={lista.length} onClick={() => setNivel('')}>Todos</Chip>
        <Chip seleccionado={nivel === 'urgente'} contador={urg} icono="siren" onClick={() => setNivel('urgente')}>Urgentes</Chip>
        <Chip seleccionado={nivel === 'seguimiento'} contador={lista.length - urg} icono="search-check" onClick={() => setNivel('seguimiento')}>Seguimiento</Chip>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {(todos ? vis : vis.slice(0, MAX)).map((p) => { const [t, tono, ico, color] = NIVEL[p.nivel], atendido = !!p.seg?.atendido_en;
          return (
            <Tarjeta key={p.id} como="article" libre style={{ '--k': atendido ? 'var(--ck-ok)' : color } as CSSProperties}
              clase={cn('flex min-w-0 flex-col gap-2 border-l-4 border-l-k p-4', atendido && 'opacity-75')}>
              <div className="flex min-w-0 items-center gap-2">
                <span className={INICIALES_K} aria-hidden="true">{iniciales(p.nombre)}</span>
                <div className="grid min-w-0 flex-1"><b className="wrap-break-word">{p.nombre}</b>
                  <small className="text-xs text-muted-foreground">{[p.edad != null ? `${p.edad} años` : '', p.sexo === 'M' ? 'Masculino' : p.sexo === 'F' ? 'Femenino' : '', p.empresa ?? ''].filter(Boolean).join(' · ')}</small></div>
                <Insignia tono={tono} icono={ico}>{t}</Insignia>
              </div>
              <div className="flex flex-wrap gap-1">{p.motivos.map((m) => <span key={m} className="rounded-md bg-muted px-2 py-0.5 text-xs wrap-break-word">{m}</span>)}</div>
              <p className="m-0 flex gap-1 text-sm font-bold [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:flex-none"><Icono n="arrow-right" /> {p.accion}</p>
              <EstadoPrio seg={p.seg} />
              {perm && <AccionesPrio p={p} perm={perm} />}
              {verEval && <BotonEnlace variante="ghost" tamano="sm" icono="arrow-up-right" className="mt-auto self-start" href={rutas.evaluacion(p.id)}>Ver evaluación completa</BotonEnlace>}
            </Tarjeta>);
        })}
      </div>
      {ocultos > 0 && <p className={APOYO}><Icono n="shield-check" /> Y {nf(ocultos)} persona(s) más en seguimiento que no autorizaron que la empresa las identifique: cuentan en los totales, sin nombre.</p>}
      {vis.length > MAX && <Boton variante="ghost" icono={todos ? 'chevron-up' : 'chevron-down'} className="self-center" onClick={() => setTodos(!todos)}>
        {todos ? 'Ver menos' : `Ver los ${nf(vis.length)}`}</Boton>}
    </div>
  );
}
