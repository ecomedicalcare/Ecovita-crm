import { useEffect, useState } from 'react';
import { CAMPOS_UMBRAL, SNELLEN, UMBRALES_EVAL, type UmbralesEval } from '@ecovita/shared';
import { Boton, Modal, toast } from '@/kit';
import { invalidar } from '@/lib/consulta';
import { guardarUmbrales } from './api';

/**
 * Umbrales del motor de hallazgos (evaluacion-2c parte 2, «reglas de catálogo editables»): presión, IMC, frecuencia
 * cardíaca, temperatura, saturación y agudeza visual. Solo quien configura el sistema; se aplican al abrir cada
 * evaluación. Mientras no exista el módulo Configuraciones en Ecognia, se editan aquí.
 */
export function ModalUmbrales({ abierto, actual, cerrar }: { abierto: boolean; actual: UmbralesEval; cerrar: () => void }) {
  const [u, setU] = useState<UmbralesEval>(actual);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (abierto) setU(actual); }, [abierto, actual]);
  const poner = (k: keyof UmbralesEval, i: number | null, x: string) => setU((a) => {
    const v = a[k];
    if (Array.isArray(v)) { const n = [...v] as [number, number]; n[i ?? 0] = Number(x); return { ...a, [k]: n }; }
    return { ...a, [k]: typeof v === 'string' ? x : Number(x) };
  });
  const guardar = async () => {
    setOcupado(true);
    try { const r = await guardarUmbrales(u); toast('ok', r.msg); invalidar('/api/evaluaciones/form'); cerrar(); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={abierto} onCerrar={cerrar} titulo="Umbrales del motor de hallazgos" icono="sliders-horizontal" tamano="lg"
      subtitulo="Desde qué valor cada dato se vuelve un hallazgo. Se aplican al abrir cada evaluación."
      pie={<><Boton variante="ghost" icono="rotate-ccw" onClick={() => setU(UMBRALES_EVAL)}>Valores de fábrica</Boton>
        <div className="ck-modal__foot-r"><Boton variante="ghost" onClick={cerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></div></>}>
      <div className="ev-umb">
        {CAMPOS_UMBRAL.map(([k, t, un, mn, mx]) => {
          const v = u[k];
          return (
            <div key={k} className="ev-umb__f">
              <span className="ck-label">{t} <small>{un}</small></span>
              {Array.isArray(v) ? <div className="ev-umb__par">
                <input type="number" className="ck-input" min={mn} max={mx} value={v[0]} aria-label={`${t}: sistólica`} onChange={(e) => poner(k, 0, e.target.value)} /><span>/</span>
                <input type="number" className="ck-input" min={40} max={200} value={v[1]} aria-label={`${t}: diastólica`} onChange={(e) => poner(k, 1, e.target.value)} /></div>
                : typeof v === 'string' ? <select className="ck-select" value={v} onChange={(e) => poner(k, null, e.target.value)} aria-label={t}>
                  {SNELLEN.slice(2, 9).map((x) => <option key={x} value={x}>{x}</option>)}</select>
                  : <input type="number" className="ck-input" min={mn} max={mx} step={0.1} value={v} aria-label={t} onChange={(e) => poner(k, null, e.target.value)} />}
            </div>);
        })}
      </div>
    </Modal>
  );
}
