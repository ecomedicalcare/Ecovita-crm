import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Boton, Icono, Modal, confirmar, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { enviar } from '../api';
import { Formulario, type Previa } from './Formulario';
import { hojaHtml, probar } from './hoja';
import { CLAVE_PL, listaPl, unaPl, type PlCompleta, type PlDl } from './tipos';
import '../firma/css/editor.css';
import '../firma/css/sello.css';
import './plantillas-1.css';
import './plantillas-2.css';

/**
 * Plantillas de documentos legales (documentos_legales_plantillas.php): tarjetas que se ordenan arrastrando el asa (o con ↑ ↓),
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
  const editar = (id: number) => void unaPl(id).then((p) => { setForm({ p }); setSp({ editar: String(id) }, { replace: true }); window.scrollTo({ top: 0, behavior: 'smooth' }); }).catch((e: Error) => toast('error', e.message));
  const cerrarForm = () => { setForm(null); setSp({}, { replace: true }); };
  const verPl = (id: number) => void unaPl(id).then((p) => setPrev({ contenido: p.html, nombre: p.nombre, desc: p.descripcion, puntos: p.puntos })).catch((e: Error) => toast('error', e.message));
  return (
    <div className="ck-page dlpl" style={{ ['--ck-acc' as string]: '#4f46e5', ['--ck-acc2' as string]: '#818cf8' }}>
      <header className="ck-header"><div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="file-signature" /></span> Plantillas de documentos legales</h1>
        <p className="ck-sub">Define el contenido de cada documento. Usa los tags <code>{'{{nombre}}'}</code>, <code>{'{{cedula}}'}</code>, etc. para variables dinámicas.</p></div>
        <div className="ck-actions"><Link to="/medico-legales" className="ck-btn ck-btn--ghost"><Icono n="arrow-left" /> Volver</Link>
          <Boton variante="primary" icono="plus" onClick={() => { setForm({ p: null }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Nueva plantilla</Boton></div></header>
      {form && datos && <Formulario key={form.p?.id ?? 'nueva'} p={form.p} cfg={datos.cfg} cerrar={cerrarForm} guardado={() => { cerrarForm(); recargar(); }} previsualizar={setPrev} />}
      <section className="ck-card dlpl-lista"><div className="ck-tools"><span className="ck-count"><b>{lista.length}</b> plantilla(s) registrada(s)</span></div>
        {error && !datos ? <div className="ck-empty ck-empty--err"><div className="ck-empty__t">{String(error)}</div></div> : !datos ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
          : !lista.length ? <div className="ck-empty"><div className="ck-empty__ico"><Icono n="file-text" /></div><div className="ck-empty__t">No hay plantillas registradas. Crea una nueva.</div></div>
          : <div className="tpl-cards" ref={caja} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>{lista.map((x, i) => (
            <div key={x.id} className={`tpl-card${x.activo ? ' tpl-card--activo' : ''}`} data-id={x.id}>
              <button type="button" className="tplg-asa" title="Arrastra para ordenar" aria-label={`Mover ${x.nombre} (flechas arriba/abajo)`} onPointerDown={(e) => down(e, x.id)}
                onKeyDown={(e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); mover(x.id, e.key === 'ArrowUp' ? -1 : 1); } }}><Icono n="grip-vertical" /></button>
              <label className="tpl-toggle" title={x.activo ? 'Activo — clic para desactivar' : 'Inactivo — clic para activar'}><input type="checkbox" checked={x.activo} onChange={(e) => void activar(x, e.target.checked)} /><span className="tpl-toggle-slider" /></label>
              <div className="tpl-card__info"><div className="tpl-card__name">{x.nombre}</div><div className="tpl-card__slug">{x.slug}</div>{x.descripcion && <div className="tplg-desc">{x.descripcion}</div>}
                <div className="tplg-badges">{x.puntos.length > 0 && <span className="tplg-b tplg-b--ok"><Icono n="list-checks" /> {x.puntos.length} punto{x.puntos.length === 1 ? '' : 's'}</span>}
                  {x.lectura && <span className="tplg-b tplg-b--acc"><Icono n="book-open" /> Lectura completa</span>}{x.claves && <span className="tplg-b" title={x.claves}><Icono n="sparkles" /> Sugerida</span>}</div></div>
              <span className="tpl-card__order" title="Orden de aparición">#{i + 1}</span>
              <div className="tpl-card__actions">
                <button type="button" className="tpl-icon-btn tpl-icon-btn--view" title="Previsualizar" aria-label="Previsualizar" onClick={() => verPl(x.id)}><Icono n="eye" /></button>
                <button type="button" className="tpl-icon-btn tpl-icon-btn--edit" title="Editar" aria-label="Editar" onClick={() => editar(x.id)}><Icono n="pencil" /></button>
                <button type="button" className="tpl-icon-btn tpl-icon-btn--delete" title="Eliminar" aria-label="Eliminar" onClick={() => void eliminar(x)}><Icono n="trash-2" /></button></div>
            </div>))}</div>}
      </section>
      <Modal abierto={!!prev} onCerrar={() => setPrev(null)} titulo={prev?.nombre || 'Previsualizar'} icono="eye" tamano="xl" acento="#4f46e5"
        pie={<><Boton variante="soft" icono="stamp" onClick={() => datos && void probar(cuerpo.current, datos.cfg)}>Probar el sellado</Boton><Boton variante="ghost" onClick={() => setPrev(null)}>Cerrar</Boton></>}>
        <article className="tplg-papel tplg-papel--grande dls-host" ref={cuerpo} dangerouslySetInnerHTML={{ __html: htmlPrev }} />
      </Modal>
    </div>
  );
}
