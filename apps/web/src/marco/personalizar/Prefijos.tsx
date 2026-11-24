import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icono, toast } from '@/kit';
import { api } from '@/lib/api';

/**
 * Pestaña «Prefijo» (propuesta aprobada): los prefijos de los documentos de la clínica en un solo lugar, con su ejemplo.
 * Recetas, órdenes y certificados se cambian aquí; los demás dicen dónde se cambian o que son fijos. Es de la clínica, no
 * de la persona: lo guarda quien tenga el permiso de esa sección y queda en la bitácora.
 */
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
  if (error) return <p className="pz-nota">{error}</p>;
  if (!filas) return <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>;
  const anio = new Date().getFullYear();
  return (
    <div className="pz-pref">
      <p className="pz-nota">Los prefijos son de la clínica: valen para todos. Los documentos nuevos salen con el prefijo nuevo; los anteriores conservan su número.</p>
      <div className="pz-pref__t" role="table" aria-label="Prefijos de documentos">
        <div role="row" className="is-cab"><span>Documento</span><span>Prefijo</span><span>Así se verá</span></div>
        {filas.map((f) => { const val = v[f.k] ?? f.prefijo, ej = f.editable && f.k !== 'hc' ? `${val.toUpperCase()}-${anio}-${f.k === 'cert' ? '000001' : '0001'}` : f.ejemplo; return (
          <div role="row" key={f.k} className={f.editable ? '' : 'is-fijo'}>
            <span><b>{f.nombre}</b>{f.nota && <small>{f.nota}{f.ruta && <> · <Link to={f.ruta} onClick={onIr}>Abrir</Link></>}</small>}</span>
            <span>{f.editable ? <input className="pz-color__t" value={val} maxLength={f.k === 'cert' ? 10 : 6} aria-label={`Prefijo de ${f.nombre}`} onChange={(e) => setV({ ...v, [f.k]: e.target.value.toUpperCase().replace(/[^A-Z]/g, '') })} />
              : <code>{f.prefijo}</code>}{f.editable && val !== f.defecto && <button type="button" className="pz-color__x" title={`Volver a ${f.defecto}`} onClick={() => setV({ ...v, [f.k]: f.defecto })}><Icono n="rotate-ccw" /></button>}</span>
            <span><code className="pz-pref__ej">{ej}</code></span>
          </div>); })}
      </div>
      <div className="pz-pref__acc"><button type="button" className="pz-btn is-prim" disabled={!cambios.length || ocupado} onClick={() => void guardar()}><Icono n="save" /> Guardar prefijos{cambios.length ? ` (${cambios.length})` : ''}</button></div>
    </div>
  );
}
