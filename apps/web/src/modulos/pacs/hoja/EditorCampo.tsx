import { useState } from 'react';
import { cambiarUnidad, numeroInforme, textoDeCampo, volumenCampo, type CampoPacs, type UnidadPacs } from '@ecovita/shared';
import { clasesBoton } from '@/kit';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

/**
 * inf-2 (plan §A3): la ventanita para llenar un campo. Lista: una opción por botón y «Escribir otro…» si se permite.
 * Número y medida 3D: el valor (acepta coma o punto) y la unidad (al cambiar mm ↔ cm se convierte lo escrito), con el
 * rango de referencia y el volumen a la vista. Enter guarda y pasa al siguiente campo; Escape vuelve al texto.
 */
interface P { campo: CampoPacs; onCambiar: (c: CampoPacs) => void; onListo: (siguiente: boolean) => void }
const leerNum = (t: string) => { const v = Number.parseFloat(t.replace(',', '.')); return Number.isFinite(v) ? v : null; };
const ENTRADA = 'h-9 w-20 text-right tabular-nums pointer-coarse:min-h-12';

function Unidades({ c, onCambiar }: { c: Extract<CampoPacs, { t: 'numero' | 'medida3d' }>; onCambiar: P['onCambiar'] }) {
  if (c.u.length < 2) return <span className="text-sm text-muted-foreground">{c.un}</span>;
  return (
    <div role="radiogroup" aria-label="Unidad" className="flex gap-1">
      {c.u.map((u) => <button key={u} type="button" role="radio" aria-checked={c.un === u} className={cn(clasesBoton(c.un === u ? 'primary' : 'ghost', 'sm'), 'min-w-10')}
        onClick={() => onCambiar(cambiarUnidad(c, u as UnidadPacs))}>{u}</button>)}
    </div>
  );
}

export function EditorCampo({ campo: c, onCambiar, onListo }: P) {
  const [otro, setOtro] = useState('');
  const tecla = (e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); onListo(true); } else if (e.key === 'Escape') { e.preventDefault(); onListo(false); } };
  const rango = (c.t === 'numero' || c.t === 'medida3d') && c.r ? `Referencia: ${numeroInforme(c.r.min)}–${numeroInforme(c.r.max)} ${c.r.u}` : null;
  return (
    <div className="grid gap-2 text-sm" onKeyDown={tecla}>
      {c.et && <b className="text-foreground">{c.et}</b>}
      {c.t === 'lista' && (
        <div role="listbox" aria-label={c.et ?? 'Opciones'} className="grid gap-1">
          {c.op.map((o) => <button key={o} type="button" role="option" aria-selected={c.v === o} className={cn(clasesBoton(c.v === o ? 'soft' : 'ghost', 'sm'), 'justify-start')}
            onClick={() => { onCambiar({ ...c, v: o }); onListo(true); }}>{o}</button>)}
          {c.libre && <Input value={otro} placeholder="Escribir otro…" aria-label="Escribir otra opción" className="h-9 pointer-coarse:min-h-12" maxLength={120}
            onChange={(e) => setOtro(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && otro.trim()) { e.stopPropagation(); e.preventDefault(); onCambiar({ ...c, v: otro.trim() }); onListo(true); } }} />}
        </div>
      )}
      {c.t === 'numero' && (
        <div className="flex flex-wrap items-center gap-2">
          <Input key={c.un} autoFocus inputMode="decimal" aria-label={c.et ?? 'Valor'} className={ENTRADA} defaultValue={c.v ?? ''} onChange={(e) => onCambiar({ ...c, v: leerNum(e.target.value) })} />
          <Unidades c={c} onCambiar={onCambiar} />
        </div>
      )}
      {c.t === 'medida3d' && (
        <div className="flex flex-wrap items-center gap-2">
          {c.v.map((x, i) => <span key={i} className="inline-flex items-center gap-2">{i > 0 && '×'}
            <Input key={`${i}-${c.un}`} autoFocus={i === 0} inputMode="decimal" aria-label={['Largo', 'Ancho', 'Profundidad'][i]} className={ENTRADA} defaultValue={x ?? ''}
              onChange={(e) => { const v = [...c.v] as typeof c.v; v[i] = leerNum(e.target.value); onCambiar({ ...c, v }); }} /></span>)}
          <Unidades c={c} onCambiar={onCambiar} />
          {c.vol && <span className="basis-full text-muted-foreground">Volumen: {volumenCampo(c) === null ? '—' : `${numeroInforme(volumenCampo(c) as number)} ml`}</span>}
        </div>
      )}
      {c.t === 'texto' && <Input autoFocus aria-label={c.et ?? 'Texto'} maxLength={c.max} defaultValue={c.v ?? ''} className="h-9 pointer-coarse:min-h-12" onChange={(e) => onCambiar({ ...c, v: e.target.value || null })} />}
      {rango && <span className="text-xs text-muted-foreground">{rango}</span>}
      {c.ay && <span className="text-xs text-muted-foreground">{c.ay}</span>}
      <span className="text-xs text-muted-foreground">Queda: <b className="text-foreground">{textoDeCampo(c)}</b> · Enter siguiente · Esc volver</span>
    </div>
  );
}
