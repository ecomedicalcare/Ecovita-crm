import type { ReactNode } from 'react';
import type { DocFila, OpcionesDocs, PacienteDocsFila, PaginaDocs } from '@ecovita/shared';
import { BotonIcono, Celda, CeldaAcciones, CeldaPrincipal, Fila, Icono, Marca, Tabla, Tarjeta, fecha as fmtFecha } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { tipoDe } from './api';
import { menuDoc } from './acciones';
import { abrirEnvio, resumenEnvio } from './envio/util';
import { CONTROLADO, INICIALES, SEXO, SIMBOLO_MINI, SUB, conK } from './clases';

/**
 * Lista de documentos o de pacientes. Documentos: la tabla del kit (casilla, tipo con su color, número, paciente,
 * contenido, vigencia con anillo y acciones). Pacientes: una tarjeta por paciente con sus conteos por tipo y el último
 * documento; abre su expediente.
 */
const ESTADO: Record<string, string> = { vigente: 'Vigente', pronto: 'Vence pronto', vencida: 'Vencida', anulada: 'Anulada' };
const Anillo = ({ pct, est }: { pct: number; est: string }) => (
  <span className="dm-anillo block size-5 flex-none" data-estado={est} style={{ ['--p' as string]: `${est === 'vencida' || est === 'anulada' ? 100 : pct}%` }} title={ESTADO[est]} />
);
export const ini = (n: string | null | undefined) => (n ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]!.toUpperCase()).join('');
const COLS = 'minmax(11rem, 1.1fr) minmax(12rem, 1.3fr) minmax(0, 1.6fr) 6rem 6rem';

interface PropsDocs { d: PaginaDocs<DocFila>; op: OpcionesDocs; sel: number[]; setSel: (s: number[]) => void; editar: (id: number) => void; verPac: (pid: number) => void; filtrado: boolean; limpiar: () => void; paginacion: ReactNode }

export function TablaDocs({ d, op, sel, setSel, editar, verPac, filtrado, limpiar, paginacion }: PropsDocs) {
  if (!d.items.length) return filtrado ? <Vacio caso="sinResultados" titulo="Ningún documento coincide" detalle="Cambia la búsqueda o quita algún filtro." onLimpiar={limpiar} />
    : <Vacio icono="file-search" titulo="Sin documentos" detalle="Emite el primero con el botón de arriba." />;
  const ids = d.items.map((x) => x.id), todos = ids.every((x) => sel.includes(x));
  return (
    <Tabla etiqueta="Documentos" cols={COLS} paginacion={paginacion} cabeceras={['Documento', 'Paciente', 'Contenido', 'Vigencia']}
      seleccion={{ todos, parcial: !todos && ids.some((x) => sel.includes(x)), alternar: () => setSel(todos ? sel.filter((x) => !ids.includes(x)) : [...new Set([...sel, ...ids])]) }}>
      {d.items.map((x) => {
        const t = tipoDe(op.tipos, x.tipo), on = sel.includes(x.id), anulada = x.estado === 'anulada';
        return (
          <Fila key={x.id} marcada={on} color={t.color}>
            <Marca marcada={on} alternar={() => setSel(on ? sel.filter((y) => y !== x.id) : [...sel, x.id])} etiqueta={`Seleccionar ${x.numero}`} />
            <div className="flex min-w-0 items-center gap-2" role="cell" style={conK(t.color)}>
              <span className={SIMBOLO_MINI} aria-hidden="true">{t.simbolo}</span>
              <span className="flex min-w-0 flex-col"><b className={cn('font-mono text-sm', anulada && 'text-muted-foreground line-through')}>{x.numero}</b>
                <small className={cn(SUB, 'truncate')}>{t.label} · {fmtFecha(x.fecha)}{x.impresa ? ` · impreso ${x.impresa}×` : ''}</small></span>
            </div>
            <CeldaPrincipal inicio={<span className={INICIALES} aria-hidden="true">{ini(x.paciente.nombre)}</span>} nombre={x.paciente.nombre} onAbrir={() => verPac(x.paciente.id)}
              detalle={[x.paciente.cedula, x.paciente.edad != null ? `${x.paciente.edad} años` : '', x.medico].filter(Boolean).join(' · ')} />
            <Celda etiqueta="Contenido" clase="max-md:empty:hidden">
              <span className="line-clamp-2 text-sm">{x.controlado && <Icono n="shield-alert" className={CONTROLADO} />}{x.diagnostico && <b className="mr-1 font-semibold">{x.diagnostico}</b>}{x.resumen || '—'}</span>
            </Celda>
            <Celda etiqueta="Vigencia">
              <span className="flex items-center gap-2 text-xs text-muted-foreground"><Anillo pct={x.vig.pct} est={x.vig.estado} />
                {anulada ? 'Anulada' : x.vig.restantes < 0 ? 'Vencida' : `${x.vig.restantes} d`}</span>
            </Celda>
            <CeldaAcciones>
              {op.perm.imprimir && !anulada && <BotonIcono icono="send" className={cn(x.envio && 'text-ok-texto')}
                etiqueta={x.envio ? resumenEnvio(x.envio) : `Enviar ${x.numero} al paciente`} onClick={() => abrirEnvio(x.id)} />}
              <BotonIcono icono="ellipsis" etiqueta={`Acciones de ${x.numero}`} onClick={(e) => menuDoc(e.currentTarget, x, op, editar, () => verPac(x.paciente.id))} />
            </CeldaAcciones>
          </Fila>
        );
      })}
    </Tabla>
  );
}

export function TablaPacientes({ d, op, verPac, paginacion }: { d: PaginaDocs<PacienteDocsFila>; op: OpcionesDocs; verPac: (pid: number) => void; paginacion: ReactNode }) {
  if (!d.items.length) return <Vacio icono="users" titulo="Sin pacientes" detalle="Nadie tiene documentos con estos filtros." />;
  return (
    <>
      <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
        {d.items.map((p) => (
          <Tarjeta key={p.id} como="button" type="button" libre onClick={() => verPac(p.id)}
            clase="grid cursor-pointer grid-cols-contenido-accion gap-2 p-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 animable:transition-shadow hover:shadow-card-hover">
            <span className="flex min-w-0 items-center gap-2">
              <span className={cn(INICIALES, 'size-10 text-sm', SEXO[p.sexo ?? ''] && 'bg-k text-white')} style={conK(SEXO[p.sexo ?? ''] ?? '')} aria-hidden="true">{ini(p.nombre)}</span>
              <span className="flex min-w-0 flex-col"><b className="truncate">{p.nombre}</b><small className={SUB}>{[p.cedula, p.edad != null ? `${p.edad} años` : ''].filter(Boolean).join(' · ')}</small></span>
            </span>
            <span className="flex flex-col items-end"><b className="text-lg tabular-nums">{p.total}</b><small className={SUB}>{p.vigentes} vigente{p.vigentes === 1 ? '' : 's'}</small></span>
            <span className="col-span-full flex flex-wrap gap-1">{Object.entries(p.conteos).map(([k, n]) => { const t = tipoDe(op.tipos, k); return <Insignia key={k} color={t.color}>{t.label} {n}</Insignia>; })}</span>
            <span className={cn(SUB, 'col-span-full flex items-center gap-1 [&>svg]:size-3.5')}><Icono n="clock" /> {fmtFecha(p.ultima)} · {p.ultimo.numero}{p.ultimo.medico ? ` · ${p.ultimo.medico}` : ''}</span>
          </Tarjeta>
        ))}
      </div>
      {paginacion}
    </>
  );
}
