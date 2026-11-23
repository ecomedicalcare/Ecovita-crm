import { useRef } from 'react';
import { CERT_FMT, formatoCertValido, partesCert, prefijoCert } from '@ecovita/shared';
import { Tarjeta } from '../empresa/piezas';
import type { Seccion } from './useSeccion';

/**
 * Certificados › Numeración y Vigencia (RONDA 45, configuracion-certificados.js): fichas para armar el número, ± dígito,
 * «El de siempre», los próximos tres y cuándo se reinicia; la vigencia con número, fichas, regla y la fecha de vencimiento.
 */
export function numeroCert(s: Seccion): { valido: boolean; num: (k: number) => string; n: number; mismo: boolean; reinicio: string; guardar: string } {
  const crudo = s.b<string>('cert_formato_numero'), f = formatoCertValido(crudo), pref = prefijoCert(s.b<string>('cert_prefijo'));
  const ff = f ?? CERT_FMT, [p, sf, pad] = partesCert(ff, pref);
  const prox = String(s.d!.extra.proximo ?? ''), m = /(\d+)\D*$/.exec(prox);
  const base = s.d!.ajustes, [p0, s0] = partesCert(formatoCertValido(String(base.cert_formato_numero)) ?? CERT_FMT, prefijoCert(String(base.cert_prefijo)));
  const mismo = p === p0 && sf === s0;
  const n = Math.max(mismo && m ? Number(m[1]) : 1, s.b<number>('cert_numero_inicio') || 1);
  return { valido: !!f, num: (k) => `${p}${String(k).padStart(pad, '0')}${sf}`, n, mismo, guardar: f && f !== crudo.trim() && crudo.trim() ? f : '',
    reinicio: /\{MM\}/.test(ff) ? 'cada mes' : /\{YY(YY)?\}/.test(ff) ? 'cada año' : 'nunca: la cuenta sigue siempre' };
}

const FICHAS: [string, string, string?][] = [['{PREFIJO}', 'Prefijo'], ['{YYYY}', 'Año', String(new Date().getFullYear())], ['{YY}', 'Año corto', String(new Date().getFullYear()).slice(2)],
  ['{MM}', 'Mes', String(new Date().getMonth() + 1).padStart(2, '0')], ['{NNNNNN}', 'Correlativo', '000001'], ['-', 'Guion'], ['/', 'Barra']];

export function Numeracion({ s }: { s: Seccion }) {
  const ref = useRef<HTMLInputElement>(null), fmt = s.b<string>('cert_formato_numero'), x = numeroCert(s);
  const poner = (v: string) => s.poner('cert_formato_numero', v.slice(0, 60));
  const insertar = (t: string) => {
    const el = ref.current;
    let v = fmt, a = el?.selectionStart ?? v.length, b = el?.selectionEnd ?? a;
    if (/^\{N+\}$/.test(t)) { const sin = v.replace(/\{N{3,8}\}/g, ''); if (sin !== v) { a = Math.min(a, sin.length); b = Math.min(b, sin.length); v = sin; } }
    poner(v.slice(0, a) + t + v.slice(b));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(a + t.length, a + t.length); });
  };
  const digitos = (d: number) => {
    const m = /\{(N{3,8})\}/.exec(fmt), k = Math.max(3, Math.min(8, (m ? m[1]!.length : 5) + d));
    poner(m ? fmt.replace(m[0], `{${'N'.repeat(k)}}`) : `${fmt}-{${'N'.repeat(k)}}`);
  };
  return (
    <Tarjeta id="cfgCtNum" icono="hash" titulo="Numeración" desc="Arma el número con fichas. El correlativo nunca repite un número que ya existe.">
      <div className="cfg-ct-numvivo" aria-live="polite"><span className="cfg-mono">{x.num(x.n)}</span><small>Se reinicia {x.reinicio}</small></div>
      <div className="ck-grid">
        <label className="ck-field"><span className="ck-lbl">Prefijo</span>
          <input className="ck-input cfg-mono" style={{ textTransform: 'uppercase' }} maxLength={10} placeholder="CERT" value={s.b<string>('cert_prefijo')} onChange={(e) => s.poner('cert_prefijo', e.target.value)} />
          <small className="cfg-hint">Letras, números y guiones (máx. 10)</small></label>
        <label className="ck-field"><span className="ck-lbl">Empezar desde</span>
          <input type="number" className="ck-input" min={1} value={s.b<number>('cert_numero_inicio')} onChange={(e) => s.poner('cert_numero_inicio', Number(e.target.value) || 1)} />
          <small className="cfg-hint">Solo cuenta si es mayor que el último emitido</small></label>
        <label className="ck-field cfg-full"><span className="ck-lbl">Formato</span>
          <input ref={ref} className={`ck-input cfg-mono${x.valido ? '' : ' cfg-mal'}`} maxLength={60} spellCheck={false} value={fmt} onChange={(e) => poner(e.target.value)} />
          <div className="cfg-ct-fichas" role="group" aria-label="Insertar en el formato">
            {FICHAS.map(([v, l, ej]) => <button key={v} type="button" onClick={() => insertar(v)}>{l}{ej && <em>{ej}</em>}</button>)}
            <span className="cfg-ct-fichas__sep" />
            <button type="button" onClick={() => digitos(-1)} title="Un dígito menos">− dígito</button>
            <button type="button" onClick={() => digitos(1)} title="Un dígito más">+ dígito</button>
            <button type="button" className="is-alt" onClick={() => poner(CERT_FMT)} title="Volver al de siempre">El de siempre</button>
          </div>
          <small className="cfg-hint">{x.valido
            ? <>Los próximos: <span className="cfg-mono">{[x.num(x.n), x.num(x.n + 1), x.num(x.n + 2)].join(' · ')}</span>{x.guardar && <> (se guardará como {x.guardar})</>}
              {!x.mismo && <> · Con el formato nuevo la cuenta empieza en {x.n}</>}</>
            : <><b className="cfg-ct-mal">Ese formato no sirve</b>: lleva un solo correlativo {'{NNN…}'} y solo {'{PREFIJO}'}, {'{YYYY}'}, {'{YY}'} o {'{MM}'}. Si lo guardas así se usará el de siempre.</>}</small>
        </label>
      </div>
    </Tarjeta>
  );
}

export function Vigencia({ s }: { s: Seccion }) {
  const v = s.b<number>('cert_vigencia_default_dias'), poner = (n: number) => s.poner('cert_vigencia_default_dias', Math.max(1, Math.min(365, Math.round(n) || 1)));
  const d = new Date(); d.setDate(d.getDate() + v);
  return (
    <Tarjeta id="cfgCtVig" icono="timer" tinte="emerald" titulo="Vigencia por defecto" desc="Con cuántos días abre el formulario de emisión. Se puede cambiar en cada certificado.">
      <div className="cfg-ct-vig__top">
        <input type="number" className="ck-input cfg-ct-vig__n" min={1} max={365} value={v} onChange={(e) => poner(Number(e.target.value))} aria-label="Días de vigencia" /> <span>días</span>
        <div className="cfg-ct-chips" role="group" aria-label="Días frecuentes">{[15, 30, 60, 90, 180, 365].map((k) => <button key={k} type="button" className={k === v ? 'is-on' : ''} onClick={() => poner(k)}>{k}</button>)}</div>
      </div>
      <input type="range" min={1} max={365} value={v} onChange={(e) => poner(Number(e.target.value))} aria-label="Días de vigencia" />
      <div className="cfg-ct-vig__linea"><span>Emitido hoy</span><span className="cfg-ct-vig__barra"><i style={{ width: `${Math.min(100, Math.round((v / 365) * 100))}%` }} /></span>
        <span>Vence el <b>{d.toLocaleDateString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric' })}</b></span></div>
    </Tarjeta>
  );
}
