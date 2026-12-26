import { PRIORIDADES_PACS, PRIORIDAD_PACS, VIGENCIAS_IMAGENES_PACS } from '@ecovita/shared';
import { Alternar, Icono, Interruptor, Tarjeta } from '@/kit';
import { CampoArea } from '@/components/ecognia/Campos';
import { cn } from '@/lib/utils';
import { SECCION, SECCION_T } from '../comun/clases';
import { Numero } from '../informe/Numero';
import type { FormNuevo, Poner } from './estado';
import { Chip } from '@/components/ecognia/Chips';

/**
 * 3 · Prioridad y notas: prioridad con Alternar (Urgente y STAT marcan «urgente»), notas del técnico y vigencia de las
 * imágenes. Decisión 5 de twm-pacs-b: con Urgente o STAT el interruptor «Marcar como URGENTE» se oculta (ya lo es).
 */
export function PasoPrioridad({ f, poner }: { f: FormNuevo; poner: Poner }) {
  return (
    <Tarjeta libre clase={SECCION}>
      <h2 className={SECCION_T}><Numero n={3} /> Prioridad y notas</h2>
      <div className="grid gap-2">
        <span className="text-xs font-bold tracking-wide">Prioridad</span>
        <Alternar etiqueta="Prioridad" valor={f.prioridad} className="justify-self-start"
          onCambiar={(v) => { const p = v as FormNuevo['prioridad']; poner({ prioridad: p, urgente: p !== 'normal' ? true : f.urgente }); }}
          opciones={PRIORIDADES_PACS.map((v) => ({ valor: v, etiqueta: PRIORIDAD_PACS[v].l, icono: PRIORIDAD_PACS[v].ico }))} />
      </div>
      {f.prioridad === 'normal' && <div className={cn('rounded-lg border border-dashed border-border p-4 transition-colors', f.urgente && 'border-destructive/45 bg-destructive/5')}>
        <Interruptor checked={f.urgente} onChange={(e) => poner({ urgente: e.target.checked })}
          etiqueta={<span>Marcar como <b>URGENTE</b> (aparece primero en la lista y avisa por correo a la administración)</span>} />
      </div>}
      <CampoArea etiqueta="Notas del técnico" rows={2} placeholder="Preparación del paciente, observaciones técnicas previas…" value={f.notas} onChange={(e) => poner({ notas: e.target.value })} />
      <div className="grid gap-2">
        <span className="text-xs font-bold tracking-wide">Vigencia de las imágenes</span>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Vigencia de las imágenes">
          {VIGENCIAS_IMAGENES_PACS.map((o) => <Chip key={o.l} role="radio" aria-checked={f.vigencia === o.v} seleccionado={f.vigencia === o.v} className="pointer-coarse:h-12"
            onClick={() => poner({ vigencia: o.v })}>{o.l}</Chip>)}
        </div>
        <span className="flex items-center gap-2 text-xs text-muted-foreground"><Icono n="info" className="size-3.5" /> Al vencer, las imágenes se eliminan automáticamente (el informe se conserva).</span>
      </div>
    </Tarjeta>
  );
}
