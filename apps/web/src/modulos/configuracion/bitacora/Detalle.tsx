import type { DetalleBitacora } from '@ecovita/shared';
import { CAT_INFO } from '@ecovita/shared';
import { Icono, Panel } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { AYUDA } from '../clases';

/** Detalle de un registro (obtener_detalle de api-logs.php): quién, cuándo, desde dónde y el antes / después campo a campo. */
const txt = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v));
function Cambios({ a, b }: { a: unknown; b: unknown }) {
  const o = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : v == null ? {} : { valor: v });
  const A = o(a), B = o(b), claves = [...new Set([...Object.keys(A), ...Object.keys(B)])];
  if (!claves.length) return <p className="text-muted-foreground">Este registro no guarda valores de antes y después.</p>;
  return (
    <div className="cfg-bt-cambios" role="table" aria-label="Antes y después">
      <div role="row" className="is-cab"><span>Campo</span><span>Antes</span><span>Después</span></div>
      {claves.map((k) => { const igual = txt(A[k]) === txt(B[k]); return (
        <div role="row" key={k} className={igual ? 'is-igual' : ''}><span><code>{k}</code></span><span className="is-antes">{txt(A[k])}</span><span className="is-despues">{txt(B[k])}</span></div>); })}
    </div>
  );
}

export function DetalleBitacora({ id, onCerrar }: { id: number | null; onCerrar: () => void }) {
  const { datos, error } = useConsulta(id ? `/api/configuracion/bitacora_detalle?id=${id}` : '', () => api.detalle(id!), { activa: !!id });
  const d: DetalleBitacora | null = datos && datos.id === id ? datos : null, c = d ? CAT_INFO[d.cat] : null;
  return (
    <Panel abierto={!!id} onCerrar={onCerrar} antetitulo={c ? c[0] : 'Bitácora'} iconoAntetitulo={c ? c[2] : 'history'} nombre={d ? d.descripcion || d.accion : error ? 'No se pudo abrir' : 'Cargando…'}
      meta={d && <span className="cfg-bt-meta"><span className="ck-code">#{d.id}</span><span className="ck-tag">{d.modulo || '—'}</span><span><Icono n="clock" /> {new Date(d.fecha).toLocaleString('es-DO')}</span></span>}>
      {!d ? (error ? <p className="text-muted-foreground">{String(error)}</p> : <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>) : (
        <div className="it-dr">
          <section><h4><Icono n="user-round" /> Quién y desde dónde</h4>
            <div className="ck-kvgrid">
              {([['Persona', d.usuario], ['Rol', d.rol || '—'], ['Acción', d.accion], ['Referencia', d.referencia ? `#${d.referencia}` : '—'], ['IP', d.ip || '—'], ['Equipo', d.agente || '—']] as const).map(([l, v]) => <div key={l} className="ck-kv"><span>{l}</span><b>{v}</b></div>)}
            </div></section>
          <section><h4><Icono n="git-compare" /> Antes y después</h4><Cambios a={d.antes} b={d.despues} /></section>
          <p className={AYUDA}><Icono n="lock" /> La bitácora no se puede editar ni borrar: queda como prueba de lo que pasó.</p>
        </div>)}
    </Panel>
  );
}
