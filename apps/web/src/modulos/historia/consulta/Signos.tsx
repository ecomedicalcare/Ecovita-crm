import { CLAVES_SIGNOS, SIGNOS, categoriaImc, type ConsultaHistoria } from '@ecovita/shared';
import { Icono, corta, nf } from '@/kit';
import { CampoNumero } from '@/components/ecognia/CampoNumero';
import { cn } from '@/lib/utils';
import { AYUDA, ENLACE, GRUPO, ROTULO, TITULO_GRUPO } from '../clases';
import { Flecha, banderaSigno, svFmt } from '../util';
import { imcDe, leerSignos, type FormConsulta, type Poner } from './estado';

/**
 * Signos vitales del paso 1: cada campo marca alto / bajo según el rango normal, muestra la diferencia con la consulta
 * anterior (o el valor de antes), el peso cambia entre kg y lb (se guarda en kg) y el IMC se calcula al momento.
 */
export function Signos({ f, poner, prev }: { f: FormConsulta; poner: Poner; prev: ConsultaHistoria | null }) {
  const s = leerSignos(f), q = prev?.signos ?? null;
  const v = imcDe(f);
  const [cat, tono] = categoriaImc(v);
  const unidad = () => {
    const u = f.pesoU === 'kg' ? 'lb' : 'kg';
    const x = Number(f.sv.peso);
    if (f.sv.peso.trim() && !Number.isNaN(x)) poner('sv', (a) => ({ ...a, peso: (u === 'lb' ? x / 0.45359237 : x * 0.45359237).toFixed(1) }));
    poner('pesoU', u);
  };
  const TONO_IMC: Record<string, string> = { ok: 'text-ok-texto', warn: 'text-aviso-texto', danger: 'text-destructive-texto' };
  return (
    <fieldset className={GRUPO}>
      <legend className={TITULO_GRUPO}><Icono n="heart-pulse" /> Signos vitales</legend>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {CLAVES_SIGNOS.map((k) => {
          const [l, u, mn, mx, , , dec] = SIGNOS[k];
          const fl = banderaSigno(k, s[k]);
          return (
            <div key={k} className="flex min-w-0 flex-col gap-1">
              <CampoNumero etiqueta={l} unidad={k === 'peso' ? f.pesoU : u} decimales={!!dec} min={mn} max={k === 'peso' && f.pesoU === 'lb' ? Math.floor(mx / 0.45359237) : mx}
                claseEntrada={cn('font-bold', fl === 'alto' && 'border-destructive bg-destructive/5 text-destructive-texto', fl === 'bajo' && 'border-info bg-info/5 text-info-texto')}
                valor={f.sv[k]} onCambiar={(x) => poner('sv', (a) => ({ ...a, [k]: x }))} />
              <small className={cn(AYUDA, 'flex min-h-4 flex-wrap items-center gap-1')}>
                {s[k] != null && q?.[k] != null ? <><Flecha a={s[k]} b={q[k]} dec={dec} /> vs {corta(prev!.fecha_consulta)}</>
                  : q?.[k] != null ? <>Antes: {svFmt(k, q[k])}</> : null}
                {k === 'peso' && <button type="button" className={cn(ENLACE, 'ml-auto pointer-coarse:min-h-12')} onClick={unidad}>Usar {f.pesoU === 'kg' ? 'lb' : 'kg'}</button>}
              </small>
            </div>
          );
        })}
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-xs font-bold tracking-wide">IMC <small className="font-semibold text-muted-foreground">(automático)</small></span>
          <div className={cn('flex min-h-12 items-baseline gap-2 rounded-lg border border-dashed px-3 py-2', tono === 'danger' ? 'border-destructive/40' : 'border-border', 'bg-suave')}>
            <b className="text-lg tabular-nums">{v ? nf(v, 1) : '—'}</b><span className={cn(ROTULO, TONO_IMC[tono])}>{cat}</span>
          </div>
          <small className={cn(AYUDA, 'min-h-4')}>{v && q?.imc != null && <Flecha a={v} b={q.imc} dec={1} />}</small>
        </div>
      </div>
    </fieldset>
  );
}
