import { useRef, useState } from 'react';
import { Campo as CampoKit, CampoArea, Icono } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import type { Seccion } from '../secciones/useSeccion';
import { AYUDA, CHIPS } from '../clases';
import { BURBUJA, PLANTILLA, PLANTILLA_PIE, contador } from './clases';

/** Piezas de formulario del Communication Hub: campo de texto/secreto y plantilla de mensaje con variables y vista previa. */
export function Campo({ s, k, l, tipo = 'text', ph, h, secreto }: { s: Seccion; k: string; l: string; tipo?: string; ph?: string; h?: string; secreto?: boolean }) {
  const guardado = secreto && (s.d?.extra as { secretos?: Record<string, boolean> } | undefined)?.secretos?.[k];
  // Chrome ignora autocomplete="off" junto a una contraseña y metía el correo del usuario en «Usuario SMTP» (31-dic-2026).
  // Un campo de solo lectura no se autorrellena: se abre al tocarlo (antes del foco, para que salga el teclado) o al llegar con Tab.
  const [cerrado, setCerrado] = useState(true), abrir = () => setCerrado(false);
  return <CampoKit etiqueta={`${l}${guardado ? ' · guardado' : ''}`} type={secreto ? 'password' : tipo} value={s.b<string>(k) ?? ''} spellCheck={false}
    placeholder={guardado ? '•••••••• (vacío = no cambiarlo)' : ph} autoComplete={secreto ? 'new-password' : 'off'}
    readOnly={cerrado} onPointerDown={abrir} onFocus={abrir} data-1p-ignore data-lpignore="true"
    onChange={(e) => s.poner(k, tipo === 'number' ? Number(e.target.value) : e.target.value)}
    ayuda={h || secreto ? `${h ?? ''}${secreto ? `${h ? ' ' : ''}Por seguridad nunca se muestra; vacío = se conserva el actual.` : ''}` : undefined} />;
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
    <div className={PLANTILLA}>
      <CampoArea etiqueta={<>{l}</>} claseEntrada="min-h-18 resize-y" ref={ref} rows={filas} maxLength={max} value={v} placeholder={def} onChange={(e) => s.poner(k, e.target.value)} />
      <div className={PLANTILLA_PIE}>
        <span className={CHIPS} aria-label="Insertar variable">{vars.map((x) => <Chip key={x} className="font-mono" onClick={() => poner(x)}>{`{${x}}`}</Chip>)}</span>
        <small className={contador(!!sms && bloques > 1)}>{texto.length}/{max}{sms ? ` · ${bloques} SMS` : ''}</small>
      </div>
      {!v && <small className={AYUDA}>Vacío = se usa el texto de siempre (el que ves en gris).</small>}
      <div className={BURBUJA} aria-label="Vista previa"><span><Icono n={sms ? 'smartphone' : 'message-circle'} /> Así lo recibe</span><p>{rellenar(texto, ej)}</p></div>
    </div>
  );
}
