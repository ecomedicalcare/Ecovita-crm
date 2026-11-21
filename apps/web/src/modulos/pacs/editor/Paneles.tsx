import { useState } from 'react';
import { Alternar, Boton, Interruptor, Modal } from '@/kit';
import { ESPACIOS, INTERLINEADOS, type Quill } from '@/lib/quill';

/**
 * Paneles del editor (pacsQuillPanelCuadro y pacsQuillPanelEspaciado del CRM): «Insertar cuadro» (filas, columnas,
 * ancho, posición, bordes y fila de encabezado; recuerda lo último elegido) e «Interlineado y espaciado» del párrafo.
 */
export interface Rango { index: number; length: number }
interface P { q: Quill; r: Rango; onCerrar: () => void }
const CLAVE = 'pacsQxCuadro';
interface Pref { filas: number; cols: number; ancho: string; pos: string; bordes: string; enc: boolean }
const DEF: Pref = { filas: 3, cols: 3, ancho: '100', pos: 'izq', bordes: 'si', enc: false };
const leerPref = (): Pref => { try { return { ...DEF, ...JSON.parse(localStorage.getItem(CLAVE) || '{}') }; } catch { return DEF; } };
const lim = (v: number, a: number, b: number) => Math.max(a, Math.min(b, Math.trunc(v) || a));
/** Fichas del kit (.ck-chips) para elegir un valor; clic en la elegida = quitar (si se permite). */
function Fichas({ valor, opciones, onCambiar, etiqueta }: { valor: string; opciones: [string, string][]; onCambiar: (v: string) => void; etiqueta: string }) {
  return <div className="ck-chips" role="group" aria-label={etiqueta}>{opciones.map(([v, t]) =>
    <button key={v} type="button" className={`ck-chip${valor === v ? ' is-active' : ''}`} aria-pressed={valor === v} onClick={() => onCambiar(v)}>{t}</button>)}</div>;
}

export function PanelCuadro({ q, r, onCerrar }: P) {
  const [p, setP] = useState<Pref>(leerPref), cambia = (o: Partial<Pref>) => setP((x) => ({ ...x, ...o }));
  const insertar = () => {
    try { localStorage.setItem(CLAVE, JSON.stringify(p)); } catch { /* sin almacenamiento */ }
    const borde = p.bordes === 'si' ? 'border:1px solid #333;' : 'border:1px dashed #cbd5e1;';
    const margen = p.pos === 'centro' ? 'margin:0 auto;' : p.pos === 'der' ? 'margin-left:auto;margin-right:0;' : '';
    const ancho = p.ancho === 'auto' ? '' : `width:${p.ancho}%;`;
    const celda = (enc: boolean) => `<td style="${borde}padding:4px 6px;vertical-align:top${enc ? ';background-color:#f1f5f9' : ''}">${enc ? '<strong><br></strong>' : '<br>'}</td>`;
    const filas = Array.from({ length: p.filas }, (_, i) => `<tr>${Array.from({ length: p.cols }, () => celda(p.enc && i === 0)).join('')}</tr>`).join('');
    q.setSelection(r.index, 0, 'silent');
    q.clipboard.dangerouslyPasteHTML(r.index, `<table style="${ancho}border-collapse:collapse;${margen}"><tbody>${filas}</tbody></table><p><br></p>`, 'user');
    onCerrar();
  };
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Insertar cuadro" icono="table" tamano="sm" pie={<><Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton><Boton icono="plus" onClick={insertar}>Insertar</Boton></>}>
      <div className="px-qx-form">
        <label className="ck-field"><span className="ck-lbl">Filas</span><input className="ck-input" type="number" min={1} max={20} value={p.filas} onChange={(e) => cambia({ filas: lim(+e.target.value, 1, 20) })} /></label>
        <label className="ck-field"><span className="ck-lbl">Columnas</span><input className="ck-input" type="number" min={1} max={10} value={p.cols} onChange={(e) => cambia({ cols: lim(+e.target.value, 1, 10) })} /></label>
        <div className="ck-field px-qx-ancho"><span className="ck-lbl">Ancho</span><Fichas etiqueta="Ancho del cuadro" valor={p.ancho} onCambiar={(v) => cambia({ ancho: v })}
          opciones={[['100', '100 %'], ['75', '75 %'], ['50', '50 %'], ['auto', 'Auto']]} /></div>
        <div className="ck-field"><span className="ck-lbl">Posición</span><Alternar etiqueta="Posición del cuadro" valor={p.pos} onCambiar={(v) => cambia({ pos: v })}
          opciones={[{ valor: 'izq', etiqueta: 'Izquierda' }, { valor: 'centro', etiqueta: 'Centro' }, { valor: 'der', etiqueta: 'Derecha' }]} /></div>
        <div className="ck-field"><span className="ck-lbl">Bordes</span><Alternar etiqueta="Bordes" valor={p.bordes} onCambiar={(v) => cambia({ bordes: v })}
          opciones={[{ valor: 'si', etiqueta: 'Con bordes' }, { valor: 'no', etiqueta: 'Sin bordes' }]} /></div>
        <Interruptor etiqueta="Primera fila como encabezado" checked={p.enc} onChange={(e) => cambia({ enc: e.target.checked })} />
      </div>
    </Modal>
  );
}

const coma = (v: string) => (v.includes('.') ? v : `${v}.0`).replace('.', ',');
const pt = (v: string) => (v === '0pt' ? '0' : v.replace('pt', ' pt'));
export function PanelEspaciado({ q, r, onCerrar }: P) {
  const fmt = q.getFormat(r.index, r.length), val = (k: string) => (typeof fmt[k] === 'string' ? (fmt[k] as string) : '');
  const [v, setV] = useState({ interlineado: val('interlineado'), 'espacio-antes': val('espacio-antes'), 'espacio-despues': val('espacio-despues') });
  const poner = (f: keyof typeof v, x: string) => {
    const nuevo = v[f] === x ? '' : x; // clic otra vez = quitar
    q.setSelection(r.index, r.length, 'silent'); q.formatLine(r.index, Math.max(r.length, 1), f, nuevo || null, 'user'); setV((o) => ({ ...o, [f]: nuevo }));
  };
  const quitar = () => { q.formatLine(r.index, Math.max(r.length, 1), { interlineado: null, 'espacio-antes': null, 'espacio-despues': null }, 'user'); setV({ interlineado: '', 'espacio-antes': '', 'espacio-despues': '' }); };
  const grupo = (t: string, f: keyof typeof v, vals: string[], et: (x: string) => string) => (
    <div className="ck-field"><span className="ck-lbl">{t}</span><Fichas etiqueta={t} valor={v[f]} onCambiar={(x) => poner(f, x)} opciones={vals.map((x) => [x, et(x)])} /></div>);
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Interlineado y espaciado" icono="move-vertical" tamano="sm" pie={<><Boton variante="ghost" icono="eraser" onClick={quitar}>Quitar</Boton><Boton onClick={onCerrar}>Listo</Boton></>}>
      <div className="px-qx-form px-qx-form--1">
        {grupo('Interlineado', 'interlineado', INTERLINEADOS, coma)}
        {grupo('Espacio antes del párrafo', 'espacio-antes', ESPACIOS, pt)}
        {grupo('Espacio después del párrafo', 'espacio-despues', ESPACIOS, pt)}
      </div>
    </Modal>
  );
}
