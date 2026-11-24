import { useRef } from 'react';
import { Icono } from '@/kit';
import type { Seccion } from '../secciones/useSeccion';

/** Piezas de formulario del Communication Hub: campo de texto/secreto y plantilla de mensaje con variables y vista previa. */
export function Campo({ s, k, l, tipo = 'text', ph, h, secreto }: { s: Seccion; k: string; l: string; tipo?: string; ph?: string; h?: string; secreto?: boolean }) {
  const guardado = secreto && (s.d?.extra as { secretos?: Record<string, boolean> } | undefined)?.secretos?.[k];
  return <label className="ck-field"><span className="ck-lbl">{l}{guardado ? ' · guardado' : ''}</span>
    <input className="ck-input" type={secreto ? 'password' : tipo} value={s.b<string>(k) ?? ''} spellCheck={false}
      placeholder={guardado ? '•••••••• (vacío = no cambiarlo)' : ph} autoComplete={secreto ? 'new-password' : 'off'}
      onChange={(e) => s.poner(k, tipo === 'number' ? Number(e.target.value) : e.target.value)} />
    {(h || secreto) && <small className="cfg-hint">{h}{secreto ? `${h ? ' ' : ''}Por seguridad nunca se muestra; vacío = se conserva el actual.` : ''}</small>}</label>;
}

const rellenar = (t: string, ej: Record<string, string>) => Object.entries(ej).reduce((a, [k, v]) => a.replaceAll(`{${k}}`, v), t);

/** Plantilla con variables que se insertan donde está el cursor, contador (y bloques de SMS) y la vista previa con datos de ejemplo. */
export function Plantilla({ s, k, l, def, vars, ej, max, sms, filas = 3 }: { s: Seccion; k: string; l: string; def: string; vars: string[]; ej: Record<string, string>; max: number; sms?: boolean; filas?: number }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const v = s.b<string>(k) ?? '', texto = v || def;
  const poner = (x: string) => {
    const el = ref.current, ini = el?.selectionStart ?? v.length, fin = el?.selectionEnd ?? v.length, base = v || def;
    const n = (base.slice(0, ini) + `{${x}}` + base.slice(fin)).slice(0, max);
    s.poner(k, n);
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(ini + x.length + 2, ini + x.length + 2); });
  };
  const largo = rellenar(texto, ej).length, bloques = Math.max(1, Math.ceil(largo / 160));
  return (
    <div className="cfg-hub-pl">
      <label className="ck-field"><span className="ck-lbl">{l}</span>
        <textarea ref={ref} className="ck-input" rows={filas} maxLength={max} value={v} placeholder={def} onChange={(e) => s.poner(k, e.target.value)} /></label>
      <div className="cfg-hub-pl__pie">
        <span className="cfg-hub-pl__vars" aria-label="Insertar variable">{vars.map((x) => <button key={x} type="button" className="ck-chip" onClick={() => poner(x)}>{`{${x}}`}</button>)}</span>
        <small className={sms && bloques > 1 ? 'is-aviso' : ''}>{texto.length}/{max}{sms ? ` · ${bloques} SMS` : ''}</small>
      </div>
      {!v && <small className="cfg-hint">Vacío = se usa el texto de siempre (el que ves en gris).</small>}
      <div className="cfg-hub-burbuja" aria-label="Vista previa"><span><Icono n={sms ? 'smartphone' : 'message-circle'} /> Así lo recibe</span><p>{rellenar(texto, ej)}</p></div>
    </div>
  );
}
