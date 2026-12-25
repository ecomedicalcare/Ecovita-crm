import { ESTADO_MAPA, hallazgoRelevante, propuestaHallazgo, segmentoMapa, type HallazgoMapa } from '@ecovita/shared';
import { Boton, Icono } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { Tarjeta } from './Tarjeta';
import type { Mapa } from './useMapa';

/**
 * map-2a · los vasos del paso, de proximal a distal (maqueta map-0). Cada fila dice cómo quedó; la elegida abre su
 * tarjeta debajo. Lo que no se marque sale como normal en el informe.
 */
const n = (v: number) => String(v).replace('.', ',');
export function resumenHallazgo(h: HallazgoMapa): string {
  const p: string[] = [];
  if (h.altura_cm != null) p.push(`a ${n(h.altura_cm)} cm`);
  if (h.reflujo_s != null) p.push(`reflujo ${n(h.reflujo_s)} s`);
  if (h.diametro_mm != null) p.push(`Ø ${n(h.diametro_mm)} mm`);
  if (h.vps != null) p.push(`VPS ${n(h.vps)} cm/s`);
  return p.join(' · ');
}

function Etiqueta({ h, normal }: { h?: HallazgoMapa; normal: boolean }) {
  if (!h) return normal ? <Insignia tono="ok">Normal</Insignia> : <Insignia>Sin marcar</Insignia>;
  const t = h.grado?.trim() || propuestaHallazgo(h)?.texto || ESTADO_MAPA[h.estado] || h.estado;
  return <Insignia tono={hallazgoRelevante(h) ? 'peligro' : 'neutro'}>{t}</Insignia>;
}

const FILA = 'flex min-h-12 w-full min-w-0 cursor-pointer items-center gap-2 rounded-md border border-transparent bg-transparent px-2 py-2 text-left text-inherit outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50';

export function Segmentos({ mp }: { mp: Mapa }) {
  const { paso } = mp;
  const multiple = paso.segmentos.length === 1 && !!segmentoMapa(paso.segmentos[0] ?? '')?.multiple;
  if (multiple) {
    const seg = paso.segmentos[0] ?? '', hs = mp.datos.hallazgos.filter((h) => h.seg === seg && h.lado === paso.lado);
    const normal = mp.datos.normales.includes(`${seg}|${paso.lado}`);
    return (
      <div className="grid gap-2">
        {!hs.length && <p className="m-0 text-sm text-muted-foreground">{normal ? 'Sin perforantes patológicas en este lado.' : 'Agrega cada perforante que encuentres, con su altura.'}</p>}
        <ul className="m-0 grid list-none gap-2 p-0">
          {hs.map((h, i) => {
            const on = mp.elegido === `perf:${h.id}`;
            return (
              <li key={h.id} className="grid gap-2">
                <button type="button" className={cn(FILA, on && 'border-primary bg-muted')} aria-expanded={on} onClick={() => mp.setElegido(on ? null : `perf:${h.id}`)}>
                  <span className="min-w-0 flex-1"><b className="block text-sm font-semibold">Perforante {i + 1}</b><small className="block text-xs text-muted-foreground">{resumenHallazgo(h) || 'Sin medidas'}</small></span>
                  <Etiqueta h={h} normal={false} />
                </button>
                {on && <Tarjeta mp={mp} seg={seg} lado={paso.lado} hallazgoId={h.id} />}
              </li>
            );
          })}
        </ul>
        {mp.editable && <div><Boton variante="soft" tamano="sm" icono="plus" onClick={() => mp.setElegido(`perf:${mp.agregarPerforante(paso.lado)}`)}>Agregar perforante</Boton></div>}
      </div>
    );
  }
  return (
    <ul className="m-0 grid list-none gap-2 p-0">
      {paso.segmentos.map((k) => {
        const s = segmentoMapa(k)!, h = mp.hallazgo(k, paso.lado), on = mp.elegido === k;
        const normal = mp.datos.normales.includes(`${k}|${paso.lado}`);
        return (
          <li key={k} className="grid gap-2">
            <button type="button" className={cn(FILA, on && 'border-primary bg-muted')} aria-expanded={on} data-seg={k} onClick={() => mp.setElegido(on ? null : k)}>
              <span className="text-muted-foreground [&>svg]:size-4"><Icono n={h ? 'circle-dot' : normal ? 'circle-check' : 'circle'} /></span>
              <span className="min-w-0 flex-1"><b className="block text-sm font-semibold break-words">{s.t}</b>{h && resumenHallazgo(h) && <small className="block text-xs text-muted-foreground">{resumenHallazgo(h)}</small>}</span>
              <Etiqueta h={h} normal={normal} />
            </button>
            {on && <Tarjeta mp={mp} seg={k} lado={paso.lado} />}
          </li>
        );
      })}
    </ul>
  );
}
