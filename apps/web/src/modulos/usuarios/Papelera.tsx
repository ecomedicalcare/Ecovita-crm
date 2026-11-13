import { useEffect, useState } from 'react';
import type { FilaPapelera, ListaPapelera } from '@ecovita/shared';
import { Boton, BotonIcono, Contador, FilaError, FilasCargando, FilaVacia, Icono, Paginacion, confirmar, fechaHora, toast } from '@/kit';
import { invalidar, useConsulta, useVista } from '@/lib/consulta';
import * as api from './api';
import { DetallePapelera } from './DetallePapelera';
import { rolInfo } from './formato';

/**
 * Papelera de usuarios (papelera-usuarios.php), ahora como pestaña de Gestión de usuarios: en papelera, expiran en 7
 * días, retención; búsqueda; seleccionar varios (restaurar / eliminar); por fila ver, restaurar y eliminar para siempre;
 * vaciar. Los días que faltan se marcan en ámbar (≤ 14) y en rojo (≤ 7).
 */
const tono = (d: number) => (d <= 7 ? 'danger' : d <= 14 ? 'warn' : 'info');

export function Papelera() {
  const [v, setV] = useVista('usuarios/papelera', { q: '', p: 1 });
  const [q, setQ] = useState(v.q);
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [ver, setVer] = useState<number | null>(null);
  const { datos: d, error, recargar } = useConsulta<ListaPapelera>(api.clavePapelera(v.q, v.p), () => api.listarPapelera(v.q, v.p), { mantener: true });
  useEffect(() => {
    if (q.trim() === v.q) return;
    const t = window.setTimeout(() => setV({ q: q.trim(), p: 1 }), 300);
    return () => window.clearTimeout(t);
  }, [q, v.q, setV]);
  useEffect(() => setSel(new Set()), [v.q, v.p]);
  const filas = d?.filas ?? [];

  const correr = async (accion: Parameters<typeof api.accionPapelera>[0]) => {
    try {
      const r = await api.accionPapelera(accion);
      if (r.success) toast('ok', r.mensaje);
      else toast('error', r.error);
    } catch {
      toast('error', 'No se pudo conectar con el servidor.');
    }
    setSel(new Set());
    invalidar('/api/usuarios');
  };
  const restaurar = async (ids: number[], nombre?: string) => {
    const r = await confirmar({ title: nombre ? `¿Restaurar a ${nombre}?` : `¿Restaurar ${ids.length} usuario(s)?`, text: 'Vuelve con su misma contraseña, su rol y sus permisos. Podrá iniciar sesión de inmediato.', icon: 'question', confirmButtonText: 'Restaurar' });
    if (r.isConfirmed) await correr({ accion: 'restaurar', ids });
  };
  const eliminar = async (ids: number[], nombre?: string) => {
    const r = await confirmar({ title: nombre ? `¿Eliminar a ${nombre} para siempre?` : `¿Eliminar ${ids.length} usuario(s) para siempre?`, text: 'No se puede deshacer.', icon: 'warning', confirmButtonText: 'Eliminar para siempre', confirmButtonColor: '#dc2626' });
    if (r.isConfirmed) await correr({ accion: 'eliminar', ids });
  };
  const vaciar = async () => {
    const r = await confirmar({ title: '¿Vaciar la papelera de usuarios?', text: `Se eliminarán para siempre ${d?.enPapelera ?? 0} usuario(s). No se puede deshacer.`, icon: 'warning', confirmButtonText: 'Vaciar', confirmButtonColor: '#dc2626' });
    if (r.isConfirmed) await correr({ accion: 'vaciar' });
  };
  const marcar = (id: number, si: boolean) => setSel((s) => { const n = new Set(s); if (si) n.add(id); else n.delete(id); return n; });
  const todos = filas.length > 0 && filas.every((f) => sel.has(f.id));

  return (
    <div className="eco-pf-pila">
      <div className="ck-grid ck-grid--3 eco-gu-pap-kpis">
        {([['trash-2', 'En papelera', d?.enPapelera ?? 0, '#64748b'], ['alarm-clock', 'Expiran en 7 días', d?.expiranPronto ?? 0, '#dc2626'], ['shield-check', 'Días de retención', 90, '#0891b2']] as const).map(([i, t, n, c]) => (
          <article key={t} className={`ck-card eco-gu-kpi${t === 'Expiran en 7 días' && n ? ' is-alerta' : ''}`} style={{ ['--k' as string]: c }}>
            <span className="eco-gu-kpi__ico"><Icono n={i} /></span>
            <div className="eco-gu-kpi__txt"><span className="eco-gu-kpi__lbl">{t}</span><b><Contador valor={n} /></b></div>
          </article>
        ))}
      </div>
      <div className="ck-card ck-filters">
        <div className="ck-search">
          <Icono n="search" />
          <input type="search" className="ck-input" placeholder="Nombre, usuario o correo…" aria-label="Buscar en la papelera" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="ck-filters__more">
          {sel.size > 0 && (
            <>
              <span className="ck-mini-note"><b>{sel.size}</b> seleccionado(s)</span>
              <Boton variante="soft" tamano="sm" icono="rotate-ccw" onClick={() => void restaurar([...sel])}>Restaurar</Boton>
              <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void eliminar([...sel])}>Eliminar</Boton>
            </>
          )}
          <Boton variante="danger-ghost" tamano="sm" icono="trash" disabled={!d?.enPapelera} onClick={() => void vaciar()}>Vaciar papelera</Boton>
        </div>
      </div>
      <div className="ck-card ck-tablecard">
        <div className="ck-tablewrap">
          <table className="ck-table eco-gu-table">
            <thead>
              <tr>
                <th className="c-chk"><input type="checkbox" className="ck-chk" aria-label="Seleccionar todo" checked={todos} onChange={(e) => setSel(e.target.checked ? new Set(filas.map((f) => f.id)) : new Set())} /></th>
                <th>Usuario</th><th>Rol</th><th>Eliminado</th><th>Expira</th><th className="c-act"><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {error && !d ? <FilaError columnas={6} mensaje={error} onReintentar={() => void recargar()} />
                : !d ? <FilasCargando columnas={6} filas={3} />
                  : !filas.length ? <FilaVacia columnas={6} icono="party-popper" titulo={v.q ? 'No se encontraron registros.' : 'La papelera está vacía.'} />
                    : filas.map((f: FilaPapelera, i) => {
                      const r = rolInfo(f.rol);
                      return (
                        <tr key={f.id} className="ck-row is-inactivo" style={{ ['--i' as string]: i }}>
                          <td className="c-chk"><input type="checkbox" className="ck-chk" aria-label={`Seleccionar a ${f.nombre}`} checked={sel.has(f.id)} onChange={(e) => marcar(f.id, e.target.checked)} /></td>
                          <td className="c-main" data-label="Usuario">
                            <div className="eco-gu-u__t"><b>{f.nombre || f.username}</b><small>@{f.username} · {f.email}</small></div>
                          </td>
                          <td data-label="Rol"><span className="eco-gu-rol" style={{ ['--rc' as string]: r[2] }}><Icono n={r[1]} /> {r[0]}</span></td>
                          <td data-label="Eliminado">
                            <span className="eco-gu-act">{fechaHora(f.eliminado)} · {f.eliminadoPor ?? 'Sistema'}</span>
                            {f.motivo && <small className="eco-gu-lim" title={f.motivo}><Icono n="message-square" /> {f.motivo.slice(0, 50)}</small>}
                          </td>
                          <td data-label="Expira"><span className={`ck-tag ck-tag--${tono(f.dias)}`}><Icono n={f.dias <= 7 ? 'alarm-clock' : 'calendar'} /> {f.dias} días</span></td>
                          <td className="c-act">
                            <div className="ck-acts">
                              <BotonIcono icono="eye" etiqueta="Ver datos completos" onClick={() => setVer(f.id)} />
                              <BotonIcono icono="rotate-ccw" etiqueta="Restaurar usuario" onClick={() => void restaurar([f.id], f.nombre || f.username)} />
                              <BotonIcono icono="trash-2" tono="danger" etiqueta="Eliminar definitivamente" onClick={() => void eliminar([f.id], f.nombre || f.username)} />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
            </tbody>
          </table>
        </div>
        {d && d.paginas > 1 && (
          <Paginacion pagina={d.pagina} paginas={d.paginas} total={d.total} desde={(d.pagina - 1) * 20 + 1} hasta={Math.min(d.total, d.pagina * 20)} onIr={(p) => setV({ ...v, p })} />
        )}
      </div>
      <DetallePapelera id={ver} onCerrar={() => setVer(null)} onRestaurar={(id, n) => { setVer(null); void restaurar([id], n); }} />
    </div>
  );
}
