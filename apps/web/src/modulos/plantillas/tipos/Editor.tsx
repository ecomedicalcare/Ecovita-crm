import { useRef } from 'react';
import { Alternar, Boton, Icono, Interruptor, confirmar } from '@/kit';
import { PALETA, type Borrador } from '../useBorrador';
import { Campo } from '@/kit';
import { cn } from '@/lib/utils';
import { AVISO, FILA, NOTA, PISTA, conK } from '../clases';

/**
 * Editor de una plantilla (cfgImplEd del CRM): nombre y emoji (propias), color con paleta, selector libre y código,
 * aviso de contraste, símbolo y título del PDF, texto con atajos (Título:, • Línea, ___ Espacio) y el conteo de fichas;
 * Duplicar, «El de siempre» y Eliminar (solo las propias; se borra al guardar).
 */
const ED = 'flex flex-col gap-4';
const GRUPO = 'flex min-w-0 flex-col gap-2';
const ROTULO = 'text-xs font-bold tracking-wide';
const EMOJI = 'size-10 cursor-pointer rounded-md border text-lg transition active:scale-95';
const COLOR = 'size-8 cursor-pointer rounded-full border-2 border-card bg-k p-0 shadow-xs ring-1 ring-border transition';
/** Entrada de texto suelta (el código del color y el texto con atajos, que necesitan su ref o su onBlur). */
const ENTRADA = 'min-h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground outline-none hover:border-primary/40 focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20';
const EMOJIS = ['📋', '🧪', '📷', '🩻', '🩺', '🛏️', '🥗', '💊', '❤️', '🧠', '🦷', '👁️', '🦴', '🤰', '👶', '💉', '🫁', '🩸'];
const HEX = /^#[0-9a-f]{6}$/i;
/** Contraste del texto blanco sobre el color (WCAG): bajo 3 el título blanco del PDF casi no se lee. */
export function contraste(hex: string) {
  if (!HEX.test(hex)) return 21;
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 1.05 / (0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]! + 0.05);
}
/** Fichas = líneas del texto que no son títulos (las que se tocan al emitir). */
export const fichas = (t: string) => t.split('\n').map((l) => l.trim()).filter((l) => !l.endsWith(':')).map((l) => l.replace(/^[-•*]\s*/, '').trim()).filter(Boolean);

export function EditorTipo({ b }: { b: Borrador }) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const p = b.actual;
  if (!p) return <div className={ED} />;
  const sis = p.tipo === 'sistema', propia = p.tipo === 'propia', nf = fichas(p.texto).length;
  const insertar = (txt: string) => {
    const el = ta.current;
    if (!el) return;
    const a = el.selectionStart, z = el.selectionEnd, v = el.value.slice(0, a) + txt + el.value.slice(z);
    b.editar({ texto: v.slice(0, 4000) });
    requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = a + txt.length; });
  };
  const eliminar = async () => {
    const r = await confirmar({ title: '¿Eliminar plantilla?', html: `<b>${(p.nombre || 'esta plantilla').replace(/</g, '&lt;')}</b><br><small>Se borra al pulsar «Guardar». Los documentos ya emitidos no cambian.</small>`,
      icon: 'warning', confirmButtonText: 'Eliminar', confirmButtonColor: '#dc2626' });
    if (r.isConfirmed) b.borrar();
  };
  return (
    <div className={ED} style={conK(p.color)} aria-live="polite">
      <header className="flex items-center gap-4 border-b border-border pb-4 [&>div]:flex [&>div]:min-w-0 [&>div]:flex-1 [&>div]:flex-col [&_small]:text-xs [&_small]:text-muted-foreground">
        <span className="grid h-12 min-w-12 place-items-center rounded-lg bg-k px-1 font-receta text-xl leading-none font-extrabold text-white italic shadow-md">{p.simbolo}</span>
        <div><b>{p.nombre || 'Nueva plantilla'}</b>
          <small>{sis ? 'Del sistema: solo su color, símbolo y título' : propia ? `Plantilla propia · va en ${p.ambito === 'ordenes' ? 'Órdenes y referimientos' : 'Recetas'}` : `Tipo del sistema · su texto y color se pueden cambiar · ${p.ambito === 'ordenes' ? 'Órdenes' : 'Recetas'}`}</small></div>
        {!sis && <Interruptor etiqueta="Activa" checked={p.activo} onChange={(e) => b.editar({ activo: e.target.checked })} title="Apagada, sus fichas no aparecen al emitir" />}
      </header>
      {propia && <>
        <div className={FILA}>
          <Campo className="flex-1 basis-48" etiqueta="Nombre de la pestaña" maxLength={60} value={p.nombre} placeholder="Ej: Cardiología" autoFocus={!p.nombre} onChange={(e) => b.editar({ nombre: e.target.value })} />
          <Campo className="w-20 flex-none" etiqueta="Emoji" maxLength={4} value={p.icono} onChange={(e) => b.editar({ icono: e.target.value })} />
        </div>
        <div className={GRUPO}><span className={ROTULO}>Va en <em className={NOTA}>la pantalla donde se emite y se lista</em></span>
          <Alternar etiqueta="Va en" valor={p.ambito} onCambiar={(v) => b.editar({ ambito: v as 'recetas' | 'ordenes' })}
            opciones={[{ valor: 'recetas', etiqueta: 'Recetas', icono: 'pill' }, { valor: 'ordenes', etiqueta: 'Órdenes y referimientos', icono: 'clipboard-list' }]} /></div>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Emojis">{EMOJIS.map((e) => <button key={e} type="button" className={cn(EMOJI, p.icono === e ? 'border-k bg-k/12' : 'border-border bg-card')} aria-pressed={p.icono === e} onClick={() => b.editar({ icono: e })}>{e}</button>)}</div>
      </>}
      <div className={GRUPO}><span className={ROTULO}>Color del documento <em className={NOTA}>pinta el PDF: título, símbolo, viñetas y la franja</em></span>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Color">
          {PALETA.map((c) => <button key={c} type="button" className={cn(COLOR, p.color === c && 'scale-110 shadow-md ring-2 ring-k')} style={conK(c)} aria-label={`Color ${c}`} aria-pressed={p.color === c} onClick={() => b.editar({ color: c })} />)}
          <label className={cn(COLOR, 'relative grid place-items-center overflow-hidden text-white [&>svg]:pointer-events-none [&>svg]:size-4')} title="Otro color" style={conK(p.color)}><input className="absolute inset-0 size-full cursor-pointer opacity-0" type="color" value={p.color} onChange={(e) => b.editar({ color: e.target.value.toLowerCase() })} /><Icono n="plus" /></label>
          <input className={cn(ENTRADA, 'w-24 font-mono')} maxLength={7} defaultValue={p.color} key={`${p.uid}${p.color}`} aria-label="Código del color"
            onBlur={(e) => { let v = e.target.value.trim(); if (v && v[0] !== '#') v = `#${v}`; if (HEX.test(v)) b.editar({ color: v.toLowerCase() }); else e.target.value = p.color; }} />
        </div>
        {contraste(p.color) < 3 && <small className={AVISO}><Icono n="triangle-alert" /> Color muy claro: el título en blanco del PDF casi no se leerá. Elige uno más oscuro.</small>}
      </div>
      <div className={FILA}>
        <Campo className="w-24 flex-none" etiqueta="Símbolo" maxLength={3} value={p.simbolo} placeholder="Lx" onChange={(e) => b.editar({ simbolo: e.target.value.trim() })} />
        <Campo className="flex-1 basis-48" etiqueta="Título en el PDF" maxLength={80} value={p.titulo} placeholder="Orden de Laboratorio" onChange={(e) => b.editar({ titulo: e.target.value })} />
      </div>
      {sis ? <p className={PISTA}>{p.clave === 'receta' ? 'La receta se llena con medicamentos, no con un texto fijo.' : 'La indicación general se escribe libre en cada paciente.'}</p> : (
        <div className={GRUPO}><span className={ROTULO}>Texto de la plantilla <em className={NOTA}>{nf} ficha{nf === 1 ? '' : 's'} para tocar</em></span>
          <div className="flex flex-wrap items-center gap-2 [&>span]:flex-1 [&>span]:basis-56 [&>span]:text-xs [&>span]:text-muted-foreground">
            <Boton variante="soft" tamano="sm" icono="type" onClick={() => insertar('\nNUEVA SECCIÓN:')}>Título:</Boton>
            <Boton variante="soft" tamano="sm" onClick={() => insertar('\n- ')}>• Línea</Boton>
            <Boton variante="soft" tamano="sm" onClick={() => insertar(' ___________')}>___ Espacio</Boton>
            <span>Cada línea con «-» es una ficha. Una línea que termina en «:» es un título.</span>
          </div>
          <textarea ref={ta} className={cn(ENTRADA, 'scroll-sutil min-h-44 resize-y py-2 font-mono leading-normal')} rows={9} maxLength={4000} value={p.texto} placeholder={'ESTUDIOS:\n- Hemograma completo\n- Glicemia en ayunas'}
            onChange={(e) => b.editar({ texto: e.target.value })} />
        </div>)}
      <div className="flex flex-wrap gap-2 border-t border-border pt-4">
        {!sis && <Boton variante="ghost" tamano="sm" icono="copy" onClick={b.duplicar}>Duplicar</Boton>}
        {p.def && <Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={b.deSiempre}>El de siempre</Boton>}
        {propia && <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void eliminar()}>Eliminar</Boton>}
      </div>
    </div>
  );
}
