import { useEffect, useRef, useState } from 'react';
import { Apilado, Boton, CampoArea, Icono, MiniMedidor, Modal } from '@/kit';
import { cn } from '@/lib/utils';
import { NOTA } from '../tesoreria/clases';
import { escuchar } from '@/lib/dictado';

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
      <div className="grid justify-items-center gap-4" aria-live="polite">
        <div className="relative aspect-3/4 w-full max-w-60 overflow-hidden rounded-lg border-2 border-primary/45 bg-primary/6">
          {pdf ? <div className="absolute inset-0 grid place-content-center justify-items-center gap-1 font-extrabold text-primary dark:text-primary-claro [&>svg]:size-12"><Icono n="file-text" /><span>PDF</span></div>
            : miniatura && <img src={miniatura} alt="" className="size-full object-cover" />}
          <span className="absolute inset-x-0 top-0 h-0.75 bg-primary gx-halo animable:animate-gx-barrer" aria-hidden="true" />
        </div>
        <ol className="m-0 grid w-full max-w-80 list-none gap-2 p-0">{pasos.map(([k, ic, t], i) => <li key={k} className={cn('flex items-center gap-2 text-sm', i === idx ? 'font-bold text-foreground' : 'text-muted-foreground')}>
          <Icono n={i < idx ? 'circle-check' : ic} className={cn(i < idx && 'text-ok-texto', i === idx && 'text-primary animable:animate-gx-latir dark:text-primary-claro')} /> {t}{k === 'ocr' && i === idx && avance > 0 && avance < 100 ? ` · preparando ${avance}%` : ''}</li>)}</ol>
        <MiniMedidor valor={idx + 1} total={pasos.length} className="flex w-full max-w-80 items-center gap-2 text-2xs text-muted-foreground" />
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
      <div className="grid justify-items-center gap-4 py-2 text-center" aria-live="polite">
        <button type="button" className="relative grid size-24 cursor-pointer place-items-center rounded-full border-0 gx-boton-vivo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&>svg]:relative [&>svg]:size-8" aria-label="Terminar de dictar" onClick={listo}>
          {[false, true].map((tarde) => <span key={String(tarde)} aria-hidden="true" className={cn('absolute inset-0 rounded-full border-2 border-primary opacity-0', estado === 'escucha' && 'animable:animate-gx-onda', tarde && 'gx-retraso')} />)}<Icono n="mic" /></button>
        <p className="m-0 font-extrabold">{estado === 'escucha' ? 'Te escucho…' : estado === 'error' ? error : texto ? 'Entendido' : 'No se escuchó nada.'}</p>
        <p className="m-0 min-h-10 max-w-120 text-muted-foreground">{texto || 'Di el monto, en qué fue y cómo pagaste.'}</p>
        <p className={NOTA}>Ej.: «Pagué 2,300 de luz con la tarjeta del banco» · «Almuerzo del personal 850 en efectivo»</p>
      </div>
    </Modal>
  );
}

export function ModalTexto({ onListo, onCerrar }: { onListo: (t: string) => void; onCerrar: () => void }) {
  const [t, setT] = useState('');
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Escribe el gasto" icono="keyboard" onSubmit={(e) => { e.preventDefault(); if (t.trim().length >= 3) onListo(t.trim()); }}
      pie={<><Boton variante="ghost" icono="x" onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="sparkles" disabled={t.trim().length < 3} onClick={() => onListo(t.trim())}>Entender</Boton></>}>
      <Apilado>
        {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
        <CampoArea etiqueta="Una línea basta" rows={3} maxLength={600} contador="cerca" autoFocus value={t} placeholder="Ej.: 1,250 de papelería en Office Depot, pagado con tarjeta" onChange={(e) => setT(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && t.trim().length >= 3) { e.preventDefault(); onListo(t.trim()); } }} />
        <p className={NOTA}>Consejo: el micrófono de tu teclado también sirve para dictar aquí.</p>
      </Apilado>
    </Modal>
  );
}
