import { useEffect, useState } from 'react';
import type { ItemCat } from '@ecovita/shared';
import { codigoItm } from '@ecovita/shared';
import { Alternar, Boton, Modal, toast } from '@/kit';

/** Menú ⋯ › «Cambiar código…» (pedirCodigo de item.js): el número nuevo y si intercambia o corre a los del medio. */
interface Props { it: ItemCat | null; max: number; modo0: 'intercambiar' | 'correr'; onCerrar: () => void; cambiar: (d: Record<string, unknown>) => Promise<void> }

export function ModalCodigo({ it, max, modo0, onCerrar, cambiar }: Props) {
  const [num, setNum] = useState(''), [modo, setModo] = useState(modo0), [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (it) { setNum(String(it.numero || 1)); setModo(modo0); } }, [it, modo0]);
  const n = Number(num) || 0, ok = n >= 1 && n <= max;
  const ir = async () => {
    if (!it || !ok) { toast('warn', `Escribe un número del 1 al ${max}.`); return; }
    if (n === it.numero) { toast('info', 'Ese ya es su código.'); return; }
    setOcupado(true);
    try { await cambiar({ id: it.id, numero: n, modo }); onCerrar(); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={!!it} onCerrar={onCerrar} tamano="sm" icono="list-ordered" titulo="Cambiar código" onSubmit={(e) => { e.preventDefault(); void ir(); }}
      subtitulo={it ? `«${it.nombre}» es ${it.codigo}. Escribe el número que quieres darle (1 a ${max}).` : undefined}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton type="submit" variante="primary" icono="check" ocupado={ocupado} disabled={!ok}>Cambiar</Boton></>}>
      <div className="ck-apilado">
        <div className="ck-field"><label className="ck-label" htmlFor="itNumCod">Número</label>
          <input id="itNumCod" className="ck-input" type="number" min={1} max={max} value={num} onChange={(e) => setNum(e.target.value)} data-autofocus />
          <span className="ck-hint">Quedará como <b>{codigoItm(ok ? n : it?.numero ?? 1)}</b></span></div>
        <Alternar etiqueta="Qué pasa con el que tenía ese número" valor={modo} onCambiar={(v) => setModo(v as typeof modo)}
          opciones={[{ valor: 'intercambiar', etiqueta: 'Intercambiar', icono: 'arrow-right-left' }, { valor: 'correr', etiqueta: 'Correr', icono: 'arrow-down-up' }]} />
        <p className="ck-hint">{modo === 'intercambiar' ? `El que tenía ese número se queda con ${it?.codigo ?? ''}.` : 'Los del medio se corren un lugar.'}</p>
      </div>
    </Modal>
  );
}
