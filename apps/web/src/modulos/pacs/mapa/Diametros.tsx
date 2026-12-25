import { CRITERIOS_DIAMETRO_TXT, PUNTOS_DIAMETRO, diametroAb, mayorDiametro, type PuntoDiametro } from '@ecovita/shared';
import { Campo } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import type { Mapa } from './useMapa';

/**
 * map-5 · paso «Diámetros» del abdomen (decisión de Carlos del 22-dic-2026): aorta proximal, media y distal e ilíacas
 * comunes, en cm, anteroposterior y transverso. El sistema toma el mayor y propone normal, ectasia o aneurisma (SVS
 * 2018); lo no medido no entra al informe.
 */
const TONO = { normal: 'ok', ectasia: 'aviso', aneurisma: 'peligro' } as const;

export function PasoDiametros({ mp }: { mp: Mapa }) {
  const diam = mp.datos.diam ?? {};
  const poner = (k: PuntoDiametro, c: 'ap' | 'tr', v: string) =>
    mp.cambiar((d) => ({ ...d, diam: { ...d.diam, [k]: { ...d.diam?.[k], [c]: v === '' ? null : Number(v) } } }));
  return (
    <div className="grid gap-4">
      <p className="m-0 text-sm text-muted-foreground">Diámetro externo en cm, de pared a pared. Es opcional: lo que no midas no sale en el informe.</p>
      {PUNTOS_DIAMETRO.map((p) => {
        const r = diametroAb(p.vaso, mayorDiametro(diam[p.k]));
        return (
          <fieldset key={p.k} className="m-0 grid gap-2 rounded-lg border border-border p-4">
            <legend className="flex w-full items-center gap-2 px-1 text-sm font-semibold">
              {p.t}{r && <Insignia tono={TONO[r.grado]} className="ml-auto">{r.grado === 'normal' ? 'Normal' : r.texto}</Insignia>}
            </legend>
            <div className="grid gap-4 sm:grid-cols-2">
              {(['ap', 'tr'] as const).map((c) => (
                <Campo key={c} etiqueta={c === 'ap' ? 'Anteroposterior (cm)' : 'Transverso (cm)'} type="number" inputMode="decimal" min={0} max={15} step="any"
                  disabled={!mp.editable} value={diam[p.k]?.[c] ?? ''} onChange={(e) => poner(p.k, c, e.target.value)} />
              ))}
            </div>
          </fieldset>
        );
      })}
      <Aviso tono="info" icono="calculator" titulo="Cómo propone el sistema">{CRITERIOS_DIAMETRO_TXT}. El grado lo decide el médico.</Aviso>
    </div>
  );
}
