import { EXAMEN_EVAL, estudiosGrupos, type FormEval } from '@ecovita/shared';
import { Boton, Campo, CampoArea, Icono, toast } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';
import { Bloque } from '../../historia/Bloque';
import { AREA, REJA2 } from '../clases';
import { Seccion, Texto } from '../Seccion';
import { Adjuntos } from '../Adjuntos';
import { LabRx, sugerenciasLabRx } from './LabRx';
import type { Fe } from '../useFormEval';

/** Secciones 12 (examen físico con hallazgos normales) y 13 (estudios A–D: solicitar, «Normal» y resultado). */
export function Examen({ f }: { f: Fe }) {
  const normales = () => {
    const vacios = EXAMEN_EVAL.filter(([c]) => !f.txt(c).trim());
    if (vacios.length) f.poner(Object.fromEntries(vacios.map(([c, , , n]) => [c, n])));
    toast(vacios.length ? 'ok' : 'info', vacios.length ? `Se completaron ${vacios.length} hallazgo(s) con el texto normal` : 'No había campos vacíos');
  };
  return (
    <Seccion id="examen" f={f} extra={!f.ro && <Boton variante="ghost" tamano="sm" icono="wand-sparkles" onClick={normales}>Hallazgos normales en los vacíos</Boton>}>
      <div className={REJA2}>
        {EXAMEN_EVAL.map(([c, l, ph, , ic]) => <CampoArea key={c} id={`ev_${c}`} etiqueta={<span className="inline-flex items-center gap-1.5 [&>svg]:size-4 [&>svg]:text-muted-foreground"><Icono n={ic} /> {l}</span>} rows={2} maxLength={255} contador="cerca" claseEntrada={AREA}
          placeholder={f.ro ? undefined : ph} value={f.txt(c)} readOnly={f.ro} onChange={(e) => f.poner({ [c]: e.target.value })} />)}
      </div>
    </Seccion>
  );
}

const ICO_GRUPO: Record<string, string> = { A: 'flask-conical', B: 'scan-line', C: 'test-tube', D: 'activity' };
/** Un estudio: marcarlo (solicitarlo), ponerlo normal con un toque y su resultado; en angosto, en dos líneas. */
const FILA = 'flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-border py-2 last:border-b-0 @2xl:grid @2xl:grid-cols-12 @max-2xl:*:last:w-full';
const CASILLA = 'min-w-0 flex-1 basis-40 items-center @2xl:col-span-4 pointer-coarse:[&_label]:min-h-12 [&_button]:mt-0 [&_button]:disabled:opacity-100';
const OTROS_PH: Record<string, string> = { est_otros: 'Ej: Espirometría, Audiometría, Prueba de embarazo…', est_img_otros: 'Ej: Radiografía de columna, Ecocardiograma…', est_tox_otro: 'Ej: Panel de 10 sustancias, Alcohol en aliento…' };

export function Estudios({ f, d }: { f: Fe; d: FormEval }) {
  const grupos = estudiosGrupos(d.cfg.toxNormal);
  const todos = grupos.flatMap(([, , l]) => l);
  const normales = () => {
    const pend = todos.filter(([c]) => f.si(c) && !f.txt(`${c}_resultado`).trim());
    if (pend.length) f.poner(Object.fromEntries(pend.map(([c, , n]) => [`${c}_resultado`, n])));
    toast(pend.length ? 'ok' : 'info', pend.length ? `${pend.length} estudio(s) marcados como normales` : 'No hay estudios solicitados sin resultado');
  };
  return (
    <Seccion id="estudios" f={f} sugerencias={sugerenciasLabRx(f, d.paciente.sexo)} extra={!f.ro && <Boton variante="ghost" tamano="sm" icono="check-check" onClick={normales}>Normales los solicitados sin resultado</Boton>}>
      {grupos.map(([g, tit, l, otro]) => (
        <Bloque key={g} titulo={`${g}. ${tit}`} icono={ICO_GRUPO[g] ?? 'flask-conical'}>
          <div className="grid min-w-0 grid-cols-1">
            {l.map(([c, label, normal]) => { const sol = f.si(c), res = f.txt(`${c}_resultado`), esNormal = !!res && res === normal; return (
              <div key={c} className={FILA}>
                <Casilla className={CASILLA} etiqueta={label} checked={sol} disabled={f.ro}
                  onCheckedChange={(x) => f.poner(x === true ? { [c]: true } : { [c]: false, ...(esNormal && { [`${c}_resultado`]: '' }) })} />
                <Boton variante="ghost" tamano="sm" icono={esNormal ? 'check' : undefined} presionado={esNormal} disabled={f.ro} aria-label={`${label}: ${g === 'C' ? d.cfg.toxNormal : 'normal'}`} className="disabled:opacity-100 @2xl:col-span-2 @2xl:justify-self-start"
                  onClick={() => f.poner(esNormal ? { [`${c}_resultado`]: '' } : { [c]: true, [`${c}_resultado`]: normal })}>{g === 'C' ? d.cfg.toxNormal : 'Normal'}</Boton>
                <Campo className="@2xl:col-span-6" maxLength={500} aria-label={`Resultado de ${label}`} readOnly={f.ro} value={res}
                  placeholder={f.ro ? undefined : g === 'C' ? 'Negativo, positivo o no concluyente' : 'Resultado o descripción'}
                  onChange={(e) => f.poner({ [`${c}_resultado`]: e.target.value, ...(e.target.value.trim() && !sol && { [c]: true }) })} />
              </div>); })}
          </div>
          {otro && <div className="mt-2"><Texto f={f} c={otro} label={g === 'C' ? 'Otro panel o prueba' : 'Otros'} ph={OTROS_PH[otro]} /></div>}
        </Bloque>))}
      <Texto f={f} c="est_obs" label="Observaciones sobre los estudios solicitados" ph="Ej: Ayuno de 8 horas, traer orina de la mañana…" max={1000} area />
      <LabRx f={f} d={d} />
      <Adjuntos d={d} categoria="otro" ro={f.ro} aplicar={() => undefined} />
    </Seccion>
  );
}
