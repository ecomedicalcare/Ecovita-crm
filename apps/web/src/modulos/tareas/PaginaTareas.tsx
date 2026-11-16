import { useCallback, useMemo, useState } from 'react';
import type { EstadoBandeja, Tarea, VistaTareas } from '@ecovita/shared';
import { Boton, Icono, toast } from '@/kit';
import { estadoVista, guardarVista, useConsulta } from '@/lib/consulta';
import { CLAVE_RESUMEN, claveLista, enviar, listar, resumen } from './api';
import { Bandeja } from './Bandeja';
import { Epoca } from './epoca/Epoca';
import { ModalTarea, type PedidoTarea } from './ModalTarea';

/**
 * Tareas (tareas.php del CRM) con el calendario «Época»: Año → Mes → Semana → Día con zoom continuo, filtros por
 * categoría y el arrastre de la Agenda (mover, estirar, dibujar). Arriba: lo pendiente de hoy, lo vencido y la semana;
 * de quién se ven (a mi cargo, mías, asignadas, delegadas, equipo) y «Nueva tarea». Cada número abre la bandeja (lista
 * por estado) en un panel lateral.
 */
const VISTAS: [VistaTareas, string][] = [['cargo', 'A mi cargo'], ['mias', 'Mías y compartidas'], ['asignadas', 'Asignadas a mí'], ['delegadas', 'Que delegué'], ['equipo', 'Todo el equipo']];
const hoyRd = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);

export function PaginaTareas() {
  const [anio, setAnio] = useState(() => Number(hoyRd().slice(0, 4)));
  const [vista, setVista] = useState<VistaTareas>(() => estadoVista('tareas:vista', 'cargo' as VistaTareas));
  const [pedido, setPedido] = useState<PedidoTarea | null>(null);
  const [band, setBand] = useState<EstadoBandeja | null>(null);
  const clave = claveLista(anio, vista);
  const { datos, error } = useConsulta(clave, () => listar(clave), { mantener: true, cadaMs: 60_000 });
  const r = useConsulta(CLAVE_RESUMEN, resumen, { cadaMs: 60_000 });
  const tareas = useMemo(() => datos?.tareas ?? [], [datos]);

  const mover = useCallback(async (t: Tarea, fecha: string, hora: string | null | undefined, dur?: number) => {
    try {
      const x = await enviar('mover', { id: t.id, fecha, ...(hora !== undefined ? { hora } : {}), ...(dur ? { duracion: dur } : {}) });
      toast('ok', x.msg, { ms: 8000, accion: { txt: 'Deshacer', fn: () => void enviar('mover', { id: t.id, fecha: t.fecha, hora: t.hora, duracion: t.duracion }).then(() => toast('ok', 'Listo: la tarea volvió a como estaba.')) } });
    } catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo mover.'); }
  }, []);
  const cambiarVista = (v: VistaTareas) => { setVista(v); guardarVista('tareas:vista', v); };

  return (
    <div className="ck-page tar-page" style={{ padding: 0 }}>
      <header className="ck-header">
        <div>
          <h1 className="ck-title"><span className="ck-title__ico"><Icono n="list-checks" /></span> Tareas</h1>
          <p className="tar-resumen">
            <button type="button" onClick={() => setBand('hoy')}><b>{r.datos?.hoy ?? '—'}</b> para hoy</button>
            <button type="button" className={r.datos?.vencidas ? 'is-venc' : ''} onClick={() => setBand('vencidas')}><b>{r.datos?.vencidas ?? '—'}</b> vencidas</button>
            <button type="button" onClick={() => setBand('proximas')}><b>{r.datos?.semana ?? '—'}</b> esta semana</button>
            <button type="button" className="ck-muted" onClick={() => setBand('completadas')}><b>{r.datos?.hechas_hoy ?? '—'}</b> hechas hoy</button>
          </p>
        </div>
        <div className="ck-actions"><Boton variante="soft" icono="inbox" onClick={() => setBand('pendientes')}>Bandeja</Boton><Boton variante="primary" icono="plus" onClick={() => setPedido({ fecha: hoyRd() })}>Nueva tarea</Boton></div>
      </header>
      {error && !datos ? <p className="hc-err" role="alert">{error}</p> : (
        <Epoca anio={anio} tareas={tareas} nivel={1}
          alAnio={(y) => setAnio(y)} alAbrir={(t) => setPedido({ tarea: t })} alCrear={(f, h, d) => setPedido({ fecha: f, hora: h, duracion: d })} alMover={mover}
          extra={<select className="ck-select tar-vista" aria-label="De quién" value={vista} onChange={(e) => cambiarVista(e.target.value as VistaTareas)}>
            {VISTAS.filter(([v]) => v !== 'equipo' || datos?.equipo).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>} />
      )}
      <Bandeja abierta={band} ver={vista} hoy={hoyRd()} onCerrar={() => setBand(null)} onAbrir={(t) => setPedido({ tarea: t })} onMover={(t, f) => void mover(t, f, undefined)} />
      <ModalTarea pedido={pedido} onCerrar={() => setPedido(null)} />
    </div>
  );
}
