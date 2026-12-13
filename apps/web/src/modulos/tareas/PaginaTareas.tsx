import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CATEGORIAS_TAREA, NOMBRES_CATEGORIA, type EstadoBandeja, type Tarea, type VistaTareas } from '@ecovita/shared';
import { AccionesCabecera, Alternar, Boton, confirmar, Icono, toast } from '@/kit';
import { estadoVista, guardarVista, useConsulta } from '@/lib/consulta';
import { bandeja, claveBandeja, claveLista, enviar, listar } from './api';
import { Bandeja, TABS } from './Bandeja';
import { Calendario, type Motor } from './semana/Calendario';
import { ModalTarea, type PedidoTarea } from './ModalTarea';
import '@/kit/estilos/modulos/historia.css';
import '@/kit/estilos/modulos/tareas.css';

/**
 * Tareas (tareas.php del CRM) con su misma piel: encabezado, cuatro tarjetas de resumen (Vencidas, Para hoy, Sin hora,
 * Hechas hoy: cada una abre esa pestaña de la bandeja), la barra de quién (Mías, Delegadas, Equipo) y las categorías, y el
 * calendario «Semana · Moxen» del CRM (con Día, Mes y Año) con la bandeja al lado: clic en un hueco crea la tarea ahí
 * mismo, se arrastra, se estira o se dibuja, y la bandeja se arrastra al calendario. Teclado (como el CRM): ← → día · ↑ ↓ 15 min · Mayús+↑ ↓ duración · Intro abrir · Espacio hecha · Supr
 * eliminar · Re Pág / Av Pág período · T hoy · N nueva.
 */
const hoyRd = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
const KPIS: [EstadoBandeja, string, string, string, 'vencidas' | 'hoy' | 'sinhora' | 'hechas_hoy'][] = [
  ['vencidas', 'Vencidas', 'triangle-alert', 'var(--tr-danger)', 'vencidas'], ['hoy', 'Para hoy', 'clock', 'var(--ck-acc)', 'hoy'],
  ['sinhora', 'Sin hora', 'inbox', 'var(--tr-warn)', 'sinhora'], ['completadas', 'Hechas hoy', 'circle-check', 'var(--tr-ok)', 'hechas_hoy']];

export function PaginaTareas() {
  const navegar = useNavigate();
  const [anio, setAnio] = useState(() => Number(hoyRd().slice(0, 4)));
  const [vista, setVista] = useState<VistaTareas>(() => estadoVista('tareas:vista', 'cargo' as VistaTareas));
  const [tab, setTab] = useState<EstadoBandeja>(() => estadoVista('tareas:bandeja', 'hoy' as EstadoBandeja));
  const [cats, setCats] = useState<boolean[]>(() => CATEGORIAS_TAREA.map(() => true));
  const [pedido, setPedido] = useState<PedidoTarea | null>(null);
  const [motor, setMotor] = useState<Motor | null>(null);
  const clave = claveLista(anio, vista);
  const { datos, error, cargando } = useConsulta(clave, () => listar(clave), { mantener: true, cadaMs: 60_000 });
  const cb = claveBandeja({ ver: vista, estado: tab, q: '', persona: 0, pagina: 1 });
  const band = useConsulta(cb, () => bandeja(cb), { mantener: true, cadaMs: 60_000 });
  const tareas = useMemo(() => datos?.tareas ?? [], [datos]);
  const equipo = datos?.equipo ?? band.datos?.equipo ?? false;

  const mover = useCallback(async (t: Tarea, fecha: string, hora: string | null | undefined, dur?: number) => {
    try {
      const x = await enviar('mover', { id: t.id, fecha, ...(hora !== undefined ? { hora } : {}), ...(dur ? { duracion: dur } : {}) });
      toast('ok', x.msg, { ms: 8000, accion: { txt: 'Deshacer', fn: () => void enviar('mover', { id: t.id, fecha: t.fecha, hora: t.hora, duracion: t.duracion }).then(() => toast('ok', 'Listo: la tarea volvió a como estaba.')).catch((e: Error) => toast('error', `No se pudo deshacer: ${e.message}`)) } });
    } catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo mover.'); }
  }, []);
  /** Crear en el sitio (clic en un hueco): como el CRM, «Tarea creada» con Deshacer. */
  const crearRapido = useCallback(async (fecha: string, hora: string | null, duracion: number, titulo: string, categoria: string) => {
    try {
      const x = await enviar('guardar', { titulo, fecha, hora, duracion, categoria, prioridad: 'normal', repetir: 'no' });
      const id = x.tarea?.id ?? x.id;
      toast('ok', 'Tarea creada', { ms: 8000, ...(id ? { accion: { txt: 'Deshacer', fn: () => void enviar('eliminar', { id }).catch((e: Error) => toast('error', `No se pudo deshacer: ${e.message}`)) } } : {}) });
    } catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo crear.'); throw e; }
  }, []);
  const accion = useCallback(async (t: Tarea, a: 'hecha' | 'eliminar') => {
    try {
      if (a === 'hecha') { if (!t.puede_completar) return toast('warn', 'Esta tarea no es tuya.'); const x = await enviar('completar', { id: t.id, completada: !t.completada }); return toast('ok', x.msg); }
      if (!t.puede_editar) return toast('warn', 'Solo quien la creó puede eliminarla.');
      if (!(await confirmar({ title: '¿Mandar la tarea a la papelera?', confirmButtonText: 'Mandar a la papelera', confirmButtonColor: '#dc2626', text: t.titulo })).isConfirmed) return;
      const x = await enviar('eliminar', { id: t.id });
      toast('ok', x.msg, { ms: 8000, accion: { txt: 'Deshacer', fn: () => void enviar('restaurar', { id: t.id }).catch((e: Error) => toast('error', `No se pudo deshacer: ${e.message}`)) } });
    } catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo.'); }
  }, []);
  const cambiarVista = (v: VistaTareas) => { setVista(v); guardarVista('tareas:vista', v); };
  const cambiarTab = (t: EstadoBandeja) => { setTab(t); guardarVista('tareas:bandeja', t); };
  const nueva = useCallback(() => setPedido({ fecha: hoyRd() }), []);
  // ?nueva=1 (hoja «Crear», app-3): abre «Nueva tarea» y se quita de la URL
  const [sp, setSp] = useSearchParams();
  useEffect(() => {
    if (sp.get('nueva') !== '1') return;
    nueva();
    const n = new URLSearchParams(sp);
    n.delete('nueva');
    setSp(n, { replace: true });
  }, [sp, setSp, nueva]);

  // N nueva · T hoy (fuera de los campos de texto)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test(t.tagName) || t.isContentEditable || document.querySelector('.ck-modal-ov.is-open, .ck-modal-ov')) return;
      if (e.key.toLowerCase() === 'n') { e.preventDefault(); nueva(); } else if (e.key.toLowerCase() === 't') { e.preventDefault(); motor?.hoy(); }
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [motor, nueva]);

  const vn = band.datos?.vistas ?? {};
  const opcVista = [{ valor: 'cargo', etiqueta: `Mías${vn.cargo != null ? ` ${vn.cargo}` : ''}` }, { valor: 'delegadas', etiqueta: `Delegadas${vn.delegadas != null ? ` ${vn.delegadas}` : ''}` },
    ...(equipo ? [{ valor: 'equipo', etiqueta: `Equipo${vn.equipo != null ? ` ${vn.equipo}` : ''}` }] : [])];
  return (
    <div className="ck-page tr-page" style={{ padding: 0 }}>
      <header className="ck-header">
        <div>
          <h1 className="ck-title"><span className="ck-title__ico"><Icono n="list-checks" /></span> Tareas</h1>
          <p className="ck-sub">Pendientes del equipo, conectadas con las citas de la Agenda. Arrastra, estira o dibuja sobre el calendario.</p>
        </div>
        <AccionesCabecera celular={[{ ico: 'calendar-days', txt: 'Ir a la Agenda', href: '/agenda' }]}>
          <Boton variante="ghost" icono="calendar-days" onClick={() => navegar('/agenda')}>Ir a la Agenda</Boton>
          <Boton variante="primary" icono="plus" onClick={nueva}>Nueva tarea</Boton>
        </AccionesCabecera>
      </header>
      <section className="tr-kpis" aria-label="Resumen">
        {KPIS.map(([k, l, ico, color, n]) => (
          <button key={k} type="button" className={`tr-kpi${tab === k ? ' is-on' : ''}`} style={{ ['--k' as string]: color }} onClick={() => cambiarTab(k)}>
            <span className="tr-kpi__ico"><Icono n={ico} /></span><span><b>{band.datos?.conteos[n] ?? '—'}</b><span>{l}</span></span>
          </button>
        ))}
      </section>
      <div className="tr-barra">
        <Alternar etiqueta="Qué tareas ver" opciones={opcVista} valor={vista} onCambiar={(v) => cambiarVista(v as VistaTareas)} />
        <div className="tr-cats" role="group" aria-label="Categorías (pulsa para ocultar o mostrar)">
          {CATEGORIAS_TAREA.map((c, i) => (
            <button key={c} type="button" className={`tr-cat tr-cat-${c}`} aria-pressed={cats[i]} onClick={() => setCats(cats.map((x, j) => (j === i ? !x : x)))}><i />{NOMBRES_CATEGORIA[c]}</button>
          ))}
        </div>
        {(cargando || band.cargando) && <span className="tr-cargando"><span />Actualizando…</span>}
      </div>
      <div className="tr-lay">
        <div className="tr-izq">
          {error && !datos ? <p className="hc-err" role="alert">{error}</p> : (
            <Calendario tareas={tareas} cats={cats} alMotor={setMotor} alAnio={(y) => setAnio(y)}
              alAbrir={(t) => setPedido({ tarea: t })} alMover={mover} alAccion={(t, a) => void accion(t, a)}
              alCrear={(f, h, d) => setPedido({ fecha: f, hora: h, duracion: d })} alCrearRapido={crearRapido} />
          )}
          <div className="tr-ayuda">
            <span><Icono n="hand" /> Clic en un hueco para crear · arrastra una tarea, estira su borde de abajo o dibuja sobre un hueco. En el celular, mantén el dedo pulsado.</span>
            <span><kbd>←</kbd><kbd>→</kbd> día · <kbd>↑</kbd><kbd>↓</kbd> 15 min · <kbd>Mayús</kbd>+<kbd>↑</kbd><kbd>↓</kbd> duración · <kbd>Intro</kbd> abrir · <kbd>Espacio</kbd> hecha · <kbd>Supr</kbd> eliminar · <kbd>Re Pág</kbd><kbd>Av Pág</kbd> período · <kbd>T</kbd> hoy · <kbd>N</kbd> nueva</span>
          </div>
        </div>
        <Bandeja d={band.datos} tab={TABS.some(([k]) => k === tab) ? tab : 'hoy'} setTab={cambiarTab} abrir={(t) => setPedido({ tarea: t })} motor={motor} mover={(t, f, h) => void mover(t, f, h)} />
      </div>
      <ModalTarea pedido={pedido} onCerrar={() => setPedido(null)} />
    </div>
  );
}
