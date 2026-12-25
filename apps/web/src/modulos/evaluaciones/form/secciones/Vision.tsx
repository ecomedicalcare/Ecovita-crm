import { SNELLEN, VISION_COLORES, type VisionEval } from '@ecovita/shared';
import { Boton, CampoArea, Estados, Rotulo, Seleccion, type OpcionEstado } from '@/kit';
import { cn } from '@/lib/utils';
import { NotaCampo } from '@/components/ecognia/Bloques';
import { AREA, LEER_LISTA, REJA2, TONO } from '../clases';
import { SI_NO } from '../Prueba';
import type { Sugerencia } from '../Hallazgos';
import { Seccion } from '../Seccion';
import type { Fe } from '../useFormEval';

/**
 * Sección «Agudeza visual» (nueva, evaluacion-2a bis): Snellen por ojo sin y con corrección, uso de lentes, visión de
 * colores (Ishihara) y observaciones. Interpreta en vivo (≥ 20/40 en el peor ojo = disminuida) y sugiere el hallazgo.
 */
const denom = (x: string) => { const m = /^20\/(\d+)$/.exec(x); return m ? Number(m[1]) : x ? 9999 : 0; };
const COLORES: OpcionEstado<string>[] = VISION_COLORES.map(([valor, etiqueta, t]) => ({ valor, etiqueta, tono: t === 'info' ? 'neutro' : TONO[t] }));
type Ojo = 'od_sc' | 'oi_sc' | 'od_cc' | 'oi_cc';

function interpretar(v: VisionEval): [string, 'ok' | 'warn' | 'danger'] | null {
  const sc = Math.max(denom(v.od_sc), denom(v.oi_sc)), cc = Math.max(denom(v.od_cc), denom(v.oi_cc));
  if (!v.od_sc || !v.oi_sc) return null;
  const peor = v.lentes === 'si' && cc ? cc : sc;
  const con = v.lentes === 'si' && cc ? ' con corrección' : '';
  return peor <= 30 ? [`Agudeza visual normal${con}`, 'ok'] : peor <= 70 ? [`Agudeza visual disminuida${con}`, 'warn'] : [`Agudeza visual muy disminuida${con}`, 'danger'];
}
export function sugerenciasVision(v: VisionEval): Sugerencia[] {
  const out: Sugerencia[] = [], i = interpretar(v);
  if (i && i[1] !== 'ok') out.push([`${i[0]} (OD ${v.od_sc} · OI ${v.oi_sc} sin corrección)`, i[1] === 'danger' ? 'severa' : 'moderada']);
  if (v.lentes === 'si' && v.od_cc && v.oi_cc && Math.max(denom(v.od_cc), denom(v.oi_cc)) > 30) out.push(['Defecto refractivo no corregido completamente con lentes', 'moderada']);
  if (v.colores === 'alterada') out.push(['Alteración de la visión cromática (Ishihara)', 'moderada']);
  return out;
}

export function Vision({ f }: { f: Fe }) {
  const v = f.ex.vision, set = (x: Partial<VisionEval>) => f.ponerEx('vision', { ...v, ...x }), i = interpretar(v);
  const fila = (titulo: string, od: Ojo, oi: Ojo, apagada: boolean) => (
    <tr className="xxs:grid xxs:grid-cols-2 xxs:gap-x-2"><th scope="row" className="py-1 pr-2 text-left font-medium xxs:col-span-2">{titulo}</th>
      {([[od, 'OD'], [oi, 'OI']] as const).map(([c, ojo]) => <td key={c} className="p-1 xxs:px-0"><Seleccion className={cn('xxs:[&_button]:gap-0 xxs:[&_button]:px-1', f.ro && LEER_LISTA)} aria-label={`${ojo} ${titulo.toLowerCase()}`} valor={v[c]} deshabilitada={f.ro || apagada}
        onCambiar={(x) => set({ [c]: x })} opciones={[{ valor: '', etiqueta: '—' }, ...SNELLEN.map((x) => ({ valor: x, etiqueta: x }))]} /></td>)}</tr>);
  return (
    <Seccion id="vision" f={f} sugerencias={sugerenciasVision(v)}
      extra={!f.ro && <Boton variante="ghost" tamano="sm" icono="check-check" onClick={() => set({ od_sc: '20/20', oi_sc: '20/20', colores: v.colores || 'normal' })}>20/20 ambos ojos</Boton>}>
      <div className={REJA2}>
        <div className="grid min-w-0 content-start gap-2">
          <table className="w-full table-fixed text-sm xxs:block [&>*]:xxs:block" aria-label="Agudeza visual (Snellen)">
            <thead><tr className="text-xs text-muted-foreground xxs:grid xxs:grid-cols-2 xxs:gap-x-2"><td className="xxs:hidden" /><th scope="col" className="p-1 text-left font-medium xxs:px-0">Ojo derecho (OD)</th><th scope="col" className="p-1 text-left font-medium xxs:px-0">Ojo izquierdo (OI)</th></tr></thead>
            <tbody>{fila('Sin corrección', 'od_sc', 'oi_sc', false)}{fila('Con corrección', 'od_cc', 'oi_cc', v.lentes !== 'si')}</tbody>
          </table>
          {i && <NotaCampo tono={TONO[i[1]]} className="text-sm [&_svg]:mt-0.5">{i[0]}</NotaCampo>}
        </div>
        <div className="grid min-w-0 content-start gap-4">
          <div className="grid gap-2"><Rotulo>¿Usa lentes o contactos?</Rotulo>
            <Estados etiqueta="Usa lentes" opciones={SI_NO} valor={v.lentes} deshabilitado={f.ro} onCambiar={(x) => set({ lentes: x, ...(x === 'no' && { od_cc: '', oi_cc: '' }) })} /></div>
          <div className="grid gap-2"><Rotulo>Visión de colores</Rotulo>
            <Estados etiqueta="Visión de colores" opciones={COLORES} valor={v.colores} deshabilitado={f.ro} onCambiar={(x) => set({ colores: x })} /></div>
        </div>
      </div>
      <CampoArea id="ev_vis_obs" etiqueta="Observaciones" rows={2} maxLength={500} contador="cerca" claseEntrada={AREA} placeholder={f.ro ? undefined : 'Estereopsis, campos visuales, fondo de ojo…'} value={v.obs} readOnly={f.ro}
        onChange={(e) => set({ obs: e.target.value })} />
    </Seccion>
  );
}
