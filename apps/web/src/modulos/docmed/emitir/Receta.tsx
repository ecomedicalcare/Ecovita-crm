import { Autocompletar, Boton, BotonIcono, Icono, confirmar } from '@/kit';
import { buscarMeds } from '../api';
import { DURS, FRECS, VIAS, nuevoMed, type Med } from './estado';

/**
 * Receta (Tx): buscar en el Vademécum (la posología sugerida se completa sola), o «Escribir a mano». Cada medicamento
 * con dosis, vía, frecuencia, duración (con atajos de un toque), cantidad e indicaciones especiales; subir, bajar y quitar.
 */
interface Props { meds: Med[]; setMeds: (m: Med[]) => void; max: number; alertaCtrl: boolean; avisar: (tipo: 'warn', msg: string) => void; invalidos: Record<string, string[]> }

export function Receta({ meds, setMeds, max, alertaCtrl, avisar, invalidos }: Props) {
  const agregar = (m: Partial<Med>) => {
    if (meds.length >= max) return avisar('warn', `Máximo ${max} medicamento${max === 1 ? '' : 's'} por receta (Configuraciones › Indicación médica).`);
    if (m.es_controlado && alertaCtrl) avisar('warn', `«${m.nombre_medicamento}» es un medicamento controlado.`);
    setMeds([...meds, nuevoMed(m)]);
    setTimeout(() => document.querySelector<HTMLInputElement>('.dm-med:last-child [data-f="dosis"]')?.focus(), 60);
  };
  const poner = (k: string, c: Partial<Med>) => setMeds(meds.map((m) => (m._k === k ? { ...m, ...c } : m)));
  const mover = (i: number, d: number) => { const j = i + d; if (j < 0 || j >= meds.length) return; const n = [...meds]; [n[i], n[j]] = [n[j]!, n[i]!]; setMeds(n); };
  const aMano = async () => {
    const r = await confirmar({ icon: 'question', title: 'Medicamento escrito a mano', input: 'text', inputPlaceholder: 'Nombre y concentración, ej.: Amoxicilina 500 mg', confirmButtonText: 'Agregar',
      inputValidator: (v) => (!v || v.trim().length < 2 ? 'Escribe el nombre del medicamento' : undefined) });
    if (r.isConfirmed) agregar({ nombre_medicamento: String(r.value).trim() });
  };
  return (
    <section className="dm-rec">
      <div className="dm-rec__busca">
        <span className="dm-busca is-grande"><Icono n="search" /><Autocompletar minimo={1} placeholder="Buscar en el Vademécum por nombre comercial, principio activo o categoría…" buscar={buscarMeds}
          pintar={(m) => <span className={`dm-ac${m.es_controlado ? ' is-ctrl' : ''}`}><span className="dm-av is-med"><Icono n="pill" /></span><span><b>{m.nombre_comercial} {m.concentracion ?? ''}</b>
            <small>{[m.principio_activo, m.forma_farmaceutica, m.categoria].filter(Boolean).join(' · ')}{m.es_controlado ? ' · Controlado' : ''}</small></span></span>}
          vacio={(q) => `No está en el Vademécum. Usa «Escribir a mano» para «${q}».`}
          elegir={(m) => agregar({ vademecum_id: m.id, nombre_medicamento: m.nombre_comercial, principio_activo: m.principio_activo ?? '', concentracion: m.concentracion ?? '',
            forma_farmaceutica: m.forma_farmaceutica ?? '', es_controlado: m.es_controlado, dosis_usual: m.dosis_usual ?? '', via_administracion: m.via_usual || 'oral',
            frecuencia: m.frecuencia_usual ?? '', duracion: m.duracion_usual ?? '' })} /></span>
        <Boton variante="ghost" icono="pencil" onClick={() => void aMano()}>Escribir a mano</Boton>
      </div>
      {!meds.length ? (
        <div className="dm-rec__vacio"><span className="dm-sym is-tx">Tx</span><div><b>Aún no hay medicamentos</b><small>Búscalos en el Vademécum: la posología sugerida se completa sola.</small></div></div>
      ) : (
        <ol className="dm-meds">
          {meds.map((m, i) => (
            <li key={m._k} className={`dm-med${m.es_controlado ? ' is-ctrl' : ''}`} style={{ ['--i' as string]: i }}>
              <div className="dm-med__cab"><span className="dm-med__n">{i + 1}</span>
                <div className="dm-med__t"><b>{m.nombre_medicamento} {m.concentracion}</b><small>{[m.principio_activo, m.forma_farmaceutica].filter(Boolean).join(' · ') || 'Escrito a mano'}{m.dosis_usual ? ` · Usual: ${m.dosis_usual}` : ''}</small></div>
                {m.es_controlado && <span className="ck-tag ck-tag--danger">Controlado</span>}
                <span className="dm-med__acts"><BotonIcono icono="arrow-up" etiqueta="Subir" disabled={i === 0} onClick={() => mover(i, -1)} />
                  <BotonIcono icono="arrow-down" etiqueta="Bajar" disabled={i === meds.length - 1} onClick={() => mover(i, 1)} />
                  <BotonIcono icono="trash-2" tono="danger" etiqueta="Quitar" onClick={() => setMeds(meds.filter((x) => x._k !== m._k))} /></span>
              </div>
              <div className="dm-med__grid">
                {(['dosis', 'via_administracion', 'frecuencia', 'duracion', 'cantidad_total', 'instrucciones_esp'] as const).map((f) => (
                  <label key={f} className={`ck-label${f === 'instrucciones_esp' ? ' is-ancho' : ''}`}>{({ dosis: 'Dosis *', via_administracion: 'Vía', frecuencia: 'Frecuencia *', duracion: 'Duración *', cantidad_total: 'Cantidad', instrucciones_esp: 'Indicaciones especiales' })[f]}
                    {f === 'via_administracion' ? <select className="ck-select" value={m.via_administracion} onChange={(e) => poner(m._k, { via_administracion: e.target.value })}>{!VIAS.some(([v]) => v === m.via_administracion) && <option value={m.via_administracion}>{m.via_administracion}</option>}{VIAS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                      : <input className={`ck-input${invalidos[m._k]?.includes(f) ? ' is-invalid' : ''}`} data-f={f} maxLength={f === 'instrucciones_esp' ? 255 : 100} value={m[f]} onChange={(e) => poner(m._k, { [f]: e.target.value })}
                        placeholder={({ dosis: 'Ej.: 1 tableta', frecuencia: 'Ej.: cada 8 horas', duracion: 'Ej.: 7 días', cantidad_total: 'Ej.: 21', instrucciones_esp: 'Ej.: tomar con alimentos' } as Record<string, string>)[f]} />}
                  </label>))}
              </div>
              <div className="dm-med__rapido"><span>Frecuencia:</span>{FRECS.map((f) => <button key={f} type="button" className={`dm-q${m.frecuencia === f ? ' is-on' : ''}`} onClick={() => poner(m._k, { frecuencia: f })}>{f.replace('cada ', 'c/').replace(' horas', 'h')}</button>)}
                <span>Duración:</span>{DURS.map((f) => <button key={f} type="button" className={`dm-q${m.duracion === f ? ' is-on' : ''}`} onClick={() => poner(m._k, { duracion: f })}>{f}</button>)}</div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
