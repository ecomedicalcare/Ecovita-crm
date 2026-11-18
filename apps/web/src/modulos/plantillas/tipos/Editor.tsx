import { useRef } from 'react';
import { Alternar, Boton, Icono, Interruptor, confirmar } from '@/kit';
import { PALETA, type Borrador } from '../useBorrador';

/**
 * Editor de una plantilla (cfgImplEd del CRM): nombre y emoji (propias), color con paleta, selector libre y código,
 * aviso de contraste, símbolo y título del PDF, texto con atajos (Título:, • Línea, ___ Espacio) y el conteo de fichas;
 * Duplicar, «El de siempre» y Eliminar (solo las propias; se borra al guardar).
 */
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
  if (!p) return <div className="pl-ed" />;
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
    <div className="pl-ed" style={{ ['--k' as string]: p.color }} aria-live="polite">
      <header className="pl-ed__cab">
        <span className="pl-ed__sym">{p.simbolo}</span>
        <div><b>{p.nombre || 'Nueva plantilla'}</b>
          <small>{sis ? 'Del sistema: solo su color, símbolo y título' : propia ? `Plantilla propia · va en ${p.ambito === 'ordenes' ? 'Órdenes y referimientos' : 'Recetas'}` : `Tipo del sistema · su texto y color se pueden cambiar · ${p.ambito === 'ordenes' ? 'Órdenes' : 'Recetas'}`}</small></div>
        {!sis && <Interruptor etiqueta="Activa" checked={p.activo} onChange={(e) => b.editar({ activo: e.target.checked })} title="Apagada, sus fichas no aparecen al emitir" />}
      </header>
      {propia && <>
        <div className="pl-fila">
          <label className="ck-field pl-crece"><span className="ck-lbl">Nombre de la pestaña</span>
            <input className="ck-input" maxLength={60} value={p.nombre} placeholder="Ej: Cardiología" autoFocus={!p.nombre} onChange={(e) => b.editar({ nombre: e.target.value })} /></label>
          <label className="ck-field pl-emo"><span className="ck-lbl">Emoji</span>
            <input className="ck-input" maxLength={4} value={p.icono} onChange={(e) => b.editar({ icono: e.target.value })} /></label>
        </div>
        <div className="ck-field"><span className="ck-lbl">Va en <em className="pl-nota">la pantalla donde se emite y se lista</em></span>
          <Alternar etiqueta="Va en" valor={p.ambito} onCambiar={(v) => b.editar({ ambito: v as 'recetas' | 'ordenes' })}
            opciones={[{ valor: 'recetas', etiqueta: 'Recetas', icono: 'pill' }, { valor: 'ordenes', etiqueta: 'Órdenes y referimientos', icono: 'clipboard-list' }]} /></div>
        <div className="pl-emos" role="group" aria-label="Emojis">{EMOJIS.map((e) => <button key={e} type="button" className={p.icono === e ? 'is-on' : ''} aria-pressed={p.icono === e} onClick={() => b.editar({ icono: e })}>{e}</button>)}</div>
      </>}
      <div className="ck-field"><span className="ck-lbl">Color del documento <em className="pl-nota">pinta el PDF: título, símbolo, viñetas y la franja</em></span>
        <div className="pl-colores" role="group" aria-label="Color">
          {PALETA.map((c) => <button key={c} type="button" className={`pl-col${p.color === c ? ' is-on' : ''}`} style={{ ['--c' as string]: c }} aria-label={`Color ${c}`} aria-pressed={p.color === c} onClick={() => b.editar({ color: c })} />)}
          <label className="pl-col pl-col--libre" title="Otro color" style={{ ['--c' as string]: p.color }}><input type="color" value={p.color} onChange={(e) => b.editar({ color: e.target.value.toLowerCase() })} /><Icono n="plus" /></label>
          <input className="ck-input pl-hex" maxLength={7} defaultValue={p.color} key={`${p.uid}${p.color}`} aria-label="Código del color"
            onBlur={(e) => { let v = e.target.value.trim(); if (v && v[0] !== '#') v = `#${v}`; if (HEX.test(v)) b.editar({ color: v.toLowerCase() }); else e.target.value = p.color; }} />
        </div>
        {contraste(p.color) < 3 && <small className="pl-warn"><Icono n="triangle-alert" /> Color muy claro: el título en blanco del PDF casi no se leerá. Elige uno más oscuro.</small>}
      </div>
      <div className="pl-fila">
        <label className="ck-field pl-symf"><span className="ck-lbl">Símbolo</span>
          <input className="ck-input" maxLength={3} value={p.simbolo} placeholder="Lx" onChange={(e) => b.editar({ simbolo: e.target.value.trim() })} /></label>
        <label className="ck-field pl-crece"><span className="ck-lbl">Título en el PDF</span>
          <input className="ck-input" maxLength={80} value={p.titulo} placeholder="Orden de Laboratorio" onChange={(e) => b.editar({ titulo: e.target.value })} /></label>
      </div>
      {sis ? <p className="pl-hint">{p.clave === 'receta' ? 'La receta se llena con medicamentos, no con un texto fijo.' : 'La indicación general se escribe libre en cada paciente.'}</p> : (
        <div className="ck-field"><span className="ck-lbl">Texto de la plantilla <em className="pl-nota">{nf} ficha{nf === 1 ? '' : 's'} para tocar</em></span>
          <div className="pl-tb">
            <Boton variante="soft" tamano="sm" icono="type" onClick={() => insertar('\nNUEVA SECCIÓN:')}>Título:</Boton>
            <Boton variante="soft" tamano="sm" onClick={() => insertar('\n- ')}>• Línea</Boton>
            <Boton variante="soft" tamano="sm" onClick={() => insertar(' ___________')}>___ Espacio</Boton>
            <span>Cada línea con «-» es una ficha. Una línea que termina en «:» es un título.</span>
          </div>
          <textarea ref={ta} className="ck-textarea pl-txt scroll-sutil" rows={9} maxLength={4000} value={p.texto} placeholder={'ESTUDIOS:\n- Hemograma completo\n- Glicemia en ayunas'}
            onChange={(e) => b.editar({ texto: e.target.value })} />
        </div>)}
      <div className="pl-acc">
        {!sis && <Boton variante="ghost" tamano="sm" icono="copy" onClick={b.duplicar}>Duplicar</Boton>}
        {p.def && <Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={b.deSiempre}>El de siempre</Boton>}
        {propia && <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void eliminar()}>Eliminar</Boton>}
      </div>
    </div>
  );
}
