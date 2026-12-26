import type { DetalleBitacora } from '@ecovita/shared';
import { CAT_INFO } from '@ecovita/shared';
import { Cargando, Codigo, Icono, Panel } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { AYUDA, SUBTITULO } from '../clases';

const CAMBIO = 'grid grid-cols-1 sm:grid-cols-3 [&+&]:border-t [&+&]:border-border [&>span]:px-2.5 [&>span]:py-2 [&>span]:wrap-anywhere [&>span]:whitespace-pre-wrap';
const TITULO = cn(SUBTITULO, 'mb-2 flex items-center gap-1.5 [&_svg]:size-4');

/** Detalle de un registro (obtener_detalle de api-logs.php): quién, cuándo, desde dónde y el antes / después campo a campo. */
const txt = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v));
function Cambios({ a, b }: { a: unknown; b: unknown }) {
  const o = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : v == null ? {} : { valor: v });
  const A = o(a), B = o(b), claves = [...new Set([...Object.keys(A), ...Object.keys(B)])];
  if (!claves.length) return <p className="text-muted-foreground">Este registro no guarda valores de antes y después.</p>;
  return (
    <div className="grid overflow-hidden rounded-xl border border-border text-xs" role="table" aria-label="Antes y después">
      <div role="row" className={cn(CAMBIO, 'bg-muted text-2xs font-extrabold tracking-wider uppercase max-sm:hidden')}><span>Campo</span><span>Antes</span><span>Después</span></div>
      {claves.map((k) => { const igual = txt(A[k]) === txt(B[k]); return (
        <div role="row" key={k} className={cn(CAMBIO, igual && 'opacity-55')}><span><code className="font-mono">{k}</code></span><span className={igual ? '' : 'bg-destructive/8'}>{txt(A[k])}</span><span className={igual ? '' : 'bg-ok/9'}>{txt(B[k])}</span></div>); })}
    </div>
  );
}

export function DetalleBitacora({ id, onCerrar }: { id: number | null; onCerrar: () => void }) {
  const { datos, error } = useConsulta(id ? `/api/configuracion/bitacora_detalle?id=${id}` : '', () => api.detalle(id!), { activa: !!id });
  const d: DetalleBitacora | null = datos && datos.id === id ? datos : null, c = d ? CAT_INFO[d.cat] : null;
  return (
    <Panel abierto={!!id} onCerrar={onCerrar} antetitulo={c ? c[0] : 'Bitácora'} iconoAntetitulo={c ? c[2] : 'history'} nombre={d ? d.descripcion || d.accion : error ? 'No se pudo abrir' : 'Cargando…'}
      meta={d && <span className="inline-flex flex-wrap items-center gap-2 text-xs text-muted-foreground [&_svg]:size-3.5"><Codigo>#{d.id}</Codigo><Insignia>{d.modulo || '—'}</Insignia><span className="inline-flex items-center gap-1"><Icono n="clock" /> {new Date(d.fecha).toLocaleString('es-DO')}</span></span>}>
      {!d ? (error ? <p className="text-muted-foreground">{String(error)}</p> : <Cargando />) : (
        <div className="flex min-w-0 flex-col gap-6">
          <section><h4 className={TITULO}><Icono n="user-round" /> Quién y desde dónde</h4>
            <dl className="m-0 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {([['Persona', d.usuario], ['Rol', d.rol || '—'], ['Acción', d.accion], ['Referencia', d.referencia ? `#${d.referencia}` : '—'], ['IP', d.ip || '—'], ['Equipo', d.agente || '—']] as const).map(([l, v]) =>
                <div key={l} className="flex min-w-0 flex-col gap-0.5 rounded-xl bg-muted/60 px-3 py-2"><dt className="text-2xs font-bold tracking-wider text-muted-foreground uppercase">{l}</dt><dd className="m-0 text-sm font-bold wrap-anywhere">{v}</dd></div>)}
            </dl></section>
          <section><h4 className={TITULO}><Icono n="git-compare" /> Antes y después</h4><Cambios a={d.antes} b={d.despues} /></section>
          <p className={AYUDA}><Icono n="lock" /> La bitácora no se puede editar ni borrar: queda como prueba de lo que pasó.</p>
        </div>)}
    </Panel>
  );
}
