import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useNavegacion } from '@/marco/navegacion';
import { CATEGORIAS_TAREA, NOMBRES_CATEGORIA, type EstadoBandeja, type Tarea, type VistaTareas } from '@ecovita/shared';
import { AccionesCabecera, Alternar, Boton, CabeceraPagina, confirmar, FalloLinea, Icono, Pagina, Tarjeta, toast, hayCapaAbierta, useYaAbierto } from '@/kit';
import { Spinner } from '@/components/ui/spinner';
import { estadoVista, guardarVista, useConsulta } from '@/lib/consulta';
import { bandeja, claveBandeja, claveLista, marcarTarea, enviar, listar } from './api';
import { Bandeja, TABS } from './Bandeja';
import { Calendario, type Motor } from './semana/Calendario';
import type { PedidoTarea } from './ModalTarea';
import { ACTUALIZANDO, AYUDA, BARRA, CATEGORIAS, CIFRA_ICONO, CIFRA_NUM, CIFRA_TXT, CIFRAS, CUERPO, TECLA, categoria, categoriaPunto, cifra } from './clases';
// M4: el modal (con su formulario y validación) se baja la primera vez que se abre
const ModalTarea = lazy(() => import('./ModalTarea').then((m) => ({ default: m.ModalTarea })));

/**
 * Tareas (tareas.php del CRM) con su misma piel: encabezado, cuatro tarjetas de resumen (Vencidas, Para hoy, Sin hora,
 * Hechas hoy: cada una abre esa pestaña de la bandeja), la barra de quién (Mías, Delegadas, Equipo) y las categorías, y el
 * calendario «Semana · Moxen» del CRM (con Día, Mes y Año) con la bandeja al lado: clic en un hueco crea la tarea ahí
 * mismo, se arrastra, se estira o se dibuja, y la bandeja se arrastra al calendario. Teclado (como el CRM): ← → día · ↑ ↓ 15 min · Mayús+↑ ↓ duración · Intro abrir · Espacio hecha · Supr
 * eliminar · Re Pág / Av Pág período · T hoy · N nueva.
 */
const hoyRd = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
const KPIS: [EstadoBandeja, string, string, 'vencidas' | 'hoy' | 'sinhora' | 'hechas_hoy'][] = [
  ['vencidas', 'Vencidas', 'triangle-alert', 'vencidas'], ['hoy', 'Para hoy', 'clock', 'hoy'],
  ['sinhora', 'Sin hora', 'inbox', 'sinhora'], ['completadas', 'Hechas hoy', 'circle-check', 'hechas_hoy']];
const K = ({ children }: { children: string }) => <kbd className={TECLA}>{children}</kbd>;

export function PaginaTareas() {
  const navegar = useNavigate();
  const [anio, setAnio] = useState(() => Number(hoyRd().slice(0, 4)));
  const [vista, setVista] = useState<VistaTareas>(() => estadoVista('tareas:vista', 'cargo' as VistaTareas));
  const [tab, setTab] = useState<EstadoBandeja>(() => estadoVista('tareas:bandeja', 'hoy' as EstadoBandeja));
  const [cats, setCats] = useState<boolean[]>(() => CATEGORIAS_TAREA.map(() => true));
  const [pedido, setPedido] = useState<PedidoTarea | null>(null);
  const yaModal = useYaAbierto(!!pedido);
  const [motor, setMotor] = useState<Motor | null>(null);
  const clave = claveLista(anio, vista);
  const { datos, error, cargando, recargar } = useConsulta(clave, () => listar(clave), { mantener: true, cadaMs: 60_000 });
  const cb = claveBandeja({ ver: vista, estado: tab, q: '', persona: 0, pagina: 1 });
  const band = useConsulta(cb, () => bandeja(cb), { mantener: true, cadaMs: 60_000 });
  const tareas = useMemo(() => datos?.tareas ?? [], [datos]);
  const equipo = datos?.equipo ?? band.datos?.equipo ?? false;

  const mover = useCallback(async (t: Tarea, fecha: string, hora: string | null | undefined, dur?: number) => {
    try {
      const x = await enviar('mover', { id: t.id, fecha, ...(hora !== undefined ? { hora } : {}), ...(dur ? { duracion: dur } : {}) });
      toast('ok', x.msg, { ms: 8000, accion: { txt: 'Deshacer', fn: () => void enviar('mover', { id: t.id, fecha: t.fecha, hora: t.hora, duracion: t.duracion }).then(() => toast('ok', 'Listo: la tarea volvió a como estaba.')).catch((e: Error) => toast('error', `No se pudo deshacer: ${e.message}`)) } });
    } catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo mover la tarea. Vuelve a intentarlo.'); }
  }, []);
  /** Crear en el sitio (clic en un hueco): como el CRM, «Tarea creada» con Deshacer. */
  const crearRapido = useCallback(async (fecha: string, hora: string | null, duracion: number, titulo: string, categoria: string) => {
    try {
      const x = await enviar('guardar', { titulo, fecha, hora, duracion, categoria, prioridad: 'normal', repetir: 'no' });
      const id = x.tarea?.id ?? x.id;
      toast('ok', 'Tarea creada', { ms: 8000, ...(id ? { accion: { txt: 'Deshacer', fn: () => void enviar('eliminar', { id }).catch((e: Error) => toast('error', `No se pudo deshacer: ${e.message}`)) } } : {}) });
    } catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo crear la tarea. Revisa tu conexión y vuelve a intentarlo.'); throw e; }
  }, []);
  const accion = useCallback(async (t: Tarea, a: 'hecha' | 'eliminar') => {
    try {
      if (a === 'hecha') { if (!t.puede_completar) return toast('warn', 'Esta tarea no es tuya.'); const x = await marcarTarea(t, !t.completada); return toast('ok', x.msg); }
      if (!t.puede_editar) return toast('warn', 'Solo quien la creó puede eliminarla.');
      if (!(await confirmar({ title: '¿Mandar la tarea a la papelera?', confirmButtonText: 'Mandar a la papelera', confirmButtonColor: 'danger', text: t.titulo })).isConfirmed) return;
      const x = await enviar('eliminar', { id: t.id });
      toast('ok', x.msg, { ms: 8000, accion: { txt: 'Deshacer', fn: () => void enviar('restaurar', { id: t.id }).catch((e: Error) => toast('error', `No se pudo deshacer: ${e.message}`)) } });
    } catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo mandar la tarea a la papelera. Vuelve a intentarlo.'); }
  }, []);
  const [sp, setSp] = useSearchParams();
  const cambiarVista = (v: VistaTareas) => { setVista(v); guardarVista('tareas:vista', v); };
  const cambiarTab = (t: EstadoBandeja) => {
    setTab(t); guardarVista('tareas:bandeja', t);
    if (sp.has('bandeja')) { const n = new URLSearchParams(sp); n.set('bandeja', t); setSp(n, { replace: true }); } // el menú propio marca la que se ve
  };
  const nueva = useCallback(() => setPedido({ fecha: hoyRd() }), []);
  // ?nueva=1 (hoja «Crear», app-3): abre «Nueva tarea» y se quita de la URL
  useEffect(() => {
    if (sp.get('nueva') !== '1') return;
    nueva();
    const n = new URLSearchParams(sp);
    n.delete('nueva');
    setSp(n, { replace: true });
  }, [sp, setSp, nueva]);
  // map-4: el menú propio de la vista Aplicaciones elige la bandeja con ?bandeja=
  const deUrl = sp.get('bandeja') as EstadoBandeja | null;
  useEffect(() => { if (deUrl && TABS.some(([k]) => k === deUrl)) setTab(deUrl); }, [deUrl]);
  const enApps = useNavegacion() === 'apps';

  // N nueva · T hoy (fuera de los campos de texto)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test(t.tagName) || t.isContentEditable || hayCapaAbierta()) return;
      if (e.key.toLowerCase() === 'n') { e.preventDefault(); nueva(); } else if (e.key.toLowerCase() === 't') { e.preventDefault(); motor?.hoy(); }
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [motor, nueva]);

  const vn = band.datos?.vistas ?? {};
  const opcVista = [{ valor: 'cargo', etiqueta: `Mías${vn.cargo != null ? ` ${vn.cargo}` : ''}` }, { valor: 'delegadas', etiqueta: `Delegadas${vn.delegadas != null ? ` ${vn.delegadas}` : ''}` },
    ...(equipo ? [{ valor: 'equipo', etiqueta: `Equipo${vn.equipo != null ? ` ${vn.equipo}` : ''}` }] : [])];
  return (
    <Pagina clase="p-0">
      <CabeceraPagina icono="list-checks" titulo="Tareas"
        sub="Pendientes del equipo, conectadas con las citas de la Agenda. Arrastra, estira o dibuja sobre el calendario."
        acciones={(
          <AccionesCabecera celular={[{ ico: 'calendar-days', txt: 'Ir a la Agenda', href: '/agenda' }]}>
            <Boton variante="ghost" icono="calendar-days" onClick={() => navegar('/agenda')}>Ir a la Agenda</Boton>
            {!enApps && <Boton variante="primary" icono="plus" onClick={nueva}>Nueva tarea</Boton>}
          </AccionesCabecera>
        )} />
      <section className={CIFRAS} aria-label="Resumen">
        {KPIS.map(([k, l, ico, n]) => (
          <Tarjeta key={k} libre como="button" type="button" data-cat={k} aria-pressed={tab === k} clase={cifra(tab === k)} onClick={() => cambiarTab(k)}>
            <span className={CIFRA_ICONO}><Icono n={ico} /></span><span><b className={CIFRA_NUM}>{band.datos?.conteos[n] ?? '—'}</b><span className={CIFRA_TXT}>{l}</span></span>
          </Tarjeta>
        ))}
      </section>
      <div className={BARRA}>
        <Alternar etiqueta="Qué tareas ver" opciones={opcVista} valor={vista} onCambiar={(v) => cambiarVista(v as VistaTareas)} />
        <div className={CATEGORIAS} role="group" aria-label="Categorías (pulsa para ocultar o mostrar)">
          {CATEGORIAS_TAREA.map((c, i) => (
            <button key={c} type="button" data-cat={c} className={categoria(cats[i] !== false)} aria-pressed={cats[i]} onClick={() => setCats(cats.map((x, j) => (j === i ? !x : x)))}><i className={categoriaPunto(cats[i] !== false)} />{NOMBRES_CATEGORIA[c]}</button>
          ))}
        </div>
        {(cargando || band.cargando) && <span className={ACTUALIZANDO}><Spinner aria-hidden="true" />Actualizando…</span>}
      </div>
      <div className={CUERPO}>
        <div className="min-w-0">
          {error && !datos ? <FalloLinea mensaje={`No se pudieron cargar las tareas: ${error}`} onReintentar={recargar} /> : (
            <Calendario tareas={tareas} cats={cats} alMotor={setMotor} alAnio={(y) => setAnio(y)}
              alAbrir={(t) => setPedido({ tarea: t })} alMover={mover} alAccion={(t, a) => void accion(t, a)}
              alCrear={(f, h, d) => setPedido({ fecha: f, hora: h, duracion: d })} alCrearRapido={crearRapido} />
          )}
          <div className={AYUDA}>
            <span><Icono n="hand" /> Toca un espacio libre para crear · arrastra una tarea, estira su borde de abajo o dibuja sobre un espacio libre. En el celular, mantén el dedo pulsado.</span>
            <span className="max-md:hidden!"><K>←</K><K>→</K> día · <K>↑</K><K>↓</K> 15 min · <K>Mayús</K>+<K>↑</K><K>↓</K> duración · <K>Intro</K> abrir · <K>Espacio</K> hecha · <K>Supr</K> eliminar · <K>Re Pág</K><K>Av Pág</K> período · <K>T</K> hoy · <K>N</K> nueva</span>
          </div>
        </div>
        <Bandeja d={band.datos} error={band.error} reintentar={band.recargar} tab={TABS.some(([k]) => k === tab) ? tab : 'hoy'} setTab={cambiarTab} abrir={(t) => setPedido({ tarea: t })} motor={motor} mover={(t, f, h) => void mover(t, f, h)} />
      </div>
      <Suspense fallback={null}>{yaModal && <ModalTarea pedido={pedido} onCerrar={() => setPedido(null)} />}</Suspense>
    </Pagina>
  );
}
