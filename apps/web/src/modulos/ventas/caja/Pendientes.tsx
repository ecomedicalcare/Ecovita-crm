import type { EstadoCaja, SesionCaja } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, confirmar, toast } from '@/kit';
import * as api from '../api';

/**
 * ag-2 · Lo que espera al supervisor (decisiones de Carlos, 27-nov):
 * - turnos **por aprobar** (la diferencia pasó la tolerancia): «Aprobar» o «Pedir reconteo» (no el propio);
 * - turnos **en revisión** (reabiertos o con reconteo): «Contar y cerrar»;
 * - turnos **de otros abiertos** (o el propio de ayer, H6): «Cerrar turno», contando sin ver lo esperado.
 */
const fh = (f: string) => new Date(f).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' });
type Contar = { id: number; numero: string; fondo: number };

export function Pendientes({ d, contar, recargar }: { d: EstadoCaja; contar: (t: Contar) => void; recargar: () => void }) {
  const pend = d.pendientes ?? [], abiertas = d.abiertas;
  if (!pend.length && !abiertas.length) return null;
  const decidir = async (h: SesionCaja, accion: 'aprobar' | 'reconteo') => {
    const r = await confirmar({ title: accion === 'aprobar' ? `¿Aprobar la diferencia de ${h.numero}?` : `¿Pedir reconteo de ${h.numero}?`, input: 'text',
      inputPlaceholder: 'Motivo (obligatorio)', confirmButtonText: accion === 'aprobar' ? 'Aprobar' : 'Pedir reconteo',
      inputValidator: (v) => (String(v ?? '').trim().length < 5 ? 'Escribe el motivo.' : null) });
    if (r.isConfirmed) try { toast('ok', (await api.aprobarCaja(h.id, accion, String(r.value))).mensaje); recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  return (
    <section className="ck-card ck-lista" aria-label="Turnos por revisar">
      <div className="cj-hist__t"><Icono n="shield-check" /> Por revisar</div>
      <div className="ck-filas-cont"><div className="ck-filas is-sinchk cj-filas" role="table" aria-label="Turnos por revisar">
        <div className="ck-fila is-cab" role="row"><span role="columnheader">Turno</span><span role="columnheader">Estado</span><span role="columnheader">Efectivo esperado / contado</span><span role="columnheader">Diferencia</span><span role="columnheader" className="ck-fila__acts">Acciones</span></div>
        {pend.map((h) => <div key={h.id} className="ck-fila" role="row">
          <div className="ck-fila__t"><b>{h.numero}</b><small>{h.usuario} · {fh(h.abierta_en)}</small></div>
          <div className="ck-fila__t"><span className="ck-fila__lbl">Estado</span><span className={`ck-tag ${h.estado === 'por_aprobar' ? 'ck-tag--warn' : 'ck-tag--info'}`}>{h.estado === 'por_aprobar' ? 'Por aprobar' : 'En revisión'}</span>{h.notas_cierre && <small>{h.notas_cierre}</small>}</div>
          <div className="ck-fila__t"><span className="ck-fila__lbl">Efectivo</span><b className="vt-num">{h.estado === 'revision' ? '—' : `${api.dinero(h.esperado_efectivo ?? 0)} / ${api.dinero(h.contado_efectivo ?? 0)}`}</b></div>
          <div className="ck-fila__t"><span className="ck-fila__lbl">Diferencia</span>{h.estado === 'revision' ? <span>—</span> : <span className="ck-tag ck-tag--danger">{`${(h.diferencia ?? 0) > 0 ? '+' : '−'}${api.dinero(Math.abs(h.diferencia ?? 0))}`}</span>}</div>
          <div className="ck-fila__acts">{h.estado === 'revision'
            ? <Boton variante="ghost" tamano="sm" icono="calculator" onClick={() => contar({ id: h.id, numero: h.numero, fondo: h.fondo })}>Contar y cerrar</Boton>
            : d.puede_reabrir && (h.usuario_id !== d.uid || d.aprueba_propio) && <><BotonIcono icono="check" etiqueta={`Aprobar la diferencia de ${h.numero}`} onClick={() => void decidir(h, 'aprobar')} />
              <BotonIcono icono="rotate-ccw" etiqueta={`Pedir reconteo de ${h.numero}`} onClick={() => void decidir(h, 'reconteo')} /></>}</div>
        </div>)}
        {abiertas.map((x) => <div key={`a${x.id}`} className="ck-fila" role="row">
          <div className="ck-fila__t"><b>{x.numero}</b><small>{x.usuario} · desde {fh(x.abierta_en)}</small></div>
          <div className="ck-fila__t"><span className="ck-fila__lbl">Estado</span><span className={`ck-tag ${x.de_ayer ? 'ck-tag--danger' : 'ck-tag--ok'}`}>{x.de_ayer ? 'Abierto desde ayer' : 'Abierto'}</span></div>
          <div className="ck-fila__t"><span className="ck-fila__lbl">Efectivo</span><b>—</b></div><div className="ck-fila__t"><span className="ck-fila__lbl">Diferencia</span><span>—</span></div>
          <div className="ck-fila__acts"><Boton variante="ghost" tamano="sm" icono="lock" onClick={() => contar({ id: x.id, numero: x.numero, fondo: x.fondo })}>Cerrar turno</Boton></div>
        </div>)}
      </div></div>
    </section>
  );
}
