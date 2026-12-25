import { useEffect, useState } from 'react';
import { CAMPOS_UMBRAL, DIAST, SNELLEN, umbralMalo, UMBRALES_EVAL, type UmbralesEval } from '@ecovita/shared';
import { Boton, CampoNumero, Modal, Rotulo, Seleccion, toast } from '@/kit';
import { invalidar } from '@/lib/consulta';
import { guardarUmbrales } from './api';

/**
 * Umbrales del motor de hallazgos (evaluacion-2c parte 2, «reglas de catálogo editables»): presión, IMC, frecuencia
 * cardíaca, temperatura, saturación y agudeza visual. Solo quien configura el sistema; se aplican al abrir cada
 * evaluación.
 */
type Escrito = Record<keyof UmbralesEval, string | number | readonly (string | number)[]>;
export function ModalUmbrales({ abierto, actual, cerrar }: { abierto: boolean; actual: UmbralesEval; cerrar: () => void }) {
  // Lo escrito tal cual (también vacío); se revisa al guardar
  const [u, setU] = useState<Escrito>(actual), [malo, setMalo] = useState<ReturnType<typeof umbralMalo>>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (abierto) { setU(actual); setMalo(null); } }, [abierto, actual]);
  const poner = (k: keyof UmbralesEval, i: number | null, x: string) => setU((a) => {
    const v = a[k];
    if (Array.isArray(v)) { const n = [...v]; n[i ?? 0] = x; return { ...a, [k]: n }; }
    return { ...a, [k]: x };
  });
  const guardar = async () => {
    const m = umbralMalo(u); setMalo(m);
    if (m) { toast('error', m.mensaje); return; }
    setOcupado(true);
    try { const r = await guardarUmbrales(Object.fromEntries(Object.entries(u).map(([k, v]) => [k, Array.isArray(v) ? v.map(Number) : k === 'vision_limite' ? v : Number(v)])) as unknown as UmbralesEval); toast('ok', r.msg); invalidar('/api/evaluaciones/form'); cerrar(); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const error = (c: string) => (malo?.clave === c ? malo.mensaje.split(': ').pop()!.replace(/^d/, 'D') : undefined);
  return (
    <Modal abierto={abierto} onCerrar={cerrar} titulo="Umbrales del motor de hallazgos" icono="sliders-horizontal" tamano="lg"
      subtitulo="Desde qué valor cada dato se vuelve un hallazgo. Se aplican al abrir cada evaluación."
      pie={<><Boton variante="ghost" icono="rotate-ccw" onClick={() => setU(UMBRALES_EVAL)}>Valores de fábrica</Boton>
        <span className="flex-1 max-sm:hidden" /><Boton variante="ghost" onClick={cerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {CAMPOS_UMBRAL.map(([k, t, un, mn, mx]) => {
          const v = u[k];
          if (Array.isArray(v)) return (
            <div key={k} className="grid min-w-0 content-start gap-2" role="group" aria-label={t}><Rotulo>{t}</Rotulo>
              <div className="grid grid-cols-2 gap-2">
                <CampoNumero aria-label={`${t}: sistólica`} min={mn} max={mx} error={error(`${k}.0`)} valor={v[0]} onCambiar={(x) => poner(k, 0, x)} />
                <CampoNumero aria-label={`${t}: diastólica`} unidad={un} min={DIAST[0]} max={DIAST[1]} error={error(`${k}.1`)} valor={v[1]} onCambiar={(x) => poner(k, 1, x)} /></div>
            </div>);
          return k === 'vision_limite'
            ? <Seleccion key={k} etiqueta={t} valor={String(v)} onCambiar={(x) => poner(k, null, x)} opciones={SNELLEN.slice(2, 9).map((x) => ({ valor: x, etiqueta: x }))} />
            : <CampoNumero key={k} etiqueta={t} unidad={un} decimales min={mn} max={mx} error={error(k)} valor={v as string | number} onCambiar={(x) => poner(k, null, x)} />;
        })}
      </div>
    </Modal>
  );
}
