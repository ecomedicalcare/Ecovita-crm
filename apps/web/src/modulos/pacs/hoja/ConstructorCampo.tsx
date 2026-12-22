import { useState } from 'react';
import { CLAVES_DATO, LISTA_UNIDADES, TIPOS_CAMPO, UNIDADES_PACS, cambiarTipo, campoSchema, type CampoPacs, type ClaveDato, type TipoCampoPacs, type UnidadPacs } from '@ecovita/shared';
import { Interruptor, clasesBoton } from '@/kit';
import { Campo, Seleccion } from '@/components/ecognia/Campos';
import { cn } from '@/lib/utils';

/**
 * inf-3 (plan-informe-pacs §B, Carlos 21-dic-2026): el constructor del campo elegido en una plantilla. Tipo, etiqueta,
 * ayuda y si es obligatorio; en una lista, sus opciones, la de por defecto y si se puede escribir otra; en un número o
 * una medida, las unidades permitidas (mm y cm…), la inicial, los decimales y el rango de referencia. Cada cambio se
 * valida con el mismo esquema que la API: si algo no cuadra se dice qué y el campo de la hoja no cambia.
 */
interface P { campo: CampoPacs; onCambiar: (c: CampoPacs) => void; onQuitar: () => void; onListo: () => void }
const AYUDA = 'text-xs text-muted-foreground';
const FICHA = 'inline-flex min-h-9 min-w-10 items-center justify-center rounded-full border border-border px-3 text-xs font-semibold text-muted-foreground aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-foreground pointer-coarse:min-h-12';
const numero = (t: string) => { const v = Number.parseFloat(t.replace(',', '.')); return Number.isFinite(v) ? v : null; };

export function ConstructorCampo({ campo, onCambiar, onQuitar, onListo }: P) {
  const [c, setC] = useState(campo), [error, setError] = useState('');
  const poner = (n: CampoPacs) => {
    setC(n);
    const r = campoSchema.safeParse(n);
    if (r.success) { setError(''); onCambiar(r.data); } else setError(r.error.issues[0]?.message ?? 'Revisa el campo');
  };
  const base = (o: { et?: string; ay?: string; ob?: boolean }) => poner({ ...c, ...o } as CampoPacs);
  return (
    <div className="grid max-h-96 w-72 gap-4 overflow-y-auto text-sm" onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); onListo(); } }}>
      <Seleccion etiqueta="Tipo de campo" valor={c.t} onCambiar={(t) => poner(cambiarTipo(c, t as TipoCampoPacs))}
        opciones={(Object.keys(TIPOS_CAMPO) as TipoCampoPacs[]).map((t) => ({ valor: t, etiqueta: TIPOS_CAMPO[t] }))} />
      {c.t !== 'dato' && <Campo etiqueta="Nombre del campo" ayuda="Se ve en el índice y en el aviso antes de firmar." maxLength={60} value={c.et ?? ''}
        placeholder="Ej.: Lóbulo derecho" onChange={(e) => base({ et: e.target.value || undefined })} />}
      {c.t === 'lista' && <Lista c={c} poner={poner} />}
      {(c.t === 'numero' || c.t === 'medida3d') && <Unidades c={c} poner={poner} />}
      {c.t === 'texto' && <Campo etiqueta="Largo máximo" type="number" min={1} max={200} value={c.max} onChange={(e) => poner({ ...c, max: Math.max(1, Math.min(200, Number(e.target.value) || 1)) })} />}
      {c.t === 'dato' && <Seleccion etiqueta="Dato del estudio" valor={c.k} ayuda="Se llena solo al redactar el informe."
        onCambiar={(k) => poner({ ...c, k: k as ClaveDato })} opciones={(Object.keys(CLAVES_DATO) as ClaveDato[]).map((k) => ({ valor: k, etiqueta: CLAVES_DATO[k] }))} />}
      {c.t !== 'dato' && <>
        <Campo etiqueta="Ayuda al llenarlo" maxLength={120} value={c.ay ?? ''} placeholder="Opcional" onChange={(e) => base({ ay: e.target.value || undefined })} />
        <Interruptor etiqueta="Obligatorio antes de firmar" checked={!!c.ob} onChange={(e) => base({ ob: e.target.checked || undefined })} />
      </>}
      {error && <p role="alert" className="m-0 text-xs text-destructive-texto">{error}</p>}
      <div className="sticky bottom-0 flex flex-wrap justify-between gap-2 border-t border-border bg-popover pt-2">
        <button type="button" className={clasesBoton('danger-ghost', 'sm')} onClick={onQuitar}>Quitar campo</button>
        <button type="button" className={clasesBoton('primary', 'sm')} onClick={onListo}>Listo</button>
      </div>
    </div>
  );
}

function Lista({ c, poner }: { c: Extract<CampoPacs, { t: 'lista' }>; poner: (n: CampoPacs) => void }) {
  const cambiar = (op: string[], d = c.d) => { const dd = d !== null && d < op.length ? d : op.length ? 0 : null; poner({ ...c, op, d: dd, v: dd === null ? null : op[dd] ?? null }); };
  return (
    <fieldset className="m-0 grid gap-2 border-0 p-0">
      <legend className="mb-2 text-xs font-bold tracking-wide">Opciones <span className="font-normal text-muted-foreground">· marca la que va por defecto</span></legend>
      {c.op.map((o, i) => (
        <div key={i} className="flex items-center gap-2">
          <input type="radio" name={`def-${c.id}`} aria-label={`Por defecto: ${o || 'opción ' + (i + 1)}`} checked={c.d === i} onChange={() => cambiar(c.op, i)} className="size-4 accent-primary" />
          <input value={o} maxLength={60} aria-label={`Opción ${i + 1}`} onChange={(e) => cambiar(c.op.map((x, j) => (j === i ? e.target.value : x)))}
            className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none pointer-coarse:min-h-12" />
          <button type="button" aria-label={`Quitar la opción ${o}`} disabled={c.op.length < 2} className={clasesBoton('ghost', 'sm')} onClick={() => cambiar(c.op.filter((_, j) => j !== i), c.d === i ? 0 : c.d !== null && c.d > i ? c.d - 1 : c.d)}>×</button>
        </div>
      ))}
      <button type="button" disabled={c.op.length >= 30} className={cn(clasesBoton('ghost', 'sm'), 'justify-self-start')} onClick={() => cambiar([...c.op, `opción ${c.op.length + 1}`])}>＋ Agregar opción</button>
      <Interruptor etiqueta="Permitir «Escribir otro…»" checked={c.libre} onChange={(e) => poner({ ...c, libre: e.target.checked })} />
    </fieldset>
  );
}

function Unidades({ c, poner }: { c: Extract<CampoPacs, { t: 'numero' | 'medida3d' }>; poner: (n: CampoPacs) => void }) {
  const mag = UNIDADES_PACS[c.un].magnitud, familia = LISTA_UNIDADES.filter((u) => UNIDADES_PACS[u].magnitud === mag);
  const alternar = (u: UnidadPacs) => {
    const sigue = c.u.includes(u) ? c.u.filter((x) => x !== u) : [...c.u, u];
    if (!sigue.length) return;
    poner({ ...c, u: sigue, un: sigue.includes(c.un) ? c.un : (sigue[0] as UnidadPacs) });
  };
  const magnitud = (u: UnidadPacs) => { const fam = LISTA_UNIDADES.filter((x) => UNIDADES_PACS[x].magnitud === UNIDADES_PACS[u].magnitud); poner({ ...c, u: fam.slice(0, 6), un: u, r: undefined, v: c.t === 'numero' ? null : [null, null, null] } as CampoPacs); };
  return (
    <div className="grid gap-4">
      <Seleccion etiqueta="Unidad inicial" valor={c.un} ayuda="Al llenar se puede pasar a otra permitida (convierte el número)."
        onCambiar={(u) => (familia.includes(u as UnidadPacs) ? poner({ ...c, un: u as UnidadPacs, u: c.u.includes(u as UnidadPacs) ? c.u : [...c.u, u as UnidadPacs] }) : magnitud(u as UnidadPacs))}
        opciones={LISTA_UNIDADES.map((u) => ({ valor: u, etiqueta: u }))} />
      {familia.length > 1 && (
        <div className="grid gap-2"><span className="text-xs font-bold tracking-wide">Unidades permitidas</span>
          <div className="flex flex-wrap gap-2">{familia.map((u) => <button key={u} type="button" aria-pressed={c.u.includes(u)} className={FICHA} onClick={() => alternar(u)}>{u}</button>)}</div></div>
      )}
      <div className="grid grid-cols-3 gap-2">
        <Campo etiqueta="Mín." inputMode="decimal" defaultValue={c.r?.min ?? ''} onChange={(e) => { const v = numero(e.target.value); poner({ ...c, r: v === null ? undefined : { min: v, max: c.r?.max ?? v, u: c.r?.u ?? c.un } }); }} />
        <Campo etiqueta="Máx." inputMode="decimal" defaultValue={c.r?.max ?? ''} onChange={(e) => { const v = numero(e.target.value); poner({ ...c, r: v === null ? undefined : { min: c.r?.min ?? v, max: v, u: c.r?.u ?? c.un } }); }} />
        <Campo etiqueta="Decimales" type="number" min={0} max={3} value={c.dec ?? 2} onChange={(e) => poner({ ...c, dec: Math.max(0, Math.min(3, Number(e.target.value) || 0)) })} />
      </div>
      <small className={AYUDA}>Rango de referencia en {c.r?.u ?? c.un} (opcional): fuera de él, el valor se marca en rojo.</small>
      {c.t === 'medida3d' && <Interruptor etiqueta="Calcular el volumen (× 0,523, en ml)" checked={c.vol} onChange={(e) => poner({ ...c, vol: e.target.checked })} />}
    </div>
  );
}
