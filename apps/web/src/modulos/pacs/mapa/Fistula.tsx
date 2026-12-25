import { ESTADO_PUNTO_FAV, PUNTOS_FAV, accesoFav, nombreLado, puntoFav, type LadoFav, type MedidaFav, type PuntoFav } from '@ecovita/shared';
import type { ReactNode } from 'react';
import { Alternar, Campo } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import type { Mapa } from './useMapa';

/**
 * map-4 · paso «Fístula» de un lado (decisión de Carlos del 22-dic-2026: paso propio y criterios KDOQI 2019). Cada
 * punto lleva diámetro, diámetro con torniquete y profundidad (las arterias, solo el diámetro); el sistema dice qué
 * punto cumple y propone el acceso más distal posible. Lo no medido no entra al informe.
 */
const TONO = { apto: 'ok', profunda: 'aviso', pequena: 'peligro', sin_medir: 'neutro' } as const;
type Clave = keyof MedidaFav;
/** Alternar con su rótulo visible (la etiqueta del kit es para el lector de pantalla). */
const conRotulo = (t: string, x: ReactNode) => <div className="grid gap-2"><span className="text-sm font-semibold">{t}</span>{x}</div>;
const ETQ: Record<Clave, string> = { d: 'Diámetro (mm)', dt: 'Con torniquete (mm)', prof: 'Profundidad (mm)' };

export function PasoFav({ mp }: { mp: Mapa }) {
  const lado = mp.paso.lado === 'I' ? 'I' : 'D', l: LadoFav = mp.datos.fav?.[lado] ?? { puntos: {} };
  const poner = (c: Partial<LadoFav>) => mp.cambiar((d) => ({ ...d, fav: { ...d.fav, [lado]: { ...l, ...c } } }));
  const medir = (k: PuntoFav, c: Clave, v: string) => poner({ puntos: { ...l.puntos, [k]: { ...l.puntos[k], [c]: v === '' ? null : Number(v) } } });
  const a = accesoFav(l);
  const punto = (k: PuntoFav, t: string, vena: boolean) => {
    const e = puntoFav(k, l.puntos[k]);
    return (
      <fieldset key={k} className="m-0 grid gap-2 rounded-lg border border-border p-4">
        <legend className="flex w-full items-center gap-2 px-1 text-sm font-semibold">
          {t}{e !== 'sin_medir' && <Insignia tono={TONO[e]} className="ml-auto">{ESTADO_PUNTO_FAV[e]}</Insignia>}
        </legend>
        <div className="grid gap-4 sm:grid-cols-3">
          {(vena ? (['d', 'dt', 'prof'] as Clave[]) : (['d'] as Clave[])).map((c) => (
            <Campo key={c} etiqueta={ETQ[c]} type="number" inputMode="decimal" min={0} max={30} step="any" disabled={!mp.editable}
              value={l.puntos[k]?.[c] ?? ''} onChange={(ev) => medir(k, c, ev.target.value)} />
          ))}
        </div>
      </fieldset>
    );
  };
  return (
    <div className="grid gap-6">
      <div className="grid items-end gap-4 sm:grid-cols-2">
        {conRotulo('Brazo dominante', <Alternar etiqueta="Brazo dominante" valor={mp.datos.dominante ?? ''} onCambiar={(v) => mp.cambiar((d) => ({ ...d, dominante: v as 'D' | 'I' }))}
          opciones={[{ valor: 'D', etiqueta: 'Derecho' }, { valor: 'I', etiqueta: 'Izquierdo' }]} />)}
        <p className="m-0 self-center text-sm text-muted-foreground">Se prefiere el brazo no dominante y lo más distal.</p>
      </div>
      <div className="grid gap-2">
        <h3 className="m-0 text-sm font-semibold">Venas · {nombreLado(mp.datos.region, lado).toLowerCase()}</h3>
        <div className="grid gap-4">{PUNTOS_FAV.filter((p) => p.vaso === 'vena').map((p) => punto(p.k, p.t, true))}</div>
      </div>
      <div className="grid gap-2">
        <h3 className="m-0 text-sm font-semibold">Arterias</h3>
        <div className="grid gap-4">{PUNTOS_FAV.filter((p) => p.vaso === 'arteria').map((p) => punto(p.k, p.t, false))}</div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {conRotulo('Hiperemia reactiva de la radial', <Alternar etiqueta="Hiperemia reactiva de la radial" valor={l.hiperemia ?? ''} onCambiar={(v) => poner({ hiperemia: v as 'si' | 'no' })}
          opciones={[{ valor: 'si', etiqueta: 'Presente' }, { valor: 'no', etiqueta: 'Ausente' }]} />)}
        {conRotulo('Prueba de Allen', <Alternar etiqueta="Prueba de Allen" valor={l.allen ?? ''} onCambiar={(v) => poner({ allen: v as 'normal' | 'anormal' })}
          opciones={[{ valor: 'normal', etiqueta: 'Normal' }, { valor: 'anormal', etiqueta: 'Anormal' }]} />)}
      </div>
      {a ? <Aviso tono={a.grado === 'ninguno' ? 'aviso' : 'ok'} icono="calculator" titulo={`El sistema propone: ${a.texto}`}>{a.criterio}. El acceso lo decide el médico.</Aviso>
        : <p className="m-0 text-sm text-muted-foreground">Mide al menos un punto para que el sistema proponga el acceso.</p>}
    </div>
  );
}
