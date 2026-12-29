import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cedulaValida } from '@ecovita/shared';
import { clasesBoton, type VarianteBoton } from './Boton';
import { Icono } from './Icono';
import { cn } from '@/lib/utils';
import * as C from './piezas-accion-clases';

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
    <button type="button" className={cn(clasesBoton(fase === 'listo' ? 'ok' : variante, tamano), 'min-w-36 justify-center')} disabled={disabled}
      aria-busy={fase === 'ocupado' || undefined} aria-live="polite" onClick={() => void tocar()}>
      {fase === 'ocupado' ? <><span className={C.GIRO} aria-hidden="true" />{ocupadoTexto}</> : fase === 'listo' ? <><Icono n="check" className="animable:animate-pz-pop" />{listoTexto}</> : <>{icono && <Icono n={icono} />}{children}</>}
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
    <button type="button" className={cn(C.HOLD, p >= 1 && 'bg-tl-danger text-white')} disabled={disabled} style={{ ['--hp' as string]: p }}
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
    <span className={cn(C.SELLO, C.SELLO_TONO[tono])} role="img" aria-label={`${texto}${typeof detalle === 'string' ? ` · ${detalle}` : ''}`}>
      <span className={cn(C.SELLO_S, cae && 'animable:animate-sello-cae')}><span className="text-[1.12em] tracking-normal" aria-hidden="true">✓</span>{texto}</span>
      {detalle && <span className={cn(C.SELLO_F, cae && 'animable:animate-sello-f')}>{detalle}</span>}
    </span>
  );
}

/** Barra de progreso viva: se llena con un brillo que corre; texto y porcentaje debajo. */
export function BarraViva({ valor, max = 100, texto, listo }: { valor: number; max?: number; texto?: ReactNode; listo?: ReactNode }) {
  const pct = Math.max(0, Math.min(100, Math.round((valor / (max || 1)) * 100)));
  return (
    <div className="grid min-w-0 gap-1.5">
      <div className={C.BARRA_P} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><i className={cn(C.BARRA_I, pct >= 100 ? 'bg-tl-ok' : C.BARRA_VIVA)} style={{ width: `${pct}%` }} /></div>
      <small className={C.BARRA_PIE}><span>{pct >= 100 && listo ? listo : texto}</span><b>{pct}%</b></small>
    </div>
  );
}

/** Flujo del paciente en vivo (Recepción → Triaje → Consulta → Caja): lo hecho con ✓, el paso actual late. */
export function FlujoPaciente({ pasos, actual }: { pasos: string[]; actual: number }) {
  return (
    <ol className="m-0 flex w-full min-w-0 list-none items-start p-0" aria-label="Avance del paciente">
      {pasos.map((p, i) => (
        <li key={p} className={C.FLUJO_N} data-e={i < actual ? 'ok' : i === actual ? 'on' : undefined} aria-current={i === actual ? 'step' : undefined}>
          {i > 0 && <span className={C.FLUJO_C} aria-hidden="true"><b className={C.FLUJO_B} /></span>}
          <span className={C.FLUJO_P}><i className={C.FLUJO_I}>{i < actual ? <Icono n="check" /> : i + 1}</i>{p}</span>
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
    <div className="ck-field">
      <label className="ck-label" htmlFor={id}>{etiqueta}</label>
      <div className="relative">
        <input id={id} className={cn('ck-input pr-[2.3rem]', r && (r.ok ? 'border-tl-ok' : 'border-tl-danger'))} value={valor} placeholder={placeholder} inputMode={modo} aria-invalid={r ? !r.ok : undefined} aria-describedby={`${id}-v`}
          onChange={(e) => onCambio(mascara ? mascara(e.target.value) : e.target.value)} />
        {r && <span className={cn(C.VALIDA_I, r.ok ? 'bg-tl-ok' : 'bg-tl-danger')} aria-hidden="true"><Icono n={r.ok ? 'check' : 'x'} /></span>}
      </div>
      <small id={`${id}-v`} className={cn('min-h-[1em] text-pz-72', !r ? 'text-muted-foreground' : r.ok ? 'text-tl-ok' : 'text-tl-danger')} aria-live="polite">{r?.msg ?? ''}</small>
    </div>
  );
}

/** Fuerza de la contraseña: cuatro barras y qué falta para que sea segura. */
export function FuerzaClave({ clave }: { clave: string }) {
  const faltan = [clave.length < 8 && '8 caracteres', !(/[A-Z]/.test(clave) && /[a-z]/.test(clave)) && 'mayúsculas y minúsculas', !/\d/.test(clave) && 'un número', !/[^A-Za-z0-9]/.test(clave) && 'un símbolo'].filter(Boolean) as string[];
  const n = clave ? 4 - faltan.length : 0;
  return (
    <div className="grid gap-1.25" aria-live="polite">
      <div className="grid grid-cols-4 gap-g4" aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} className={cn(C.FUERZA_I, i < n && C.FUERZA_ON[n])} />)}</div>
      <small className={cn('text-pz-72', n >= 4 ? 'text-tl-ok' : 'text-muted-foreground')}>{!clave ? 'Usa 8 o más caracteres' : n >= 4 ? 'Contraseña segura' : `Falta: ${faltan.join(', ')}`}</small>
    </div>
  );
}

/** Insignia «verificado»: marca con una onda suave. */
export function InsigniaVerificado({ children = 'Verificado' }: { children?: ReactNode }) {
  return <span className={C.VERIF}><i className={C.VERIF_I} aria-hidden="true"><Icono n="check" /></i>{children}</span>;
}

/** Indicador «en vivo»: punto verde quieto (el dato se actualiza solo; sin latido: un solo movimiento continuo por pantalla, HOM-010). */
export function IndicadorVivo({ children = 'En vivo', apagado }: { children?: ReactNode; apagado?: boolean }) {
  return <span className="inline-flex items-center gap-[.45rem] text-pz-76 font-bold text-foreground"><i className={cn(C.VIVO_I, apagado ? 'bg-muted-foreground' : 'bg-vivo')} aria-hidden="true" />{children}</span>;
}
