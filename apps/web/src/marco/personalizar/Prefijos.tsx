import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Boton, BotonIcono, Icono, toast } from '@/kit';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Nota } from './piezas';
import { api } from '@/lib/api';

/**
 * Pestaña «Prefijo» (propuesta aprobada): los prefijos de los documentos de la clínica en un solo lugar, con su ejemplo.
 * Recetas, órdenes y certificados se cambian aquí; los demás dicen dónde se cambian o que son fijos. Es de la clínica, no
 * de la persona: lo guarda quien tenga el permiso de esa sección y queda en la bitácora.
 */
/** Documento a todo el ancho en el celular; en escritorio, documento (2 partes), prefijo y ejemplo. */
const FILA = 'grid grid-cols-2 items-center gap-3 px-3.5 py-2.5 md:grid-cols-4';
interface Fila { k: string; nombre: string; prefijo: string; defecto: string; ejemplo: string; editable: boolean; nota: string; ruta?: string }

export function Prefijos({ onIr }: { onIr: () => void }) {
  const [filas, setFilas] = useState<Fila[] | null>(null), [v, setV] = useState<Record<string, string>>({}), [ocupado, setOcupado] = useState(false), [error, setError] = useState('');
  const cargar = () => api<{ filas: Fila[] }>('/api/configuracion/prefijos', { cache: 'no-store' }).then((r) => { setFilas(r.filas); setV({}); }).catch((e: Error) => setError(e.message));
  useEffect(() => { void cargar(); }, []);
  const cambios = Object.keys(v).filter((k) => v[k] !== filas?.find((f) => f.k === k)?.prefijo);
  const guardar = async () => {
    setOcupado(true);
    try { const r = await api<{ mensaje: string }>('/api/configuracion/guardar_prefijos', { method: 'POST', body: JSON.stringify({ valores: Object.fromEntries(cambios.map((k) => [k, v[k]])) }) }); toast('ok', r.mensaje); await cargar(); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  if (error) return <Nota>{error}</Nota>;
  if (!filas) return <div className="flex flex-col gap-2" aria-busy="true"><Skeleton className="h-10" /><Skeleton className="h-10" /></div>;
  const anio = new Date().getFullYear();
  return (
    <div className="flex flex-col gap-3">
      <Nota>Los prefijos son de la clínica: valen para todos. Los documentos nuevos salen con el prefijo nuevo; los anteriores conservan su número.</Nota>
      <div className="grid divide-y divide-border overflow-hidden rounded-2xl border border-border" role="table" aria-label="Prefijos de documentos">
        <div role="row" className={`${FILA} bg-muted text-2xs font-extrabold tracking-wider text-muted-foreground uppercase max-md:hidden`}><span className="md:col-span-2">Documento</span><span>Prefijo</span><span>Así se verá</span></div>
        {filas.map((f) => { const val = v[f.k] ?? f.prefijo, ej = f.editable && f.k !== 'hc' ? `${val.toUpperCase()}-${anio}-${f.k === 'cert' ? '000001' : '0001'}` : f.ejemplo; return (
          <div role="row" key={f.k} className={`${FILA} ${f.editable ? '' : 'opacity-80'}`}>
            <span className="col-span-2 flex min-w-0 flex-col"><b className="text-sm">{f.nombre}</b>{f.nota && <small className="text-xs text-muted-foreground">{f.nota}{f.ruta && <> · <Link to={f.ruta} onClick={onIr} className="font-bold text-foreground decoration-primary">Abrir</Link></>}</small>}</span>
            <span className="flex min-w-0 items-center gap-1.5">{f.editable ? <Input value={val} className="h-9 max-w-36 font-mono text-xs font-semibold md:text-xs" maxLength={f.k === 'cert' ? 10 : 6} aria-label={`Prefijo de ${f.nombre}`} onChange={(e) => setV({ ...v, [f.k]: e.target.value.toUpperCase().replace(/[^A-Z]/g, '') })} />
              : <code className="text-xs">{f.prefijo}</code>}{f.editable && val !== f.defecto && <BotonIcono icono="rotate-ccw" etiqueta={`Volver a ${f.defecto}`} onClick={() => setV({ ...v, [f.k]: f.defecto })} />}</span>
            <span><code className="rounded-md bg-muted px-2 py-0.5 text-xs">{ej}</code></span>
          </div>); })}
      </div>
      <div className="flex justify-end"><Boton variante="primary" disabled={!cambios.length || ocupado} onClick={() => void guardar()}><Icono n="save" /> Guardar prefijos{cambios.length ? ` (${cambios.length})` : ''}</Boton></div>
    </div>
  );
}
