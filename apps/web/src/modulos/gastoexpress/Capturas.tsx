import { useEffect, useRef, useState } from 'react';
import { Boton, Icono, Modal } from '@/kit';
import { escuchar } from './captura';

/**
 * Las tres capas de captura del CRM: el escaneo (pasos subir → leer → clasificar con su barra), el dictado (orbe que
 * escucha y muestra lo entendido) y escribir una línea. Cada una se puede cancelar.
 */
export type PasoEscaneo = 'subir' | 'leer' | 'ocr' | 'clasificar';
const PASOS: [PasoEscaneo, string, string][] = [['subir', 'upload', 'Subiendo la foto'], ['leer', 'scan-text', 'Leyendo el comprobante'], ['ocr', 'smartphone', 'Leyendo en tu teléfono'], ['clasificar', 'tags', 'Buscando el concepto']];

export function CapaEscaneo({ paso, miniatura, pdf, avance, onCancelar }: { paso: PasoEscaneo; miniatura: string | null; pdf: boolean; avance: number; onCancelar: () => void }) {
  const pasos = PASOS.filter(([k]) => (k !== 'ocr' || paso === 'ocr') && (miniatura || pdf || k === 'clasificar')), idx = pasos.findIndex(([k]) => k === paso);
  return (
    <Modal abierto onCerrar={onCancelar} titulo={miniatura || pdf ? 'Leyendo el comprobante' : 'Entendiendo el gasto'} icono="scan-line" pie={<Boton variante="ghost" icono="x" onClick={onCancelar}>Cancelar</Boton>}>
      <div className="gx-scan" aria-live="polite">
        <div className="gx-scan__marco">
          {pdf ? <div className="gx-scan__pdf"><Icono n="file-text" /><span>PDF</span></div> : miniatura && <img src={miniatura} alt="" />}
          <span className="gx-scan__linea" aria-hidden="true" />
        </div>
        <ol className="gx-pasos">{pasos.map(([k, ic, t], i) => <li key={k} className={i < idx ? 'is-ok' : i === idx ? 'is-ahora' : ''}><Icono n={i < idx ? 'circle-check' : ic} /> {t}{k === 'ocr' && i === idx && avance > 0 && avance < 100 ? ` · preparando ${avance}%` : ''}</li>)}</ol>
        <div className="gx-progreso" aria-hidden="true"><i style={{ width: `${Math.round(((idx + 1) / pasos.length) * 100)}%` }} /></div>
      </div>
    </Modal>
  );
}

export function ModalVoz({ onListo, onCerrar }: { onListo: (t: string) => void; onCerrar: () => void }) {
  const [texto, setTexto] = useState(''), [estado, setEstado] = useState<'escucha' | 'fin' | 'error'>('escucha'), [error, setError] = useState('');
  const ctl = useRef<ReturnType<typeof escuchar> | null>(null), ultimo = useRef('');
  useEffect(() => {
    ctl.current = escuchar((t) => { ultimo.current = t; setTexto(t); }, (e) => { if (e) { setError(e); setEstado('error'); } else setEstado('fin'); });
    return () => ctl.current?.cancelar();
  }, []);
  useEffect(() => { if (estado === 'fin' && ultimo.current.trim().length >= 3) onListo(ultimo.current.trim()); }, [estado]); // eslint-disable-line react-hooks/exhaustive-deps
  const listo = () => { if (estado === 'escucha') ctl.current?.parar(); else if (texto.trim().length >= 3) onListo(texto.trim()); };
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Dictar el gasto" icono="mic"
      pie={<><Boton variante="ghost" icono="x" onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="check" disabled={estado === 'error' || (estado === 'fin' && texto.trim().length < 3)} onClick={listo}>Listo</Boton></>}>
      <div className="gx-voz" aria-live="polite">
        <button type="button" className={`gx-orbe${estado === 'escucha' ? ' is-vivo' : ''}`} aria-label="Terminar de dictar" onClick={listo}><span aria-hidden="true" /><span aria-hidden="true" /><Icono n="mic" /></button>
        <p className="gx-voz__estado">{estado === 'escucha' ? 'Te escucho…' : estado === 'error' ? error : texto ? 'Entendido' : 'No se escuchó nada.'}</p>
        <p className="gx-voz__texto">{texto || 'Di el monto, en qué fue y cómo pagaste.'}</p>
        <p className="ck-hint">Ej.: «Pagué 2,300 de luz con la tarjeta del banco» · «Almuerzo del personal 850 en efectivo»</p>
      </div>
    </Modal>
  );
}

export function ModalTexto({ onListo, onCerrar }: { onListo: (t: string) => void; onCerrar: () => void }) {
  const [t, setT] = useState('');
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Escribe el gasto" icono="keyboard" onSubmit={(e) => { e.preventDefault(); if (t.trim().length >= 3) onListo(t.trim()); }}
      pie={<><Boton variante="ghost" icono="x" onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="sparkles" disabled={t.trim().length < 3} onClick={() => onListo(t.trim())}>Entender</Boton></>}>
      <label className="ck-field"><span className="ck-lbl">Una línea basta</span>
        {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
        <textarea className="ck-textarea" rows={3} maxLength={600} autoFocus value={t} placeholder="Ej.: 1,250 de papelería en Office Depot, pagado con tarjeta" onChange={(e) => setT(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && t.trim().length >= 3) { e.preventDefault(); onListo(t.trim()); } }} /></label>
      <p className="ck-hint">Consejo: el micrófono de tu teclado también sirve para dictar aquí.</p>
    </Modal>
  );
}
