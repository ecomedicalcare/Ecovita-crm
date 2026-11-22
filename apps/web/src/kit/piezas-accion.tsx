import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cedulaValida } from '@ecovita/shared';
import { clasesBoton, type VarianteBoton } from './Boton';
import { Icono } from './Icono';

/**
 * Piezas de acción y validación elegidas por Carlos (galería, 22-nov-2026): BotonAvance, BotonMantener, SelloValidado
 * (rectangular y pequeño como el del recibo de cierre), BarraViva, FlujoPaciente, CampoValidado (+ validadores),
 * FuerzaClave, InsigniaVerificado e IndicadorVivo. Con el acento del módulo, claro y oscuro, táctil y sin animación si se pide.
 */

/** Botón que muestra su avance: «Guardando…» con giro y «Listo ✓» al terminar; no se puede tocar dos veces. */
export function BotonAvance({ onClick, children, icono, variante = 'primary', tamano, ocupadoTexto = 'Guardando…', listoTexto = 'Listo', disabled }:
  { onClick: () => Promise<unknown> | unknown; children: ReactNode; icono?: string; variante?: VarianteBoton; tamano?: 'sm' | 'lg'; ocupadoTexto?: string; listoTexto?: string; disabled?: boolean }) {
  const [fase, setFase] = useState<'quieto' | 'ocupado' | 'listo'>('quieto');
  const vivo = useRef(true);
  useEffect(() => () => { vivo.current = false; }, []);
  const tocar = async () => {
    if (fase !== 'quieto') return;
    setFase('ocupado');
    try { await onClick(); if (!vivo.current) return; setFase('listo'); window.setTimeout(() => vivo.current && setFase('quieto'), 1400); }
    catch { if (vivo.current) setFase('quieto'); }
  };
  return (
    <button type="button" className={`${clasesBoton(fase === 'listo' ? 'ok' : variante, tamano)} ck-bav is-${fase}`} disabled={disabled}
      aria-busy={fase === 'ocupado' || undefined} aria-live="polite" onClick={() => void tocar()}>
      {fase === 'ocupado' ? <><span className="ck-bav__giro" aria-hidden="true" />{ocupadoTexto}</> : fase === 'listo' ? <><Icono n="check" />{listoTexto}</> : <>{icono && <Icono n={icono} />}{children}</>}
    </button>
  );
}

/** Mantener para confirmar (lo peligroso: anular, eliminar, cerrar caja). Con el dedo, el mouse o Espacio / Enter sostenido. */
export function BotonMantener({ onConfirmar, children, icono = 'trash-2', ms = 1000, disabled }: { onConfirmar: () => void; children: ReactNode; icono?: string; ms?: number; disabled?: boolean }) {
  const [p, setP] = useState(0);
  const t0 = useRef(0), raf = useRef(0), hecho = useRef(false);
  const parar = () => { cancelAnimationFrame(raf.current); if (!hecho.current) setP(0); };
  const empezar = () => {
    if (disabled || raf.current && p > 0) return;
    hecho.current = false; t0.current = performance.now();
    const paso = () => {
      const k = Math.min(1, (performance.now() - t0.current) / ms);
      setP(k);
      if (k >= 1) { hecho.current = true; try { navigator.vibrate?.(30); } catch { /* sin vibración */ } onConfirmar(); window.setTimeout(() => { hecho.current = false; setP(0); }, 900); return; }
      raf.current = requestAnimationFrame(paso);
    };
    raf.current = requestAnimationFrame(paso);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return (
    <button type="button" className={`ck-hold${p >= 1 ? ' is-listo' : ''}`} disabled={disabled} style={{ ['--hp' as string]: p }}
      aria-label={`${typeof children === 'string' ? children : 'Confirmar'} (mantén presionado)`}
      onPointerDown={empezar} onPointerUp={parar} onPointerLeave={parar} onPointerCancel={parar} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); empezar(); } }}
      onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') parar(); }}>
      <i aria-hidden="true" /><span><Icono n={p >= 1 ? 'check' : icono} />{children}</span>
    </button>
  );
}

/** Sello «VALIDADO» rectangular y pequeño, como el del recibo de cierre de caja: cae con efecto de sellado. */
export function SelloValidado({ texto = 'VALIDADO', detalle, tono = 'acento', cae = true }: { texto?: string; detalle?: ReactNode; tono?: 'acento' | 'ok' | 'peligro'; cae?: boolean }) {
  return (
    <span className={`ck-sello is-${tono}${cae ? ' is-cae' : ''}`} role="img" aria-label={`${texto}${typeof detalle === 'string' ? ` · ${detalle}` : ''}`}>
      <span className="ck-sello__s"><span className="ck-sello__ok" aria-hidden="true">✓</span>{texto}</span>
      {detalle && <span className="ck-sello__f">{detalle}</span>}
    </span>
  );
}

/** Barra de progreso viva: se llena con un brillo que corre; texto y porcentaje debajo. */
export function BarraViva({ valor, max = 100, texto, listo }: { valor: number; max?: number; texto?: ReactNode; listo?: ReactNode }) {
  const pct = Math.max(0, Math.min(100, Math.round((valor / (max || 1)) * 100)));
  return (
    <div className={`ck-barrav${pct >= 100 ? ' is-listo' : ''}`}>
      <div className="ck-barrav__p" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><i style={{ width: `${pct}%` }} /></div>
      <small><span>{pct >= 100 && listo ? listo : texto}</span><b>{pct}%</b></small>
    </div>
  );
}

/** Flujo del paciente en vivo (Recepción → Triaje → Consulta → Caja): lo hecho con ✓, el paso actual late. */
export function FlujoPaciente({ pasos, actual }: { pasos: string[]; actual: number }) {
  return (
    <ol className="ck-flujo" aria-label="Avance del paciente">
      {pasos.map((p, i) => (
        <li key={p} className={`ck-flujo__n${i < actual ? ' is-ok' : i === actual ? ' is-on' : ''}`} aria-current={i === actual ? 'step' : undefined}>
          {i > 0 && <span className="ck-flujo__c" aria-hidden="true"><b /></span>}
          <span className="ck-flujo__p"><i>{i < actual ? <Icono n="check" /> : i + 1}</i>{p}</span>
        </li>))}
    </ol>
  );
}

/** Validadores para CampoValidado: devuelven null mientras falte, o { ok, msg }. */
export type ResultadoValidacion = { ok: boolean; msg: string } | null;
export const validar = {
  cedula: (v: string): ResultadoValidacion => { const d = v.replace(/\D/g, ''); if (!d) return null; if (d.length < 11) return { ok: false, msg: `Faltan ${11 - d.length} dígitos` };
    return cedulaValida(d) ? { ok: true, msg: 'Cédula válida' } : { ok: false, msg: 'El dígito final no cuadra: revisa los números' }; },
  correo: (v: string): ResultadoValidacion => (!v.trim() ? null : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? { ok: true, msg: 'Correo válido' } : { ok: false, msg: 'Falta la @ o el dominio (ej.: nombre@correo.com)' }),
  telefono: (v: string): ResultadoValidacion => { const d = v.replace(/\D/g, ''); if (!d) return null; return d.length === 10 && /^8[024]9/.test(d) ? { ok: true, msg: 'Teléfono válido' } : { ok: false, msg: 'Debe tener 10 dígitos y empezar por 809, 829 u 849' }; },
  rnc: (v: string): ResultadoValidacion => { const d = v.replace(/\D/g, ''); if (!d) return null; return d.length === 9 || d.length === 11 ? { ok: true, msg: d.length === 9 ? 'RNC de 9 dígitos' : 'Cédula como RNC' } : { ok: false, msg: 'El RNC tiene 9 dígitos (u 11 si es una cédula)' }; },
};

/** Campo que valida en vivo: ✓ o ✕ dentro del campo y el motivo debajo, mientras se escribe. */
export function CampoValidado({ id, etiqueta, valor, onCambio, regla, placeholder, modo, mascara }:
  { id: string; etiqueta: string; valor: string; onCambio: (v: string) => void; regla: (v: string) => ResultadoValidacion; placeholder?: string; modo?: 'numeric' | 'email' | 'tel' | 'text'; mascara?: (v: string) => string }) {
  const r = regla(valor);
  return (
    <div className={`ck-field ck-valida${r ? (r.ok ? ' is-ok' : ' is-mal') : ''}`}>
      <label className="ck-label" htmlFor={id}>{etiqueta}</label>
      <div className="ck-valida__c">
        <input id={id} className="ck-input" value={valor} placeholder={placeholder} inputMode={modo} aria-invalid={r ? !r.ok : undefined} aria-describedby={`${id}-v`}
          onChange={(e) => onCambio(mascara ? mascara(e.target.value) : e.target.value)} />
        {r && <span className="ck-valida__i" aria-hidden="true"><Icono n={r.ok ? 'check' : 'x'} /></span>}
      </div>
      <small id={`${id}-v`} className="ck-valida__m" aria-live="polite">{r?.msg ?? ''}</small>
    </div>
  );
}

/** Fuerza de la contraseña: cuatro barras y qué falta para que sea segura. */
export function FuerzaClave({ clave }: { clave: string }) {
  const faltan = [clave.length < 8 && '8 caracteres', !(/[A-Z]/.test(clave) && /[a-z]/.test(clave)) && 'mayúsculas y minúsculas', !/\d/.test(clave) && 'un número', !/[^A-Za-z0-9]/.test(clave) && 'un símbolo'].filter(Boolean) as string[];
  const n = clave ? 4 - faltan.length : 0;
  return (
    <div className={`ck-fuerza is-${n}`} aria-live="polite">
      <div className="ck-fuerza__m" aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} className={i < n ? 'on' : ''} />)}</div>
      <small>{!clave ? 'Usa 8 o más caracteres' : n >= 4 ? 'Contraseña segura' : `Falta: ${faltan.join(', ')}`}</small>
    </div>
  );
}

/** Insignia «verificado»: marca con una onda suave. */
export function InsigniaVerificado({ children = 'Verificado' }: { children?: ReactNode }) {
  return <span className="ck-verif"><i aria-hidden="true"><Icono n="check" /></i>{children}</span>;
}

/** Indicador «en vivo»: punto que late (el dato se actualiza solo). */
export function IndicadorVivo({ children = 'En vivo', apagado }: { children?: ReactNode; apagado?: boolean }) {
  return <span className={`ck-vivo${apagado ? ' is-off' : ''}`}><i aria-hidden="true" />{children}</span>;
}
