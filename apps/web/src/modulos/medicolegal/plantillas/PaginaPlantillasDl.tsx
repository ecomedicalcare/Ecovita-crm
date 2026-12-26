import { useEffect, useMemo, useRef, useState } from 'react';
import { SEC_CAB } from '../../plantillas/clases';
import { useSearchParams } from 'react-router-dom';
import { Boton, BotonIcono, Cargando, confirmar, Icono, Interruptor, Lista, Modal, toast } from '@/kit';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { ETIQUETA } from '../clases';
import { useConsulta } from '@/lib/consulta';
import { enviar } from '../api';
import { Formulario, type Previa } from './Formulario';
import { hojaHtml, probar } from './hoja';
import { CLAVE_PL, listaPl, unaPl, type PlCompleta, type PlDl } from './tipos';
import '../firma/css/editor.css';
import '../firma/css/sello.css';
import '@/estilos/modulos-propios.css';

/**
 * Plantillas de documentos legales: tarjetas que se ordenan arrastrando el asa (o con ↑ ↓),
 * activar/desactivar, previsualizar con «Probar el sellado», editar (?editar=N) y eliminar (bloqueado si tiene documentos).
 */
export default function PaginaPlantillasDl() {
  const [sp, setSp] = useSearchParams();
  const { datos, error } = useConsulta(CLAVE_PL, listaPl, { mantener: true });
  const [lista, setLista] = useState<PlDl[]>([]), [form, setForm] = useState<{ p: PlCompleta | null } | null>(null), [prev, setPrev] = useState<Previa | null>(null);
  const caja = useRef<HTMLDivElement>(null), arr = useRef<{ id: number; y0: number; top0: number; tx: number; cambio: boolean } | null>(null), gT = useRef(0), cuerpo = useRef<HTMLElement>(null);
  useEffect(() => { if (datos) setLista(datos.plantillas); }, [datos]);
  useEffect(() => { const id = Number(sp.get('editar')); if (id) void unaPl(id).then((p) => setForm({ p })).catch((e: Error) => toast('error', e.message)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const htmlPrev = useMemo(() => (prev && datos ? hojaHtml(datos.cfg, { ...prev, grande: true }) : ''), [prev]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!prev || !datos) return; const t = window.setTimeout(() => void probar(cuerpo.current, datos.cfg), 500); return () => window.clearTimeout(t); }, [prev]); // eslint-disable-line react-hooks/exhaustive-deps
  const recargar = () => void listaPl().then((r) => setLista(r.plantillas));
  const guardarOrden = (l: PlDl[]) => { window.clearTimeout(gT.current); gT.current = window.setTimeout(() => void enviar('plantilla_orden', { ids: l.map((x) => x.id) })
    .then(() => { setLista(l.map((x, i) => ({ ...x, orden: i + 1 }))); toast('ok', 'Orden guardado', { ms: 1400 }); }).catch((e: Error) => toast('error', e.message)), 350); };
  const flip = (fn: () => void) => { // las demás tarjetas se deslizan a su nuevo lugar
    const cards = () => [...(caja.current?.querySelectorAll<HTMLElement>('.tpl-card[data-id]') ?? [])], antes = new Map(cards().map((c) => [c.dataset.id, c.getBoundingClientRect().top]));
    fn();
    requestAnimationFrame(() => cards().forEach((c) => { if (Number(c.dataset.id) === arr.current?.id) return; const d = (antes.get(c.dataset.id) ?? 0) - c.getBoundingClientRect().top;
      if (d && !matchMedia('(prefers-reduced-motion: reduce)').matches) c.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.22,1,.36,1)' }); }));
  };
  const mover = (id: number, a: number) => { const i = lista.findIndex((x) => x.id === id), j = i + a; if (i < 0 || j < 0 || j >= lista.length) return;
    const l = [...lista]; [l[i], l[j]] = [l[j]!, l[i]!]; flip(() => setLista(l)); guardarOrden(l); };
  const down = (e: React.PointerEvent, id: number) => { if (e.button > 0) return; e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const card = (e.currentTarget as HTMLElement).closest<HTMLElement>('.tpl-card')!; arr.current = { id, y0: e.clientY, top0: card.getBoundingClientRect().top, tx: 0, cambio: false };
    card.classList.add('is-arrastre'); caja.current?.classList.add('is-ordenando'); };
  const move = (e: React.PointerEvent) => {
    const a = arr.current; if (!a) return;
    const card = caja.current?.querySelector<HTMLElement>(`.tpl-card[data-id="${a.id}"]`); if (!card) return;
    const otros = [...caja.current!.querySelectorAll<HTMLElement>('.tpl-card[data-id]')].filter((c) => c !== card);
    let antes = otros.length; for (const [k, h] of otros.entries()) { const r = h.getBoundingClientRect(); if (e.clientY < r.top + r.height / 2) { antes = k; break; } }
    const i = lista.findIndex((x) => x.id === a.id);
    if (antes !== i) { const l = lista.filter((x) => x.id !== a.id); l.splice(antes, 0, lista[i]!); flip(() => setLista(l)); a.cambio = true; }
    requestAnimationFrame(() => { const nat = card.getBoundingClientRect().top - a.tx; a.tx = e.clientY - a.y0 - (nat - a.top0); card.style.transform = `translateY(${a.tx}px)`; });
  };
  const up = () => { const a = arr.current; if (!a) return; const card = caja.current?.querySelector<HTMLElement>(`.tpl-card[data-id="${a.id}"]`);
    if (card) { card.style.transform = ''; card.classList.remove('is-arrastre'); } caja.current?.classList.remove('is-ordenando'); arr.current = null; if (a.cambio) guardarOrden(lista); };
  const activar = async (x: PlDl, on: boolean) => { try { toast('ok', (await enviar<{ msg: string }>('plantilla_activa', { id: x.id, activo: on })).msg); setLista(lista.map((y) => (y.id === x.id ? { ...y, activo: on } : y))); }
    catch (e) { toast('error', (e as Error).message); } };
  const eliminar = async (x: PlDl) => {
    const r = await confirmar({ icon: 'warning', title: '¿Eliminar plantilla?', html: `Se eliminará <b>${x.nombre.replace(/</g, '&lt;')}</b>.${x.docs ? `<br><small>Tiene ${x.docs} documento(s): no se podrá eliminar; desactívala en su lugar.</small>` : ''}`,
      confirmButtonText: 'Eliminar', confirmButtonColor: '#dc2626' });
    if (!r.isConfirmed) return;
    try { toast('ok', (await enviar<{ msg: string }>('eliminar_plantilla', { id: x.id })).msg); recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  const editar = (id: number) => void unaPl(id).then((p) => { setForm({ p }); setSp((u) => { u.set('editar', String(id)); return u; }, { replace: true }); window.scrollTo({ top: 0, behavior: 'smooth' }); }).catch((e: Error) => toast('error', e.message));
  const cerrarForm = () => { setForm(null); setSp((u) => { u.delete('editar'); return u; }, { replace: true }); };
  const verPl = (id: number) => void unaPl(id).then((p) => setPrev({ contenido: p.html, nombre: p.nombre, desc: p.descripcion, puntos: p.puntos })).catch((e: Error) => toast('error', e.message));
  return (
    // doc-2b (Carlos, 18-dic-2026): vive en Plantillas › Médico-legales; el encabezado de la página lo pone Plantillas
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className={`${SEC_CAB} min-w-0`}><h2>Plantillas médico-legales</h2>
          <p>El contenido de cada documento que el paciente lee y firma. Usa los tags <code>{'{{nombre}}'}</code>, <code>{'{{cedula}}'}</code>, etc. para variables dinámicas.</p></div>
        <Boton variante="primary" icono="plus" onClick={() => { setForm({ p: null }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Nueva plantilla</Boton></header>
      {form && datos && <Formulario key={form.p?.id ?? 'nueva'} p={form.p} cfg={datos.cfg} cerrar={cerrarForm} guardado={() => { cerrarForm(); recargar(); }} previsualizar={setPrev} />}
      <Lista etiqueta="Plantillas médico-legales"><div className="ck-tools"><span className="text-sm text-muted-foreground"><b className="text-foreground tabular-nums">{lista.length}</b> plantilla(s) registrada(s)</span></div>
        {error && !datos ? <Vacio caso="error" titulo="No se pudieron cargar las plantillas" detalle={String(error)} /> : !datos ? <Cargando n={3} clase="p-4" />
          : !lista.length ? <Vacio icono="file-text" titulo="No hay plantillas registradas" detalle="Crea la primera con «Nueva plantilla»." />
          : <div className="flex flex-col gap-2 p-4 pt-1 [&.is-ordenando]:cursor-grabbing [&.is-ordenando]:select-none" ref={caja} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>{lista.map((x, i) => (
            <div key={x.id} className={cn('tpl-card flex items-center gap-4 rounded-lg border border-border bg-card p-4 transition-shadow max-sm:flex-wrap [&.is-arrastre]:relative [&.is-arrastre]:z-5 [&.is-arrastre]:scale-101 [&.is-arrastre]:border-primary/45 [&.is-arrastre]:shadow-lg', !x.activo && 'opacity-70')} data-id={x.id}>
              <button type="button" className="-my-1 -ml-2 grid h-10 w-8 flex-none cursor-grab touch-none place-items-center rounded-md text-muted-foreground hover:bg-primary/10 hover:text-primary focus-visible:bg-primary/10 focus-visible:text-primary [&>svg]:size-4" title="Arrastra para ordenar" aria-label={`Mover ${x.nombre} (flechas arriba/abajo)`} onPointerDown={(e) => down(e, x.id)}
                onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); mover(x.id, e.key === 'ArrowUp' ? -1 : 1); } }}><Icono n="grip-vertical" /></button>
              <span title={x.activo ? 'Activo — clic para desactivar' : 'Inactivo — clic para activar'}><Interruptor aria-label={`${x.activo ? 'Desactivar' : 'Activar'} ${x.nombre}`} checked={x.activo} onChange={(e) => void activar(x, e.target.checked)} /></span>
              <div className="flex min-w-0 flex-1 flex-col gap-1"><b className="text-sm">{x.nombre}</b><span className="font-mono text-xs text-muted-foreground">{x.slug}</span>{x.descripcion && <span className="text-xs leading-snug text-muted-foreground">{x.descripcion}</span>}
                <div className="flex flex-wrap gap-1 empty:hidden">{x.puntos.length > 0 && <span className={cn(ETIQUETA, 'border-ok/30 bg-ok/10 text-ok-texto')}><Icono n="list-checks" /> {x.puntos.length} punto{x.puntos.length === 1 ? '' : 's'}</span>}
                  {x.lectura && <span className={cn(ETIQUETA, 'border-primary/30 bg-primary/8 text-primary')}><Icono n="book-open" /> Lectura completa</span>}{x.claves && <span className={ETIQUETA} title={x.claves}><Icono n="sparkles" /> Sugerida</span>}</div></div>
              <span className="font-mono text-xs font-bold text-muted-foreground" title="Orden de aparición">#{i + 1}</span>
              <div className="flex gap-2 max-sm:ml-auto">
                <BotonIcono icono="eye" etiqueta={`Previsualizar ${x.nombre}`} onClick={() => verPl(x.id)} />
                <BotonIcono icono="pencil" etiqueta={`Editar ${x.nombre}`} onClick={() => editar(x.id)} />
                <BotonIcono icono="trash-2" tono="danger" etiqueta={`Eliminar ${x.nombre}`} onClick={() => void eliminar(x)} /></div>
            </div>))}</div>}
      </Lista>
      <Modal abierto={!!prev} onCerrar={() => setPrev(null)} titulo={prev?.nombre || 'Previsualizar'} icono="eye" tamano="xl"
        pie={<><Boton variante="soft" icono="stamp" onClick={() => datos && void probar(cuerpo.current, datos.cfg)}>Probar el sellado</Boton><Boton variante="ghost" onClick={() => setPrev(null)}>Cerrar</Boton></>}>
        <article className="hoja-dl-papel hoja-dl-firmas hoja-dl-grande dls-host" ref={cuerpo} dangerouslySetInnerHTML={{ __html: htmlPrev }} />
      </Modal>
    </div>
  );
}
