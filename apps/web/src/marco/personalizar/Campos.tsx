import { useEffect, useState, type ReactNode } from 'react';
import { colorValido } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Interruptor } from '@/kit';
import { Input } from '@/components/ui/input';
import { Seleccion } from '@/components/ecognia/Campos';
import { MuestraColor } from './piezas';

/** Campo de color del ejemplo de Carlos: la muestra abre el selector y al lado el código (#hex, rgba() o transparent). */
const aHex = (c: string) => {
  const m = c.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (m) return `#${[m[1], m[2], m[3]].map((x) => Number(x).toString(16).padStart(2, '0')).join('')}`;
  if (/^#[0-9a-f]{3}$/i.test(c)) return `#${c.slice(1).split('').map((x) => x + x).join('')}`;
  return /^#[0-9a-f]{6}/i.test(c) ? c.slice(0, 7) : '#000000';
};
/** Aviso cuando el texto y su fondo no llegan a 4.5:1; «Ajustar» pone el texto que más se lee. */
export interface AvisoContraste { ratio: number; que: string; ajustar: () => void }
export function CampoColor({ etiqueta, valor, defecto, onCambiar, aviso }: { etiqueta: string; valor?: string; defecto: string; onCambiar: (v: string | undefined) => void; aviso?: AvisoContraste }) {
  const [txt, setTxt] = useState(valor ?? '');
  useEffect(() => setTxt(valor ?? ''), [valor]);
  const mal = txt.trim() !== '' && !colorValido(txt.trim());
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-xs font-bold tracking-wide">{etiqueta}</span>
      <div className="flex items-center gap-2">
        <MuestraColor color={valor || defecto} valor={aHex(valor || defecto)} etiqueta={`${etiqueta}: elegir`} onCambiar={onCambiar} />
        <Input value={txt} placeholder={`${defecto} (paleta)`} spellCheck={false} aria-label={`${etiqueta}: código`} aria-invalid={mal || undefined}
          className="h-10 font-mono text-xs font-semibold md:text-xs"
          onChange={(e) => { setTxt(e.target.value); const v = e.target.value.trim(); if (!v) onCambiar(undefined); else if (colorValido(v)) onCambiar(v); }} />
        {valor && <BotonIcono icono="rotate-ccw" etiqueta={`${etiqueta}: volver al de la paleta`} onClick={() => onCambiar(undefined)} />}
      </div>
      {aviso && (
        <p role="status" className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-aviso-texto">
          <span className="flex items-start gap-1.5"><Icono n="triangle-alert" />
            <span>{aviso.que}: contraste {aviso.ratio.toFixed(1).replace('.', ',')} (mínimo 4,5).</span></span>
          <Boton variante="soft" tamano="sm" onClick={aviso.ajustar}>Ajustar para que se lea</Boton>
        </p>
      )}
    </div>
  );
}

export function CampoSelect({ etiqueta, valor, opciones, onCambiar }: { etiqueta: string; valor: string; opciones: readonly (readonly [string, string])[]; onCambiar: (v: string) => void }) {
  return <Seleccion etiqueta={etiqueta} valor={valor} opciones={opciones.map(([v, t]) => ({ valor: v, etiqueta: t }))} onCambiar={onCambiar} />;
}

/** Fila con título, detalle y el interruptor del kit (Gráficos, Listados, Efectos). */
export function FilaInterruptor({ titulo, detalle, activo, onCambiar }: { titulo: string; detalle: string; activo: boolean; onCambiar: (v: boolean) => void }) {
  return (
    <div className="flex items-center gap-3 rounded-lg bg-muted/60 px-3 py-2.5">
      <span className="flex min-w-0 flex-1 flex-col"><b className="text-sm">{titulo}</b><small className="text-xs text-muted-foreground">{detalle}</small></span>
      <Interruptor checked={activo} aria-label={titulo} onChange={(e) => onCambiar(e.target.checked)} />
    </div>
  );
}

/** Sección desplegable: barra con el tinte del acento y su contenido. */
export function Seccion({ titulo, abierta, onAlternar, children, extra }: { titulo: string; abierta: boolean; onAlternar: () => void; children: ReactNode; extra?: ReactNode }) {
  return (
    <section>
      <button type="button" aria-expanded={abierta} onClick={onAlternar}
        className="group flex w-fit max-w-full min-w-60 cursor-pointer items-center gap-2.5 rounded-lg border border-primary/25 bg-primary/10 px-4 py-2.5 text-sm font-bold text-foreground transition-colors outline-none hover:bg-primary/15 focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:w-full">
        <span className="flex-1 text-left">{titulo}</span>{extra}<Icono n="chevron-down" className="transition-transform group-aria-expanded:rotate-180" /></button>
      <div hidden={!abierta} className="px-1 pt-4 pb-1.5 animable:animate-in animable:fade-in-0 animable:slide-in-from-top-1">{children}</div>
    </section>
  );
}
