import { ESTADO_MAPA, hallazgoRelevante, itbDeLado, nombreLado, propuestaHallazgo, segmentoMapa, type DatosMapa } from '@ecovita/shared';
import { Boton, Campo, CampoArea } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import type { Mapa } from './useMapa';

/** map-2a · pasos sin vasos: el índice tobillo-brazo (opcional) y la conclusión de cada lado. */
type ClaveItb = keyof NonNullable<DatosMapa['itb']>;
export function PasoItb({ mp }: { mp: Mapa }) {
  const lado = mp.paso.lado === 'I' ? 'I' : 'D', itb = mp.datos.itb ?? {};
  const campo = (k: ClaveItb, t: string) => (
    <Campo key={k} etiqueta={t} type="number" inputMode="numeric" min={0} max={300} disabled={!mp.editable} value={itb[k] ?? ''}
      onChange={(e) => mp.cambiar((d) => ({ ...d, itb: { ...d.itb, [k]: e.target.value === '' ? null : Number(e.target.value) } }))} />
  );
  const r = itbDeLado(mp.datos, lado);
  return (
    <div className="grid gap-4">
      <p className="m-0 text-sm text-muted-foreground">Presiones sistólicas en mmHg. Se usa la mayor braquial de ambos brazos y la mayor del tobillo de este lado.</p>
      <div className="grid gap-4 sm:grid-cols-2">{campo('braquialD', 'Braquial derecha')}{campo('braquialI', 'Braquial izquierda')}</div>
      <div className="grid gap-4 sm:grid-cols-2">{lado === 'D' ? [campo('tpD', 'Tibial posterior derecha'), campo('pediaD', 'Pedia derecha')] : [campo('tpI', 'Tibial posterior izquierda'), campo('pediaI', 'Pedia izquierda')]}</div>
      {r ? <Aviso tono={r.grado === 'normal' ? 'ok' : 'aviso'} icono="calculator" titulo={r.texto}>{r.criterio}.</Aviso>
        : <p className="m-0 text-sm text-muted-foreground">Es opcional: si no lo mides, el informe no lo menciona.</p>}
    </div>
  );
}

/** Resumen automático de un lado: lo que entra a la impresión si el médico no escribe su conclusión. */
export function resumenLado(d: DatosMapa, lado: 'D' | 'I' | 'U'): string {
  const xs = d.hallazgos.filter((h) => h.lado === lado && hallazgoRelevante(h))
    .map((h) => `${segmentoMapa(h.seg)?.t}: ${(h.grado?.trim() || propuestaHallazgo(h)?.texto || ESTADO_MAPA[h.estado] || h.estado).toLowerCase()}`);
  const r = lado === 'U' ? null : itbDeLado(d, lado);
  if (r && r.grado !== 'normal') xs.push(r.texto);
  return xs.length ? `${xs.join('; ')}.` : 'Sin alteraciones.';
}

export function PasoConclusion({ mp }: { mp: Mapa }) {
  const lado = mp.paso.lado, texto = mp.datos.conclusion[lado] ?? '', auto = resumenLado(mp.datos, lado);
  const poner = (v: string) => mp.cambiar((d) => ({ ...d, conclusion: { ...d.conclusion, [lado]: v || undefined } }));
  return (
    <div className="grid gap-4">
      <CampoArea etiqueta={`Conclusión · ${nombreLado(mp.datos.region, lado)}`} maxLength={2000} rows={4} disabled={!mp.editable} value={texto}
        onChange={(e) => poner(e.target.value)} ayuda="Si la dejas vacía, la impresión diagnóstica usa el resumen de abajo." />
      <div className="grid gap-2 rounded-lg bg-muted p-4">
        <span className="text-xs font-semibold text-muted-foreground">Resumen de lo marcado</span>
        <p className="m-0 text-sm break-words">{auto}</p>
        {mp.editable && <div><Boton variante="ghost" tamano="sm" icono="copy" onClick={() => poner(auto)}>Usar el resumen</Boton></div>}
      </div>
    </div>
  );
}
