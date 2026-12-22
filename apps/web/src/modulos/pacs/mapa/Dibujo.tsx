import type { DatosMapa, LadoMapa } from '@ecovita/shared';
import { cn } from '@/lib/utils';
import { FONDO_VEN_MI, PIEL_MI, TRAZOS_MI, puntoPerforante, ruta } from './dibujo-mi';
import { ETIQUETA_MARCA as ETIQUETA, TRAZO, tipoMarca, type TipoMarca, type TipoTrazo } from './marcas';

/**
 * map-2a · el dibujo de miembros inferiores (maqueta map-0). M1: los vasos sin hallazgo en neutro (arterias en trazo
 * oscuro fino, venas en trazo claro grueso) y el color solo para los hallazgos. M4: la capa apagada queda tenue. El
 * derecho del paciente va a la izquierda (vista frontal). Tocar un vaso lo elige en la lista; la lista es el camino
 * accesible, el dibujo lo acompaña.
 */
export type CapaMapa = 'ambos' | 'arterial' | 'venoso';
export { tipoMarca, type TipoMarca } from './marcas';

/** Color de cada trazo en pantalla (token); el ancho y el guion son los de `TRAZO`. */
const COLOR: Record<TipoTrazo, string> = {
  reflujo: 'stroke-destructive', trombosis: 'stroke-info', estenosis: 'stroke-aviso-texto', oclusion: 'stroke-foreground', tratada: 'stroke-muted-foreground', otro: 'stroke-muted-foreground',
};
const MARCA = Object.fromEntries((Object.keys(COLOR) as TipoTrazo[]).map((k) => [k, { c: COLOR[k], ...TRAZO[k] }])) as Record<TipoTrazo, { c: string; w: number; d?: string }>;

interface Props { datos: DatosMapa; capa: CapaMapa; elegido: { seg: string; lado: LadoMapa } | null; onElegir: (seg: string, lado: LadoMapa) => void }

export function Dibujo({ datos, capa, elegido, onElegir }: Props) {
  const tenueArt = capa === 'venoso', tenueVen = capa === 'arterial';
  const pierna = (lado: 'D' | 'I') => {
    const art = (k: string) => k.startsWith('mi-a');
    const hs = datos.hallazgos.filter((h) => h.lado === lado);
    return (
      <g transform={lado === 'D' ? 'translate(-10,0)' : 'translate(370,0) scale(-1,1)'}>
        <path d={PIEL_MI} className="fill-muted stroke-border" strokeWidth={1.5} />
        <g className={cn(tenueVen && 'opacity-13')}>
          {FONDO_VEN_MI.map((p, i) => <path key={i} d={ruta(p)} className="fill-none stroke-muted-foreground/45" strokeWidth={4} strokeLinecap="round" />)}
          {Object.entries(TRAZOS_MI).filter(([k]) => !art(k)).map(([k, t]) => (
            <path key={k} d={ruta(t.p)} className="fill-none stroke-muted-foreground/45" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={t.post ? '2 5' : undefined} />
          ))}
        </g>
        <g className={cn(tenueArt && 'opacity-13')}>
          {Object.entries(TRAZOS_MI).filter(([k]) => art(k)).map(([k, t]) => (
            <path key={k} d={ruta(t.p)} className="fill-none stroke-foreground/75" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </g>
        {elegido?.lado === lado && TRAZOS_MI[elegido.seg] && (
          <path d={ruta(TRAZOS_MI[elegido.seg]!.p)} className="fill-none stroke-ring opacity-60" strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
        )}
        {hs.map((h) => {
          const tipo = tipoMarca(h), t = TRAZOS_MI[h.seg], tenue = h.seg.startsWith('mi-a') ? tenueArt : tenueVen;
          if (!tipo) return null;
          if (tipo === 'perforante') {
            const [x, y] = puntoPerforante(h.altura_cm);
            return <g key={h.id} className={cn(tenue && 'opacity-13')}><circle cx={x} cy={y} r={6} className="fill-card stroke-destructive" strokeWidth={2.5} /></g>;
          }
          if (!t) return null;
          if (tipo === 'placa') {
            return <g key={h.id} className={cn('fill-foreground', tenue && 'opacity-13')}>{t.p.map(([x, y], i) => <circle key={i} cx={x + 3} cy={y} r={2.4} />)}</g>;
          }
          const m = MARCA[tipo];
          return <path key={h.id} d={ruta(t.p)} className={cn('fill-none', m.c, tenue && 'opacity-13')} strokeWidth={m.w} strokeDasharray={m.d} strokeLinecap="round" strokeLinejoin="round" />;
        })}
        {Object.entries(TRAZOS_MI).map(([k, t]) => (
          <path key={`t-${k}`} d={ruta(t.p)} className="cursor-pointer fill-none stroke-transparent" strokeWidth={14} strokeLinecap="round" aria-hidden="true"
            onClick={() => onElegir(k, lado)} />
        ))}
      </g>
    );
  };
  return (
    <svg viewBox="0 0 360 600" role="img" aria-label="Ambas piernas, vista frontal, con los hallazgos marcados" className="mx-auto block h-auto max-h-96 w-full lg:max-h-160 max-w-sm">
      {pierna('D')}{pierna('I')}
      <text x={70} y={590} textAnchor="middle" fontSize={13} fontWeight={700} className="fill-muted-foreground">Derecho</text>
      <text x={290} y={590} textAnchor="middle" fontSize={13} fontWeight={700} className="fill-muted-foreground">Izquierdo</text>
    </svg>
  );
}

/** Leyenda solo con lo que aparece (plan §5). */
export function Leyenda({ datos }: { datos: DatosMapa }) {
  const tipos = [...new Set(datos.hallazgos.map(tipoMarca).filter((t): t is TipoMarca => !!t))];
  if (!tipos.length) return <p className="m-0 text-xs text-muted-foreground">Sin hallazgos marcados: todo se informa como normal.</p>;
  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-2 p-0 text-xs text-muted-foreground" aria-label="Leyenda">
      {tipos.map((t) => (
        <li key={t} className="inline-flex items-center gap-2">
          <svg width={28} height={12} aria-hidden="true">
            {t === 'perforante' ? <circle cx={14} cy={6} r={4.5} className="fill-card stroke-destructive" strokeWidth={2} />
              : t === 'placa' ? <g className="fill-foreground"><circle cx={9} cy={6} r={2.4} /><circle cx={17} cy={6} r={2.4} /></g>
              : <path d="M3,6 H25" className={cn('fill-none', MARCA[t].c)} strokeWidth={MARCA[t].w * 0.8} strokeDasharray={MARCA[t].d} strokeLinecap="round" />}
          </svg>
          {ETIQUETA[t]}
        </li>
      ))}
    </ul>
  );
}
