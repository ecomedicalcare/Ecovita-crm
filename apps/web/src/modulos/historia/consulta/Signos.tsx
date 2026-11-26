import { CLAVES_SIGNOS, SIGNOS, categoriaImc, type ConsultaHistoria } from '@ecovita/shared';
import { Icono, corta, nf } from '@/kit';
import { Flecha, banderaSigno, svFmt } from '../util';
import { imcDe, leerSignos, type FormConsulta, type Poner } from './estado';
import '@/kit/estilos/modulos/historia.css';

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
  return (
    <fieldset className="ck-fieldset hc-sv">
      <legend><Icono n="heart-pulse" /> Signos vitales</legend>
      <div className="hc-sv__grid">
        {CLAVES_SIGNOS.map((k) => {
          const [l, u, mn, mx, , , dec] = SIGNOS[k];
          const fl = banderaSigno(k, s[k]);
          return (
            <div key={k} className="hc-sv__f">
              <label htmlFor={`hcSv-${k}`}>{l}</label>
              <div className="hc-sv__in">
                <input type="number" inputMode="decimal" id={`hcSv-${k}`} step={dec ? '0.1' : '1'} min={mn} max={k === 'peso' ? 900 : mx}
                  className={`ck-input${fl === 'alto' ? ' is-high' : fl === 'bajo' ? ' is-low' : ''}`}
                  value={f.sv[k]} onChange={(e) => poner('sv', (a) => ({ ...a, [k]: e.target.value }))} />
                {k === 'peso'
                  ? <button type="button" className="hc-unit" title="Cambiar entre kilogramos y libras" onClick={unidad}>{f.pesoU}</button>
                  : <span className="hc-sv__u">{u}</span>}
              </div>
              <small className="hc-sv__d">
                {s[k] != null && q?.[k] != null ? <><Flecha a={s[k]} b={q[k]} dec={dec} /> <i>vs {corta(prev!.fecha_consulta)}</i></>
                  : q?.[k] != null ? <i>Antes: {svFmt(k, q[k])}</i> : null}
              </small>
            </div>
          );
        })}
        <div className="hc-sv__f hc-sv__imc" data-k={tono}>
          <label>IMC <small>(automático)</small></label>
          <div className="hc-imc"><b>{v ? nf(v, 1) : '—'}</b><span>{cat}</span></div>
          <small className="hc-sv__d">{v && q?.imc != null && <Flecha a={v} b={q.imc} dec={1} />}</small>
        </div>
      </div>
    </fieldset>
  );
}
