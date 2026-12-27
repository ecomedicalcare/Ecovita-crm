import { Campo, CampoNumero } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { useRef } from 'react';
import { CERT_FMT, formatoCertValido, partesCert, prefijoCert } from '@ecovita/shared';
import { Tarjeta } from '../empresa/piezas';
import { Rango } from './Rango';
import type { Seccion } from './useSeccion';
import { AYUDA, CAMPOS, CHIPS } from '../clases';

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
      <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl border border-dashed border-primary/50 bg-primary/8 px-4 py-3" aria-live="polite">
        <span className="font-mono text-xl font-bold text-primary dark:text-primary-claro">{x.num(x.n)}</span><small className="text-muted-foreground">Se reinicia {x.reinicio}</small></div>
      <div className={CAMPOS}>
        <Campo etiqueta="Prefijo" ayuda="Letras, números y guiones (máx. 10)" claseEntrada="font-mono uppercase" maxLength={10} placeholder="CERT" value={s.b<string>('cert_prefijo')} onChange={(e) => s.poner('cert_prefijo', e.target.value)} />
        <CampoNumero etiqueta="Empezar desde" ayuda="Solo cuenta si es mayor que el último emitido" min={1} valor={s.b<number>('cert_numero_inicio')} onCambiar={(v) => s.poner('cert_numero_inicio', Number(v) || 1)} />
        <div className="flex min-w-0 flex-col gap-2 sm:col-span-2">
          <Campo ref={ref} etiqueta="Formato" claseEntrada="font-mono" maxLength={60} spellCheck={false} value={fmt} onChange={(e) => poner(e.target.value)}
            error={x.valido ? null : 'Ese formato no sirve: lleva un solo correlativo {NNN…} y solo {PREFIJO}, {YYYY}, {YY} o {MM}. Si lo guardas así se usará el de siempre.'} />
          <div className={CHIPS} role="group" aria-label="Insertar en el formato">
            {FICHAS.map(([v, l, ej]) => <Chip key={v} onClick={() => insertar(v)}>{l}{ej && <em className="font-normal text-muted-foreground not-italic">{ej}</em>}</Chip>)}
            <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
            <Chip onClick={() => digitos(-1)} title="Un dígito menos">− dígito</Chip>
            <Chip onClick={() => digitos(1)} title="Un dígito más">+ dígito</Chip>
            <Chip onClick={() => poner(CERT_FMT)} title="Volver al de siempre">El de siempre</Chip>
          </div>
          {x.valido && <small className={AYUDA}>Los próximos: <span className="font-mono">{[x.num(x.n), x.num(x.n + 1), x.num(x.n + 2)].join(' · ')}</span>{x.guardar && <> (se guardará como {x.guardar})</>}
            {!x.mismo && <> · Con el formato nuevo la cuenta empieza en {x.n}</>}</small>}
        </div>
      </div>
    </Tarjeta>
  );
}

export function Vigencia({ s }: { s: Seccion }) {
  const v = s.b<number>('cert_vigencia_default_dias'), poner = (n: number) => s.poner('cert_vigencia_default_dias', Math.max(1, Math.min(365, Math.round(n) || 1)));
  const d = new Date(); d.setDate(d.getDate() + v);
  return (
    <Tarjeta id="cfgCtVig" icono="timer" tinte="emerald" titulo="Vigencia por defecto" desc="Con cuántos días abre el formulario de emisión. Se puede cambiar en cada certificado.">
      <Rango s={s} k="cert_vigencia_default_dias" min={1} max={365} paso={1} unidad="días" etiqueta="Días de vigencia" />
      <div className={CHIPS} role="group" aria-label="Días frecuentes">{[15, 30, 60, 90, 180, 365].map((k) => <Chip key={k} seleccionado={k === v} onClick={() => poner(k)}>{k} días</Chip>)}</div>
      <p className="m-0 text-sm text-muted-foreground">Emitido hoy, vence el <b className="text-foreground">{d.toLocaleDateString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric' })}</b></p>
    </Tarjeta>
  );
}
