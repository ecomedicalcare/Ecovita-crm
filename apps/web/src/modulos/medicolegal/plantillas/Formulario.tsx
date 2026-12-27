import { useEffect, useRef, useState } from 'react';
import { Boton, BotonIcono, Icono, Interruptor, Tarjeta, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { ROTULO } from '../clases';
import { enviar } from '../api';
import { Editor, type EditorRef } from './Editor';
import { hojaHtml, quieta } from './hoja';
import { DEFAULT_HTML, TAGS, slugDe, type CfgPl, type PlCompleta } from './tipos';
import { SELLO } from '../firma/clases';

/** Crear / editar plantilla (tplForm): datos, lectura guiada (descripción, palabras clave, puntos como fichas, exigir lectura), tags, editor y vista en vivo. */
/** Muestra de un título numerado con su barra de color, en la ayuda del editor. */
const DEMO = 'border-l-4 border-sky-400 pl-1 font-semibold text-foreground';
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
    <Tarjeta como="section" libre clase="flex flex-col gap-4 p-4">
      <div className="flex items-center justify-between gap-2"><h3 className="m-0 flex min-w-0 items-center gap-2 truncate text-base font-bold [&>svg]:size-4 [&>svg]:text-primary"><Icono n={p ? 'pencil' : 'plus'} /> {p ? `Editar: ${p.nombre}` : 'Nueva plantilla'}</h3>
        <Boton variante="ghost" tamano="sm" icono="x" onClick={cerrar}>Cancelar</Boton></div>
      <div className="grid items-start gap-6 xl:grid-cols-form-vivo-dl">
        <form className="flex min-w-0 flex-col gap-4" onSubmit={(e) => void guardar(e)}>
          <div className="grid items-end gap-4 sm:grid-cols-meta-dl">
            <label className="ck-field"><span className="ck-label">Nombre visible <b className="text-destructive-texto">*</b></span><input className="ck-input" required maxLength={120} placeholder="Ej: Consentimiento Informado General" value={nombre}
              onChange={(e) => { setNombre(e.target.value); if (!manual) setSlug(slugDe(e.target.value)); }} /></label>
            <label className="ck-field"><span className="ck-label">Slug (identificador único) <b className="text-destructive-texto">*</b></span><input className="ck-input" required maxLength={80} placeholder="Ej: consentimiento_informado" value={slug}
              title="Solo letras minúsculas, números y guión bajo" onChange={(e) => { setSlug(e.target.value); setManual(!!e.target.value); }} /></label>
            <label className="ck-field w-20"><span className="ck-label">Orden</span><input type="number" className="ck-input" min={0} max={999} value={orden} onChange={(e) => setOrden(Number(e.target.value) || 0)} /></label>
          </div>
          <fieldset className="m-0 flex flex-col gap-4 rounded-lg border border-primary/28 bg-primary/4 p-4 [&_label_small]:font-medium [&_label_small]:text-muted-foreground"><legend className="flex items-center gap-2 px-2 text-sm font-extrabold [&>svg]:size-4 [&>svg]:text-primary"><Icono n="book-open" /> Lectura guiada <small className="font-medium text-muted-foreground">(modo paciente y asistente)</small></legend>
            <div className="grid items-start gap-4 md:grid-cols-2">
              <label className="ck-field"><span className="ck-label">Descripción corta <small>(sale bajo el título y en el asistente)</small></span><input className="ck-input" maxLength={255} placeholder="Ej: Para procedimientos con sedación" value={desc} onChange={(e) => setDesc(e.target.value)} /></label>
              <label className="ck-field"><span className="ck-label">Palabras clave <small>(separadas por coma: el asistente sugiere esta plantilla)</small></span><input className="ck-input" maxLength={255} placeholder="Ej: endoscopia, colonoscopia, sedación" value={claves} onChange={(e) => setClaves(e.target.value)} /></label>
              <div className="ck-field md:col-span-2"><span className="ck-label">Puntos que el paciente confirma <small>(máximo 8: salen como casillas en el modo paciente y quedan escritos en el PDF)</small></span>
                <ol className="m-0 flex list-none flex-col gap-2 p-0 empty:hidden" aria-label="Puntos a confirmar">{puntos.map((x, i) => <li key={`${i}-${x}`} className="flex items-center gap-2 rounded-lg border border-ok/28 bg-card p-2 animable:animate-in animable:fade-in [&_button]:grid [&_button]:size-8 [&_button]:flex-none [&_button]:place-items-center [&_button]:rounded-md [&_button]:text-muted-foreground [&_button:hover:not(:disabled)]:bg-primary/10 [&_button:hover:not(:disabled)]:text-primary [&_button:disabled]:opacity-35 [&_svg]:size-4"><span className="grid size-6 flex-none place-items-center rounded-full bg-ok text-xs font-extrabold text-white">{i + 1}</span><span className="min-w-0 flex-1 text-sm break-words">{x}</span>
                  <button type="button" title="Subir" aria-label="Subir" disabled={!i} onClick={() => { const a = [...puntos]; [a[i - 1], a[i]] = [a[i]!, a[i - 1]!]; setPuntos(a); }}><Icono n="arrow-up" /></button>
                  <button type="button" title="Quitar" aria-label="Quitar" onClick={() => setPuntos(puntos.filter((_, j) => j !== i))}><Icono n="x" /></button></li>)}</ol>
                <div className="flex flex-wrap gap-2 [&>input]:min-w-0 [&>input]:flex-1 [&>input]:basis-56"><input type="text" id="tplPuntoNuevo" className="ck-input" maxLength={200} placeholder="Escribe un punto y pulsa Enter" aria-label="Nuevo punto a confirmar" disabled={nP >= 8}
                  value={nuevo} onChange={(e) => setNuevo(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); agregar(); } }} />
                  <Boton variante="ghost" icono="plus" onClick={agregar} disabled={nP >= 8}>Punto a confirmar</Boton></div>
                <span className="mt-1 block text-xs font-semibold text-ok-texto" aria-live="polite">{nP ? `${nP} punto${nP === 1 ? '' : 's'}` : 'Sin puntos: el paciente solo lee y firma'}</span></div>
              <div className="md:col-span-2"><Interruptor checked={lect} onChange={(e) => setLect(e.target.checked)}
                etiqueta={<span className="flex flex-col text-sm"><b>Exigir leer hasta el final</b><small className="text-xs text-muted-foreground">En el modo paciente, «Ya lo leí» se activa al llegar al final del texto.</small></span>} /></div>
            </div></fieldset>
          <p className="m-0 flex items-center gap-2 text-xs font-semibold text-muted-foreground [&>svg]:size-3.5"><Icono n="tag" /> Tags disponibles (clic para insertar en el editor):</p>
          <div className="flex flex-wrap gap-2">{TAGS.map(([tag, l]) => <button type="button" key={tag} className="min-h-8 rounded-full border border-primary/25 bg-primary/8 px-3 font-mono text-xs font-semibold text-primary dark:text-primary-claro hover:bg-primary/15" title={`Insertar ${tag}`} onClick={() => ed.current?.insertar(tag)}>{l}</button>)}</div>
          <div className="ck-field"><span className="ck-label">Contenido HTML del documento</span>
            <Editor ref={ed} inicial={p?.html ?? DEFAULT_HTML} alCambiar={() => setTick((n) => n + 1)} />
            <p className="m-0 mt-2 flex items-start gap-2 text-xs text-muted-foreground [&>svg]:mt-0.5 [&>svg]:size-3.5 [&>svg]:flex-none [&>svg]:text-aviso-texto"><Icono n="lightbulb" /> <span>Escribe cada sección con el estilo <strong>Título</strong> y numérala (<span className={DEMO}>1. Identificación</span>, <span className={DEMO}>2. Procedimiento</span>…): los títulos <strong>numerados</strong> reciben solos la barra de color.</span></p></div>
          <div className="flex flex-wrap items-center gap-2"><Boton variante="ghost" icono="eye" onClick={() => previsualizar(previa())}>Previsualizar</Boton>
            <Boton variante="primary" type="submit" icono="save" ocupado={guardando} disabled={guardando}>Guardar Plantilla</Boton><Boton variante="ghost" onClick={cerrar}>Cancelar</Boton></div>
        </form>
        <aside className="flex min-w-0 flex-col gap-2 xl:sticky xl:top-4 xl:max-h-vivo-dl" aria-label="Vista previa en vivo"><div className={cn(ROTULO, 'flex items-center justify-between gap-2 [&>span]:flex [&>span]:items-center [&>span]:gap-1 [&_svg]:size-3.5')}><span><Icono n="eye" /> Vista previa · paciente de ejemplo</span>
          <BotonIcono icono="maximize" etiqueta="Ver en grande y probar el sellado" onClick={() => previsualizar(previa())} /></div>
          <article className={`hoja-dl-papel hoja-dl-firmas dls-host ${SELLO}`} ref={vivo} aria-live="off" /></aside>
      </div>
    </Tarjeta>
  );
}
