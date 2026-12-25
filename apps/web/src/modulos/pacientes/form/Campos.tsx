import type { ReactNode } from 'react';
import { Alternar, Campo as CampoKit, CampoArea, Fecha, Icono, Seleccion, Tarjeta } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { cn } from '@/lib/utils';

/**
 * Piezas del formulario completo de Pacientes (Parte B, M1, 25-dic-2026): cada una es una pieza del kit con la forma
 * que piden los pasos (`Campo` texto, área o fecha; `Selector`; `Segmento` = Alternar; `Fichas` = chips) y `Paso`, la
 * tarjeta de cada paso con su número y la marca de hecho.
 */
interface PropsCampo {
  id: string;
  label: string;
  valor: string;
  poner: (v: string) => void;
  tipo?: string;
  max?: number;
  mono?: boolean;
  completo?: boolean;
  area?: number;
  lista?: string;
  modo?: 'numeric' | 'tel' | 'email' | 'text';
  /** Ayuda bajo el campo (la edad, si la cédula cuadra…). */
  extra?: ReactNode;
  obligatorio?: boolean;
  autoFocus?: boolean;
  maxFecha?: string;
}

/** Rejilla de los campos de un paso: dos columnas; en el celular, una. */
export const REJILLA = 'grid grid-cols-2 gap-4 max-md:grid-cols-1';

export function Campo({ id, label, valor, poner, tipo = 'text', max, mono, completo, area, lista, modo, extra, obligatorio, autoFocus, maxFecha }: PropsCampo) {
  const ancho = completo ? 'col-span-full' : undefined;
  if (tipo === 'date') return <Fecha etiqueta={label} valor={valor} onCambiar={poner} nacimiento max={maxFecha} ayuda={extra} className={ancho} />;
  if (area) return <CampoArea id={id} etiqueta={label} rows={area} maxLength={max} value={valor} onChange={(e) => poner(e.target.value)} className={ancho} />;
  return (
    <CampoKit id={id} etiqueta={label} obligatorio={obligatorio} ayuda={extra} type={tipo} maxLength={max} value={valor} list={lista} inputMode={modo}
      autoComplete="off" autoFocus={autoFocus} onChange={(e) => poner(e.target.value)} className={ancho} claseEntrada={mono ? 'font-mono' : undefined} />
  );
}

export function Selector({ id, label, valor, poner, opciones, completo }: { id: string; label: string; valor: string; poner: (v: string) => void; opciones: [string, string][]; completo?: boolean }) {
  return <Seleccion id={id} etiqueta={label} valor={valor} onCambiar={poner} opciones={opciones.map(([v, t]) => ({ valor: v, etiqueta: t }))} className={completo ? 'col-span-full' : undefined} />;
}

/** Rótulo de un grupo de opciones (Sexo, Parentesco, Tipo de sangre). */
export const Rotulo = ({ children }: { children: string }) => <span className="text-xs font-bold tracking-wide">{children}</span>;

/** 2 o 3 opciones (sexo, tipo de documento): el Alternar del kit, con su ícono. */
export function Segmento({ nombre, valor, poner, opciones }: { nombre: string; valor: string; poner: (v: string) => void; opciones: [string, string, string][] }) {
  return <Alternar etiqueta={nombre} valor={valor} onCambiar={poner} opciones={opciones.map(([v, icono, etiqueta]) => ({ valor: v, icono, etiqueta }))} className="max-w-full self-start" />;
}

/** Más de 3 opciones (parentesco, tipo de sangre): chips del kit, uno elegido. */
export function Fichas({ nombre, valor, poner, opciones, ico }: { nombre: string; valor: string; poner: (v: string) => void; opciones: [string, string][]; ico?: (v: string) => string | null }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={nombre}>
      {opciones.map(([v, t]) => <Chip key={v} icono={ico?.(v) ?? undefined} seleccionado={valor === v} onClick={() => poner(v)} className="pointer-coarse:h-12">{t}</Chip>)}
    </div>
  );
}

export function Paso({ id, n, ico, titulo, sub, hecho, apagado, extra, children }: {
  id: string; n?: number; ico?: string; titulo: string; sub: ReactNode; hecho?: boolean;
  /** Paso que no aplica todavía (menor de edad sin marcar): borde punteado y sin fondo. */
  apagado?: boolean; extra?: ReactNode; children?: ReactNode;
}) {
  return (
    <Tarjeta id={`pf-${id}`} data-step={id}
      clase={cn('scroll-mt-24 transition-shadow animable:animate-pac-sube focus-within:border-primary/55 focus-within:shadow-card', apagado && 'border-dashed bg-transparent shadow-none')}>
      <header className="flex items-center gap-3.5">
        <span className={cn('grid size-10 flex-none place-items-center rounded-xl border text-sm font-extrabold transition-colors',
          hecho ? 'border-transparent bg-primary text-primary-foreground' : 'border-border bg-muted text-muted-foreground')}>
          {ico ? <Icono n={ico} /> : n}
        </span>
        <div className="min-w-0 flex-1"><h2 className="m-0 text-base font-extrabold">{titulo}</h2><p className="m-0 mt-0.5 text-xs text-muted-foreground">{sub}</p></div>
        {extra ?? (n !== undefined && <span aria-hidden="true" className={cn('grid size-7 place-items-center rounded-full bg-ok text-white transition-transform', hecho ? 'scale-100' : 'scale-0')}><Icono n="check" /></span>)}
      </header>
      {children}
    </Tarjeta>
  );
}
