import { useRef } from 'react';
import { BotonIcono, Boton, Campo, CampoBuscar, Deslizable, Rotulo, Seleccion, confirmar } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { Conteo, Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { buscarMeds } from '../api';
import { DURS, FRECS, VIAS, nuevoMed, type Med } from './estado';

/**
 * Receta (Tx): buscar en el Vademécum (la posología sugerida se completa sola), o «Escribir a mano». Cada medicamento
 * con dosis, vía, frecuencia, duración (con atajos de un toque), cantidad e indicaciones especiales; subir, bajar y quitar.
 */
interface Props { meds: Med[]; setMeds: (m: Med[]) => void; max: number; alertaCtrl: boolean; avisar: (tipo: 'warn', msg: string) => void;
  /** Lo que faltaba al intentar emitir; cada marca se quita al llenar su campo. */
  invalidos: Record<string, string[]> }
type Texto = 'dosis' | 'frecuencia' | 'duracion' | 'cantidad_total' | 'instrucciones_esp';
const CAMPOS: Record<Texto, [string, string]> = { dosis: ['Dosis', 'Ej.: 1 tableta'], frecuencia: ['Frecuencia', 'Ej.: cada 8 horas'], duracion: ['Duración', 'Ej.: 7 días'],
  cantidad_total: ['Cantidad', 'Ej.: 21'], instrucciones_esp: ['Indicaciones especiales', 'Ej.: tomar con alimentos'] };
const corto = (f: string) => f.replace('cada ', 'c/').replace(' horas', 'h');

export function Receta({ meds, setMeds, max, alertaCtrl, avisar, invalidos }: Props) {
  const lista = useRef<HTMLOListElement>(null);
  const agregar = (m: Partial<Med>) => {
    if (meds.length >= max) return avisar('warn', `Máximo ${max} medicamento${max === 1 ? '' : 's'} por receta (Configuraciones › Indicación médica).`);
    if (m.es_controlado && alertaCtrl) avisar('warn', `«${m.nombre_medicamento}» es un medicamento controlado.`);
    setMeds([...meds, nuevoMed(m)]);
    setTimeout(() => lista.current?.querySelector<HTMLInputElement>('li:last-child [data-f="dosis"]')?.focus(), 350); // después de que se cierre «Escribir a mano»
  };
  const poner = (k: string, c: Partial<Med>) => setMeds(meds.map((m) => (m._k === k ? { ...m, ...c } : m)));
  const mover = (i: number, d: number) => { const j = i + d; if (j < 0 || j >= meds.length) return; const n = [...meds]; [n[i], n[j]] = [n[j]!, n[i]!]; setMeds(n); };
  const aMano = async () => {
    const r = await confirmar({ icon: 'question', title: 'Medicamento escrito a mano', input: 'text', inputPlaceholder: 'Nombre y concentración, ej.: Amoxicilina 500 mg', confirmButtonText: 'Agregar',
      inputValidator: (v) => (!v || v.trim().length < 2 ? 'Escribe el nombre del medicamento' : undefined) });
    if (r.isConfirmed) agregar({ nombre_medicamento: String(r.value).trim() });
  };
  const campo = (m: Med, f: Texto, clase?: string) => (
    <Campo etiqueta={CAMPOS[f][0]} placeholder={CAMPOS[f][1]} className={clase} data-f={f} maxLength={f === 'instrucciones_esp' ? 255 : 100} obligatorio={['dosis', 'frecuencia', 'duracion'].includes(f)}
      error={invalidos[m._k]?.includes(f) && !m[f].trim() ? 'Falta este dato.' : null} value={m[f]} onChange={(e) => poner(m._k, { [f]: e.target.value })} />
  );
  const atajos = (m: Med, f: 'frecuencia' | 'duracion', opciones: string[]) => (
    <div className="flex min-w-0 items-center gap-2">
      <Rotulo clase="w-20 flex-none">{CAMPOS[f][0]}</Rotulo>
      <Deslizable className="flex min-w-0 gap-2 overflow-x-auto p-1" role="group" aria-label={`${CAMPOS[f][0]}: atajos`}>
        {opciones.map((o) => <Chip key={o} amplio className="flex-none whitespace-nowrap pointer-coarse:min-h-12" seleccionado={m[f] === o} onClick={() => poner(m._k, { [f]: o })}>{corto(o) === o ? o : <><span aria-hidden>{corto(o)}</span><span className="sr-only">{o}</span></>}</Chip>)}
      </Deslizable>
    </div>
  );
  return (
    <section className="grid min-w-0 gap-4" aria-label="Medicamentos">
      <div className="flex flex-wrap items-end gap-2">
        <CampoBuscar className="flex-1 basis-56" etiqueta="Agregar medicamento" minimo={1} placeholder="Nombre, principio activo o categoría…" buscar={buscarMeds}
          pintar={(m) => <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2"><span className="grid min-w-0"><b className="break-words">{m.nombre_comercial} {m.concentracion ?? ''}</b>
            <small>{[m.principio_activo, m.forma_farmaceutica, m.categoria].filter(Boolean).join(' · ')}</small></span>{m.es_controlado && <Insignia tono="peligro">Controlado</Insignia>}</span>}
          vacio={(q) => `No está en el Vademécum. Usa «Escribir a mano» para «${q}».`}
          elegir={(m) => agregar({ vademecum_id: m.id, nombre_medicamento: m.nombre_comercial, principio_activo: m.principio_activo ?? '', concentracion: m.concentracion ?? '',
            forma_farmaceutica: m.forma_farmaceutica ?? '', es_controlado: m.es_controlado, dosis_usual: m.dosis_usual ?? '', via_administracion: m.via_usual || 'oral',
            frecuencia: m.frecuencia_usual ?? '', duracion: m.duracion_usual ?? '' })} />
        <Boton variante="ghost" icono="pencil" onClick={() => void aMano()}>Escribir a mano</Boton>
      </div>
      {!meds.length ? <Vacio className="py-6" icono="pill" titulo="Aún no hay medicamentos" detalle="Búscalos en el Vademécum: la posología sugerida se completa sola." /> : (
        <ol ref={lista} className="m-0 grid list-none gap-4 p-0">
          {meds.map((m, i) => (
            <li key={m._k} className={cn('grid min-w-0 gap-4 rounded-lg border bg-card p-4', m.es_controlado ? 'border-destructive/40' : 'border-border')}>
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <Conteo tono="acento">{i + 1}</Conteo>
                <div className="grid min-w-0 flex-1 basis-40"><b className="font-semibold break-words">{m.nombre_medicamento} {m.concentracion}</b>
                  <span className="text-xs text-muted-foreground">{[m.principio_activo, m.forma_farmaceutica].filter(Boolean).join(' · ') || 'Escrito a mano'}{m.dosis_usual ? ` · Usual: ${m.dosis_usual}` : ''}</span></div>
                {m.es_controlado && <Insignia tono="peligro" icono="triangle-alert">Controlado</Insignia>}
                <span className="flex gap-2"><BotonIcono icono="arrow-up" etiqueta="Subir" disabled={i === 0} onClick={() => mover(i, -1)} />
                  <BotonIcono icono="arrow-down" etiqueta="Bajar" disabled={i === meds.length - 1} onClick={() => mover(i, 1)} />
                  <BotonIcono icono="trash-2" tono="danger" etiqueta="Quitar" onClick={() => setMeds(meds.filter((x) => x._k !== m._k))} /></span>
              </div>
              <div className="grid grid-cols-2 items-start gap-4 md:grid-cols-5 xxs:grid-cols-1">
                {campo(m, 'dosis')}
                <Seleccion etiqueta="Vía" valor={m.via_administracion} onCambiar={(v) => poner(m._k, { via_administracion: v })}
                  opciones={[...(VIAS.some(([v]) => v === m.via_administracion) ? [] : [{ valor: m.via_administracion, etiqueta: m.via_administracion }]), ...VIAS.map(([valor, etiqueta]) => ({ valor, etiqueta }))]} />
                {campo(m, 'frecuencia')}{campo(m, 'duracion')}{campo(m, 'cantidad_total')}{campo(m, 'instrucciones_esp', 'col-span-full')}
              </div>
              <div className="grid min-w-0 gap-2">{atajos(m, 'frecuencia', FRECS)}{atajos(m, 'duracion', DURS)}</div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
