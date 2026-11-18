import { useEffect, useRef, useState } from 'react';
import { Boton, Icono, toast } from '@/kit';
import { enviar } from '../api';
import { Editor, type EditorRef } from './Editor';
import { hojaHtml, quieta } from './hoja';
import { DEFAULT_HTML, TAGS, slugDe, type CfgPl, type PlCompleta } from './tipos';

/** Crear / editar plantilla (tplForm): datos, lectura guiada (descripción, palabras clave, puntos como fichas, exigir lectura), tags, editor y vista en vivo. */
export interface Previa { contenido: string; nombre: string; desc: string; puntos: string[] }
export function Formulario({ p, cfg, cerrar, guardado, previsualizar }: { p: PlCompleta | null; cfg: CfgPl; cerrar: () => void; guardado: () => void; previsualizar: (o: Previa) => void }) {
  const [nombre, setNombre] = useState(p?.nombre ?? ''), [slug, setSlug] = useState(p?.slug ?? ''), [manual, setManual] = useState(!!p?.slug), [orden, setOrden] = useState(p?.orden ?? 0);
  const [desc, setDesc] = useState(p?.descripcion ?? ''), [claves, setClaves] = useState(p?.claves ?? ''), [puntos, setPuntos] = useState<string[]>(p?.puntos ?? []), [nuevo, setNuevo] = useState('');
  const [lect, setLect] = useState(!!p?.lectura), [guardando, setGuardando] = useState(false), [tick, setTick] = useState(0);
  const ed = useRef<EditorRef>(null), vivo = useRef<HTMLElement>(null), t = useRef(0);
  const previa = (): Previa => ({ contenido: ed.current?.html() ?? '', nombre: nombre || 'Nombre del documento', desc: desc.trim(), puntos });
  useEffect(() => { // vista previa en vivo con paciente de ejemplo (180 ms después de escribir), sin saltar al principio
    window.clearTimeout(t.current);
    t.current = window.setTimeout(() => { const el = vivo.current; if (!el) return; const y = el.scrollTop; el.innerHTML = hojaHtml(cfg, previa()); quieta(el, cfg); el.scrollTop = y; }, 180);
  }, [tick, nombre, desc, puntos]); // eslint-disable-line react-hooks/exhaustive-deps
  const agregar = () => { const x = nuevo.trim(); if (!x) return document.getElementById('tplPuntoNuevo')?.focus(); if (puntos.length >= 8) return; setPuntos([...puntos, x.slice(0, 200)]); setNuevo(''); };
  const guardar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const html = ed.current?.html() ?? '';
    if (!nombre.trim() || !slug.trim()) return toast('warn', 'Nombre e identificador son requeridos.');
    if (!/^[a-z0-9_-]{2,80}$/.test(slug)) return toast('warn', 'El identificador solo puede tener letras minúsculas, números, guion bajo (_) y guion (-).');
    if (!html) return toast('warn', 'El contenido no puede estar vacío.');
    setGuardando(true);
    try { toast('ok', (await enviar<{ msg: string }>('guardar_plantilla', { id: p?.id ?? '', nombre, slug, orden, descripcion: desc, palabras_clave: claves, puntos, requiere_lectura: lect ? 1 : 0, contenido_html: html })).msg); guardado(); }
    catch (e) { toast('error', (e as Error).message); } finally { setGuardando(false); }
  };
  const nP = puntos.length;
  return (
    <div className="tpl-editor-wrap ck-card">
      <div className="tpl-editor-header"><span><Icono n={p ? 'pencil' : 'plus'} /> {p ? `Editar: ${p.nombre}` : 'Nueva plantilla'}</span>
        <Boton variante="ghost" tamano="sm" icono="x" onClick={cerrar}>Cancelar</Boton></div>
      <div className="tpl-editor-body tplg-lay">
        <form onSubmit={(e) => void guardar(e)}>
          <div className="dlpl-meta">
            <label className="ck-field"><span className="ck-label">Nombre visible <b className="dlpl-req">*</b></span><input className="ck-input" required maxLength={120} placeholder="Ej: Consentimiento Informado General" value={nombre}
              onChange={(e) => { setNombre(e.target.value); if (!manual) setSlug(slugDe(e.target.value)); }} /></label>
            <label className="ck-field"><span className="ck-label">Slug (identificador único) <b className="dlpl-req">*</b></span><input className="ck-input" required maxLength={80} placeholder="Ej: consentimiento_informado" value={slug}
              title="Solo letras minúsculas, números y guión bajo" onChange={(e) => { setSlug(e.target.value); setManual(!!e.target.value); }} /></label>
            <label className="ck-field dlpl-orden"><span className="ck-label">Orden</span><input type="number" className="ck-input" min={0} max={999} value={orden} onChange={(e) => setOrden(Number(e.target.value) || 0)} /></label>
          </div>
          <fieldset className="tplg-guia"><legend><Icono n="book-open" /> Lectura guiada <small>(modo paciente y asistente)</small></legend>
            <div className="tplg-guia__grid">
              <label className="ck-field"><span className="ck-label">Descripción corta <small>(sale bajo el título y en el asistente)</small></span><input className="ck-input" maxLength={255} placeholder="Ej: Para procedimientos con sedación" value={desc} onChange={(e) => setDesc(e.target.value)} /></label>
              <label className="ck-field"><span className="ck-label">Palabras clave <small>(separadas por coma: el asistente sugiere esta plantilla)</small></span><input className="ck-input" maxLength={255} placeholder="Ej: endoscopia, colonoscopia, sedación" value={claves} onChange={(e) => setClaves(e.target.value)} /></label>
              <div className="ck-field tplg-guia__puntos"><span className="ck-label">Puntos que el paciente confirma <small>(máximo 8: salen como casillas en el modo paciente y quedan escritos en el PDF)</small></span>
                <ol className="tplg-chips" aria-label="Puntos a confirmar">{puntos.map((x, i) => <li key={`${i}-${x}`} className="tplg-chip"><span className="tplg-chip__n">{i + 1}</span><span className="tplg-chip__t">{x}</span>
                  <button type="button" title="Subir" aria-label="Subir" disabled={!i} onClick={() => { const a = [...puntos]; [a[i - 1], a[i]] = [a[i]!, a[i - 1]!]; setPuntos(a); }}><Icono n="arrow-up" /></button>
                  <button type="button" title="Quitar" aria-label="Quitar" onClick={() => setPuntos(puntos.filter((_, j) => j !== i))}><Icono n="x" /></button></li>)}</ol>
                <div className="tplg-chip-add"><input type="text" id="tplPuntoNuevo" className="ck-input" maxLength={200} placeholder="Escribe un punto y pulsa Enter" aria-label="Nuevo punto a confirmar" disabled={nP >= 8}
                  value={nuevo} onChange={(e) => setNuevo(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); agregar(); } }} />
                  <Boton variante="ghost" icono="plus" onClick={agregar} disabled={nP >= 8}>Punto a confirmar</Boton></div>
                <span className="tplg-guia__n" aria-live="polite">{nP ? `${nP} punto${nP === 1 ? '' : 's'}` : 'Sin puntos: el paciente solo lee y firma'}</span></div>
              <label className="tplg-sw"><input type="checkbox" checked={lect} onChange={(e) => setLect(e.target.checked)} /><span className="tplg-sw__t" aria-hidden="true" />
                <span><b>Exigir leer hasta el final</b><small>En el modo paciente, «Ya lo leí» se activa al llegar al final del texto.</small></span></label>
            </div></fieldset>
          <p className="dlpl-tags-t"><Icono n="tag" /> Tags disponibles (clic para insertar en el editor):</p>
          <div className="tpl-tags">{TAGS.map(([tag, l]) => <button type="button" key={tag} className="tpl-tag" title={`Insertar ${tag}`} onClick={() => ed.current?.insertar(tag)}>{l}</button>)}</div>
          <div className="ck-field"><span className="ck-label">Contenido HTML del documento</span>
            <Editor ref={ed} inicial={p?.html ?? DEFAULT_HTML} alCambiar={() => setTick((n) => n + 1)} />
            <p className="tpl-quill-help"><Icono n="lightbulb" /> <span>Escribe cada sección con el estilo <strong>Título</strong> y numérala (<span className="tpl-bar-demo">1. Identificación</span>, <span className="tpl-bar-demo">2. Procedimiento</span>…): los títulos <strong>numerados</strong> reciben solos la barra de color.</span></p></div>
          <div className="dlpl-acts"><Boton variante="ghost" icono="eye" onClick={() => previsualizar(previa())}>Previsualizar</Boton>
            <Boton variante="primary" type="submit" icono="save" ocupado={guardando} disabled={guardando}>Guardar Plantilla</Boton><Boton variante="ghost" onClick={cerrar}>Cancelar</Boton></div>
        </form>
        <aside className="tplg-vivo" aria-label="Vista previa en vivo"><div className="tplg-vivo__bar"><span><Icono n="eye" /> Vista previa · paciente de ejemplo</span>
          <button type="button" className="tplg-vivo__btn" title="Ver en grande y probar el sellado" aria-label="Ver en grande" onClick={() => previsualizar(previa())}><Icono n="maximize" /></button></div>
          <article className="tplg-papel dls-host" ref={vivo} aria-live="off" /></aside>
      </div>
    </div>
  );
}
