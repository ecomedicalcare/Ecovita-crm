import { SISTEMAS, TIPOS_CONSULTA, type ConsultaHistoria, type ExpedienteHc, type OpcionesHc } from '@ecovita/shared';
import { CajaBusqueda, Codigo, Icono } from '@/kit';
import { Campo, CampoArea, Seleccion } from '@/components/ecognia/Campos';
import { Chip } from '@/components/ecognia/Chips';
import { cn } from '@/lib/utils';
import { AYUDA, ENLACE, ETIQUETA, GRUPO, REJILLA, REJILLA_3, ROTULO, TITULO_GRUPO } from '../clases';
import { cie10, type CitaPaciente, type Cie10 } from '../api';
import { fechaLarga, hora, nombreDe } from '../util';
import { Busca } from './Busca';
import type { FormConsulta, Poner } from './estado';
import { Signos } from './Signos';
import { NARANJA, VERDE } from '../colores';

/** Pasos 1 (motivo y signos) y 2 (examen y diagnóstico) del modal de consulta. */
interface Base { f: FormConsulta; poner: Poner; err: { motivo: boolean; dx: boolean } }

export function Paso1({ f, poner, err, op, citas, bloqueado, prev }: Base & { op: OpcionesHc; citas: CitaPaciente[]; bloqueado: boolean; prev: ConsultaHistoria | null }) {
  const t = (k: 'motivo' | 'ea' | 'te' | 'rs') => ({ value: f[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => poner(k, e.target.value) });
  return (
    <div className="flex flex-col gap-6">
      <div className={REJILLA_3}>
        <Campo etiqueta="Fecha y hora" type="datetime-local" value={f.fecha} onChange={(e) => poner('fecha', e.target.value)} />
        <Seleccion etiqueta="Médico que firma" deshabilitada={bloqueado} valor={f.medico_id} onCambiar={(v) => poner('medico_id', v)} placeholder="Elegir médico…"
          opciones={op.medicos.map((m) => ({ valor: String(m.id), etiqueta: `${nombreDe(m)}${m.especialidad ? ` · ${m.especialidad}` : ''}` }))} />
        <Seleccion etiqueta="Cita de la agenda" valor={f.cita_id} onCambiar={(v) => poner('cita_id', v)}
          opciones={[{ valor: '', etiqueta: 'Sin cita vinculada' }, ...citas.map((c) => ({ valor: String(c.id), etiqueta: `${fechaLarga(c.fecha)} · ${hora(c.fecha)} · ${c.estudio || 'Cita'}` }))]} />
      </div>
      <div role="group" aria-labelledby="hcFTipo" className="flex flex-col gap-2">
        <span id="hcFTipo" className={ETIQUETA}>Tipo de consulta</span>
        <div className="flex flex-wrap gap-2">
          {Object.entries(TIPOS_CONSULTA).map(([k, [l, ic, c]]) => <Chip key={k} icono={ic} color={c} seleccionado={f.tipo === k} onClick={() => poner('tipo', k)}>{l}</Chip>)}
        </div>
      </div>
      <CampoArea etiqueta="Motivo de consulta" obligatorio rows={2} maxLength={5000} contador="cerca" placeholder="En palabras del paciente: ¿qué lo trae hoy?" autoFocus
        error={err.motivo ? 'Escribe el motivo de consulta para poder cerrarla.' : undefined} {...t('motivo')} />
      <div className={REJILLA}>
        <CampoArea etiqueta="Enfermedad actual o anamnesis" className="sm:col-span-2" rows={4} maxLength={10000} contador="cerca" placeholder="Inicio, evolución, características, síntomas asociados, tratamientos previos…" {...t('ea')} />
        <Campo etiqueta="Tiempo de evolución" maxLength={60} placeholder="3 días, 2 semanas…" list="hcTeList" {...t('te')} />
        <Campo etiqueta="Revisión por sistemas" maxLength={5000} placeholder="Niega fiebre, disnea, pérdida de peso…" {...t('rs')} />
      </div>
      <Signos f={f} poner={poner} prev={prev} />
    </div>
  );
}

const pintarDx = (x: Cie10) => (<>
  <Codigo>{x.codigo || '—'}</Codigo>
  <div className="flex min-w-0 flex-1 flex-col"><b className="truncate">{x.nombre}</b><small className={cn(AYUDA, 'flex items-center gap-1 [&>svg]:size-3')}>{x.veces ? <><Icono n="history" /> usado {x.veces} {x.veces === 1 ? 'vez' : 'veces'} en el centro</> : 'CIE-10'}</small></div>
</>);
const vacioDx = () => 'Sin coincidencias. Puedes escribir el diagnóstico a mano en «Descripción».';

export function Paso2({ f, poner, err, d }: Base & { d: ExpedienteHc }) {
  const n = Object.values(f.sis).filter((v) => v.trim()).length;
  const total = Object.keys(SISTEMAS).length;
  const todoNormal = () => poner('sis', (a) => Object.fromEntries(Object.entries(SISTEMAS).map(([k, [, , nl]]) => [k, a[k]?.trim() ? a[k]! : nl])));
  const agregarOtro = (x: { cie10: string | null; nombre: string }) => poner('otros', (a) => [...a, x]);
  return (
    <div className="flex flex-col gap-6">
      <CampoArea etiqueta="Examen físico" rows={3} maxLength={10000} contador="cerca" placeholder="Hallazgos generales de la exploración…" value={f.ex} onChange={(e) => poner('ex', e.target.value)} />
      <details className="group rounded-xl border border-border bg-suave" open={n > 0 || undefined}>
        <summary className="flex min-h-12 cursor-pointer list-none flex-wrap items-center gap-2 px-4 py-2 text-sm font-extrabold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden [&>svg]:size-4 [&>svg]:text-primary dark:[&>svg]:text-primary-claro">
          <Icono n="list-tree" /> Examen por sistemas <small className={AYUDA}>{n ? `· ${n} de ${total} con datos` : ''}</small>
          <button type="button" className={cn(ENLACE, 'ml-auto pointer-coarse:min-h-12')} onClick={(e) => { e.preventDefault(); (e.currentTarget.closest('details') as HTMLDetailsElement).open = true; todoNormal(); }}>Todo normal</button>
          <Icono n="chevron-down" className="transition-transform group-open:rotate-180" /></summary>
        <div className="grid grid-cols-1 gap-4 border-t border-border p-4 sm:grid-cols-2">
          {Object.entries(SISTEMAS).map(([k, [l, ic, nl]]) => (
            <div key={k} className="flex min-w-0 flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <label htmlFor={`hcSis-${k}`} className={cn(ETIQUETA, '[&>svg]:size-3.5 [&>svg]:text-muted-foreground')}><Icono n={ic} /> {l}</label>
                <button type="button" className={cn(ENLACE, 'ml-auto pointer-coarse:min-h-12')} title={nl} onClick={() => { if (!f.sis[k]?.trim()) poner('sis', (a) => ({ ...a, [k]: nl })); }}>Normal</button>
              </div>
              <CampoArea id={`hcSis-${k}`} rows={2} claseEntrada="min-h-16" maxLength={2000} contador="cerca" value={f.sis[k] ?? ''} onChange={(e) => poner('sis', (a) => ({ ...a, [k]: e.target.value }))} />
            </div>
          ))}
        </div>
      </details>
      <fieldset className={GRUPO}>
        <legend className={TITULO_GRUPO}><Icono n="target" /> Diagnóstico principal <span className="text-destructive-texto">*</span></legend>
        <div className="flex flex-wrap items-center gap-3">
          <CajaBusqueda clase="min-w-0 flex-1 basis-72">
            <Busca<Cie10> id="hcDxBuscar" etiqueta="Buscar diagnóstico" placeholder="Busca por nombre o código CIE-10 (ej.: hipertensión, I10)…" buscar={cie10} pintar={pintarDx} vacio={vacioDx}
              elegir={(x) => { poner('cie', x.codigo || ''); poner('dx', x.nombre); }} />
          </CajaBusqueda>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de diagnóstico">
            {([['presuntivo', 'Presuntivo', NARANJA], ['definitivo', 'Definitivo', VERDE]] as const).map(([k, l, c]) => (
              <Chip key={k} color={c} seleccionado={f.tipoDx === k} onClick={() => poner('tipoDx', k)}>{l}</Chip>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-hc-dx">
          <Campo etiqueta="Código CIE-10" maxLength={10} placeholder="I10" claseEntrada="font-mono" value={f.cie} onChange={(e) => poner('cie', e.target.value)} />
          <Campo etiqueta="Descripción" maxLength={200} placeholder="Hipertensión esencial (primaria)" value={f.dx} onChange={(e) => poner('dx', e.target.value)}
            error={err.dx ? 'El diagnóstico es obligatorio para cerrar la consulta.' : undefined} />
        </div>
        {d.problemas.length > 0 && (
          <div className="flex flex-wrap items-center gap-2"><span className={AYUDA}>Diagnósticos previos:</span>
            {d.problemas.slice(0, 4).map((x) => (
              <Chip key={`${x.cie10}${x.nombre}`} title={x.nombre} onClick={() => { poner('cie', x.cie10 ?? ''); poner('dx', x.nombre); }}>
                {x.cie10 ? `${x.cie10} · ` : ''}{x.nombre.length > 46 ? `${x.nombre.slice(0, 46)}…` : x.nombre}
              </Chip>
            ))}
          </div>
        )}
        <div className="flex flex-col gap-2"><span className={ROTULO}>Otros diagnósticos</span>
          <div className="flex flex-wrap gap-2">
            {f.otros.length ? f.otros.map((x, i) => (
              <Chip key={i} onQuitar={() => poner('otros', (a) => a.filter((_, j) => j !== i))}>{x.cie10 ? `${x.cie10} · ` : ''}{x.nombre}</Chip>
            )) : <span className={AYUDA}>Ninguno</span>}
          </div>
          <CajaBusqueda>
            <Busca<Cie10> etiqueta="Agregar diagnóstico secundario" placeholder="Agregar diagnóstico secundario… (Enter para escribirlo a mano)" buscar={cie10} pintar={pintarDx}
              elegir={(x) => agregarOtro({ cie10: x.codigo || '', nombre: x.nombre })} alEnter={(t) => agregarOtro({ cie10: '', nombre: t })} />
          </CajaBusqueda>
        </div>
      </fieldset>
    </div>
  );
}
