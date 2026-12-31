import { cloneElement, isValidElement, useId, useRef, useState, type ReactNode } from 'react';
import type { ImagenClinica } from '@ecovita/shared';
import { CampoArea, Boton, Campo as CampoKit, Icono, Rotulo, Tarjeta as TarjetaKit, confirmar, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { ANCHO, AYUDA, BIEN, BOTONES, CAMBIO, DESTINO, ICONO_TONO, MAL } from '../clases';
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
    <TarjetaKit libre id={id} clase={cn('overflow-hidden', id && DESTINO, className)}>
      {/* Con id es destino del índice de la sección: al saltar, el título queda debajo de la barra y del índice (31-dic-2026) */}
      {/* El botón de la derecha baja a su propia línea si no cabe junto al texto (Carlos, 27-nov-2026) */}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border px-6 py-4 max-sm:px-4">
        <span className={ICONO_TONO} style={{ ['--k' as string]: TINTE[tinte] }}><Icono n={icono} /></span>
        <div className="min-w-0 flex-1 basis-68"><h3 className="m-0 text-base font-bold">{titulo}</h3>{desc && <p className="m-0 mt-1 text-sm text-muted-foreground">{desc}</p>}</div>
        {extra && <div className="ml-auto flex max-w-full flex-none flex-wrap gap-2 max-sm:w-full max-sm:*:flex-1">{extra}</div>}
      </header>
      <div className="flex min-w-0 flex-col gap-6 p-6 max-sm:p-4">{children}</div>
    </TarjetaKit>
  );
}

type Txt = 'clinic_name' | 'clinic_nombre_com' | 'clinic_rnc' | 'clinic_especialidad' | 'clinic_address' | 'clinic_habilitacion' | 'clinic_maps_url' | 'clinic_phone'
  | 'clinic_whatsapp' | 'clinic_email' | 'clinic_website' | 'clinic_slogan' | 'clinic_facebook' | 'clinic_instagram' | 'clinic_twitter' | 'clinic_tiktok'
  | 'clinic_director' | 'clinic_exequatur' | 'clinic_director_cmd' | 'clinic_director_cargo';

export function Campo({ b, k, etiqueta, req, nuevo, hint, ph, tipo = 'text', max, area, full, estado }:
  { b: BorradorCl; k: Txt; etiqueta: string; req?: boolean; nuevo?: boolean; hint?: ReactNode; ph?: string; tipo?: string; max?: number; area?: boolean; full?: boolean; estado?: 'bien' | 'mal' | '' }) {
  const v = b.aj![k], cambio = b.cambios.includes(k);
  const rot = <>{etiqueta}{nuevo && <Insignia tono="info" className="ml-1">Nuevo</Insignia>}</>;
  const m = { etiqueta: rot, obligatorio: req, ayuda: hint, className: full ? ANCHO : undefined };
  return area
    ? <CampoArea {...m} claseEntrada={cn(cambio && CAMBIO)} rows={2} value={v} maxLength={max ?? 1000} onChange={(e) => b.poner(k, e.target.value)} />
    : <CampoKit {...m} type={tipo} claseEntrada={cn(estado === 'bien' && BIEN, estado === 'mal' && MAL, cambio && CAMBIO)} value={v} maxLength={max ?? 255} placeholder={ph} required={req} onChange={(e) => b.poner(k, e.target.value)} />;
}

type Num = 'logo_sidebar_width_px' | 'logo_sidebar_height_px' | 'logoadmin_width_px' | 'logoadmin_height_px' | 'clinic_logo_width_mm' | 'clinic_logo_height_mm' | 'clinic_sello_size_mm';
export function Medida({ b, k, etiqueta, min, max }: { b: BorradorCl; k: Num; etiqueta: string; min: number; max: number }) {
  return (
    <CampoKit etiqueta={etiqueta} type="number" className="w-28 flex-none" claseEntrada={cn(b.cambios.includes(k) && CAMBIO)} min={min} max={max} value={b.aj![k]}
      onChange={(e) => b.poner(k, Number(e.target.value))}
      onBlur={(e) => b.poner(k, Math.max(min, Math.min(max, Math.round(Number(e.target.value)) || min)))} />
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
    <div className="flex min-w-0 flex-col gap-2">
      {titulo && <Rotulo>{titulo}</Rotulo>}
      <div className="flex min-w-0 items-center gap-4 max-sm:flex-col max-sm:items-start">
        <div className={cn('grid flex-none place-items-center overflow-hidden border border-border text-muted-foreground p-1 [&_img]:max-h-full [&_img]:max-w-full [&_img]:object-contain',
          circulo ? 'size-18 rounded-full' : firma ? 'h-18 w-44 rounded-lg' : 'h-16 w-22 rounded-lg',
          oscuro ? 'border-cfg-oscuro-borde bg-cfg-oscuro text-cfg-oscuro-texto' : firma ? 'bg-white' : 'bg-cuadros')}>
          {s ? <img src={s} alt="" /> : firma ? <span className={AYUDA}>Sin firma cargada</span> : <Icono n={vacio} />}
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <div className={BOTONES}>
            <Boton variante="ghost" tamano="sm" icono="folder-open" ocupado={ocupado} onClick={() => input.current?.click()}>Seleccionar</Boton>
            {extra}
            {s && <Boton variante="danger" tamano="sm" icono="trash-2" onClick={() => void quitar()} aria-label="Quitar imagen" />}
          </div>
          <small className={AYUDA}>{hint}</small>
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
    <div className="flex min-w-0 items-center justify-between gap-4 rounded-md bg-muted/60 p-4 max-sm:flex-col max-sm:items-start" role="group" aria-labelledby={`${id}-t`}>
      <div className="min-w-0"><h4 id={`${id}-t`} className={cn('m-0 flex items-center gap-2 text-sm font-semibold', apagada && 'opacity-50')}>{titulo}</h4><p id={`${id}-d`} className="m-0 mt-1 text-xs text-muted-foreground">{desc}</p></div>
      {apagada ? <div className="opacity-50">{control}</div> : control}
    </div>
  );
}
