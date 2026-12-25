import { cloneElement, isValidElement, useId, useRef, useState, type ReactNode } from 'react';
import type { ImagenClinica } from '@ecovita/shared';
import { CampoArea, Boton, Campo as CampoKit, Icono, confirmar, toast } from '@/kit';
import { urlArchivo } from '@/lib/archivos';
import { cn } from '@/lib/utils';
import * as api from '../api';
import type { BorradorCl } from './useBorradorCl';

/**
 * Piezas de las tarjetas de Configuraciones (cfg-card del CRM): encabezado con el ícono teñido, título y explicación;
 * campos con su ayuda; la caja de imagen con «Seleccionar» / quitar y las medidas.
 */
export const TINTE: Record<string, string> = { blue: '#0073e6', violet: '#7c3aed', emerald: '#10b981', amber: '#f59e0b', rose: '#ef4444', teal: '#14b8a6' };

export function Tarjeta({ id, icono, tinte = 'blue', titulo, desc, extra, children, className = '' }:
  { id?: string; icono: string; tinte?: keyof typeof TINTE; titulo: ReactNode; desc?: ReactNode; extra?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`ck-card cfg-card ${className}`} id={id}>
      <header className="cfg-card__head">
        <span className="cfg-card__ico" style={{ ['--t' as string]: TINTE[tinte] }}><Icono n={icono} /></span>
        <div className="cfg-card__tit"><h3>{titulo}</h3>{desc && <p>{desc}</p>}</div>
        {extra}
      </header>
      <div className="cfg-card__body">{children}</div>
    </section>
  );
}

type Txt = 'clinic_name' | 'clinic_nombre_com' | 'clinic_rnc' | 'clinic_especialidad' | 'clinic_address' | 'clinic_habilitacion' | 'clinic_maps_url' | 'clinic_phone'
  | 'clinic_whatsapp' | 'clinic_email' | 'clinic_website' | 'clinic_slogan' | 'clinic_facebook' | 'clinic_instagram' | 'clinic_twitter' | 'clinic_tiktok'
  | 'clinic_director' | 'clinic_exequatur' | 'clinic_director_cmd' | 'clinic_director_cargo';

export function Campo({ b, k, etiqueta, req, nuevo, hint, ph, tipo = 'text', max, area, full, estado }:
  { b: BorradorCl; k: Txt; etiqueta: string; req?: boolean; nuevo?: boolean; hint?: ReactNode; ph?: string; tipo?: string; max?: number; area?: boolean; full?: boolean; estado?: 'bien' | 'mal' | '' }) {
  const v = b.aj![k], cambio = b.cambios.includes(k);
  const cls = `ck-input${estado ? ` cfg-${estado}` : ''}${cambio ? ' cfg-cambio' : ''}`;
  return (
    <label className={`ck-field${full ? ' cfg-full' : ''}`}>
      <span className="ck-lbl">{etiqueta}{req && <span className="cfg-req"> *</span>}{nuevo && <span className="cfg-nuevo">Nuevo</span>}</span>
      {area
        ? <CampoArea claseEntrada={cambio ? 'cfg-cambio' : undefined} rows={2} value={v} maxLength={max ?? 1000} onChange={(e) => b.poner(k, e.target.value)} />
        : <CampoKit type={tipo} claseEntrada={cls} value={v} maxLength={max ?? 255} placeholder={ph} required={req} onChange={(e) => b.poner(k, e.target.value)} />}
      {hint && <small className="cfg-hint">{hint}</small>}
    </label>
  );
}

type Num = 'logo_sidebar_width_px' | 'logo_sidebar_height_px' | 'logoadmin_width_px' | 'logoadmin_height_px' | 'clinic_logo_width_mm' | 'clinic_logo_height_mm' | 'clinic_sello_size_mm';
export function Medida({ b, k, etiqueta, min, max }: { b: BorradorCl; k: Num; etiqueta: string; min: number; max: number }) {
  return (
    <label className="cfg-dim"><span className="ck-lbl">{etiqueta}</span>
      <input type="number" className={`ck-input${b.cambios.includes(k) ? ' cfg-cambio' : ''}`} min={min} max={max} value={b.aj![k]}
        onChange={(e) => b.poner(k, Number(e.target.value))}
        onBlur={(e) => b.poner(k, Math.max(min, Math.min(max, Math.round(Number(e.target.value)) || min)))} /></label>
  );
}

/** src para <img>: data URI (subida en Ecognia) o la ruta del CRM. */
export const srcImg = (r: string | null | undefined) => (!r ? null : r.startsWith('data:') ? r : urlArchivo(r));

export function Imagen({ clave, src, onCambio, titulo, hint, oscuro, circulo, firma, vacio = 'hospital', extra }:
  { clave: ImagenClinica; src: string | null; onCambio: (src: string | null) => void; titulo?: string; hint: ReactNode; oscuro?: boolean; circulo?: boolean;
    firma?: boolean; vacio?: string; extra?: ReactNode }) {
  const input = useRef<HTMLInputElement>(null);
  const [ocupado, setOcupado] = useState(false);
  const elegir = async (f: File | undefined) => {
    if (!f) return;
    setOcupado(true);
    try { const r = await api.subirImagen(clave, f, firma || circulo ? 900 : 1200); onCambio(r.imagen); toast('ok', r.mensaje); }
    catch (e) { toast('error', (e as Error).message); }
    finally { setOcupado(false); if (input.current) input.current.value = ''; }
  };
  const quitar = async () => {
    if (!(await confirmar({ title: '¿Quitar la imagen?', html: 'Los documentos dejarán de mostrarla. Se puede deshacer desde el Centro de configuración.', confirmButtonText: 'Quitar' })).isConfirmed) return;
    try { const r = await api.quitarImagen(clave); onCambio(null); toast('ok', r.mensaje); } catch (e) { toast('error', (e as Error).message); }
  };
  const s = srcImg(src);
  return (
    <div className="cfg-img">
      {titulo && <span className="ck-lbl">{titulo}</span>}
      <div className="cfg-img__fila">
        <div className={`cfg-img__prev${oscuro ? ' is-oscuro' : ''}${circulo ? ' is-circulo' : ''}${firma ? ' is-firma' : ''}`}>
          {s ? <img src={s} alt="" /> : firma ? <span className="cfg-hint">Sin firma cargada</span> : <Icono n={vacio} />}
        </div>
        <div className="cfg-img__acc">
          <div className="cfg-img__btns">
            <Boton variante="ghost" tamano="sm" icono="folder-open" ocupado={ocupado} onClick={() => input.current?.click()}>Seleccionar</Boton>
            {extra}
            {s && <Boton variante="danger" tamano="sm" icono="trash-2" onClick={() => void quitar()} aria-label="Quitar imagen" />}
          </div>
          <small className="cfg-hint">{hint}</small>
          <input ref={input} type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={(e) => void elegir(e.target.files?.[0])} />
        </div>
      </div>
    </div>
  );
}

/** Interruptor en fila (cfg-toggle-row): título y explicación a la izquierda. */
/**
 * `apagada`: la opción depende de otra que está apagada (Carlos, 13-dic). Se atenúan el título y el control; la nota (`desc`)
 * queda legible porque dice de qué depende, y el control la anuncia con aria-describedby.
 */
export function Fila({ titulo, desc, apagada, children }: { titulo: ReactNode; desc: ReactNode; apagada?: boolean; children: ReactNode }) {
  const id = useId();
  const control = isValidElement<{ 'aria-describedby'?: string }>(children) ? cloneElement(children, { 'aria-describedby': `${id}-d` }) : children;
  return (
    <div className="cfg-fila" role="group" aria-labelledby={`${id}-t`}>
      <div><h4 id={`${id}-t`} className={cn(apagada && 'opacity-50')}>{titulo}</h4><p id={`${id}-d`}>{desc}</p></div>
      {apagada ? <div className="opacity-50">{control}</div> : control}
    </div>
  );
}
