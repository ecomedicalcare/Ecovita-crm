import { segmentoMapa, type DatosMapa, type LadoMapa } from '@ecovita/shared';
import { cn } from '@/lib/utils';
import { ruta } from './dibujo-mi';
import { FIGURAS, transformDe, trazosDe, type FiguraMapa } from './figuras';
import { ETIQUETA_MARCA as ETIQUETA, TRAZO, tipoMarca, type TipoMarca, type TipoTrazo } from './marcas';
import { esTortuosa, rotulosMapa, rutaTortuosa } from './rotulos';

/**
 * map-2a/map-3 · el dibujo de la región (maqueta map-0). M1: los vasos sin hallazgo en neutro (arterias en trazo oscuro
 * fino, venas en trazo claro grueso) y el color solo para los hallazgos. M4: la capa apagada queda tenue. El derecho del
 * paciente va a la izquierda (vista frontal). Tocar un vaso lo elige en la lista; la lista es el camino accesible, el
 * dibujo lo acompaña. La figura de cada región sale de `figuras.ts`.
 */
export type CapaMapa = 'ambos' | 'arterial' | 'venoso';
export { tipoMarca, type TipoMarca } from './marcas';

/** Color de cada trazo en pantalla (token); el ancho y el guion son los de `TRAZO`. */
const COLOR: Record<TipoTrazo, string> = {
  reflujo: 'stroke-destructive', trombosis: 'stroke-info', estenosis: 'stroke-aviso-texto', oclusion: 'stroke-foreground', tratada: 'stroke-muted-foreground',
  flujo: 'stroke-ok-texto', otro: 'stroke-muted-foreground',
};
const MARCA = Object.fromEntries((Object.keys(COLOR) as TipoTrazo[]).map((k) => [k, { c: COLOR[k], ...TRAZO[k] }])) as Record<TipoTrazo, { c: string; w: number; d?: string }>;
const arterial = (k: string) => segmentoMapa(k)?.sistema === 'arterial';

interface Props { datos: DatosMapa; capa: CapaMapa; elegido: { seg: string; lado: LadoMapa } | null; onElegir: (seg: string, lado: LadoMapa) => void }

function Lado({ f, lado, datos, capa, elegido, onElegir }: Props & { f: FiguraMapa; lado: LadoMapa }) {
  const tenueArt = capa === 'venoso', tenueVen = capa === 'arterial', tr = trazosDe(f, lado), trazos = Object.entries(tr);
  const camino = (k: string, p: Parameters<typeof ruta>[0]) => (esTortuosa(datos, k, lado) ? rutaTortuosa(p) : ruta(p));
  if (!trazos.length) return null;
  return (
    <g transform={transformDe(f, lado) || undefined}>
      {f.pielLado && lado !== 'U' && <path d={f.pielLado} className="fill-muted stroke-border" strokeWidth={1.5} />}
      <g className={cn(tenueVen && 'opacity-13')}>
        {lado !== 'U' && f.fondoVen.map((p, i) => <path key={i} d={ruta(p)} className="fill-none stroke-muted-foreground/45" strokeWidth={4} strokeLinecap="round" />)}
        {trazos.filter(([k]) => !arterial(k)).map(([k, t]) => (
          <path key={k} d={camino(k, t.p)} className="fill-none stroke-muted-foreground/45" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={t.post ? '2 5' : undefined} />
        ))}
      </g>
      <g className={cn(tenueArt && 'opacity-13')}>
        {trazos.filter(([k]) => arterial(k)).map(([k, t]) => (
          <path key={k} d={ruta(t.p)} className="fill-none stroke-foreground/75" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={t.post ? '4 3' : undefined} />
        ))}
      </g>
      {elegido?.lado === lado && tr[elegido.seg] && (
        <path d={ruta(tr[elegido.seg]!.p)} className="fill-none stroke-ring opacity-60" strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
      )}
      {datos.hallazgos.filter((h) => h.lado === lado).map((h) => {
        const tipo = tipoMarca(h), t = tr[h.seg], tenue = arterial(h.seg) ? tenueArt : tenueVen;
        if (!tipo) return null;
        if (tipo === 'perforante') {
          if (!f.perforante) return null;
          const [x, y] = f.perforante(h.altura_cm);
          return <g key={h.id} className={cn(tenue && 'opacity-13')}><circle cx={x} cy={y} r={6} className="fill-card stroke-destructive" strokeWidth={2.5} /></g>;
        }
        if (!t) return null;
        if (tipo === 'placa') return <g key={h.id} className={cn('fill-foreground', tenue && 'opacity-13')}>{t.p.map(([x, y], i) => <circle key={i} cx={x + 3} cy={y} r={2.4} />)}</g>;
        const m = MARCA[tipo];
        return <path key={h.id} d={camino(h.seg, t.p)} className={cn('fill-none', m.c, tenue && 'opacity-13')} strokeWidth={m.w} strokeDasharray={m.d} strokeLinecap="round" strokeLinejoin="round" />;
      })}
      {trazos.map(([k, t]) => (
        <path key={`t-${k}`} d={ruta(t.p)} className="cursor-pointer fill-none stroke-transparent" strokeWidth={14} strokeLinecap="round" aria-hidden="true" onClick={() => onElegir(k, lado)} />
      ))}
    </g>
  );
}

export function Dibujo(p: Props) {
  const f = FIGURAS[p.datos.region];
  if (!f) return <p className="m-0 text-sm text-muted-foreground">El dibujo de esta región llega en una próxima ronda.</p>;
  return (
    <svg viewBox={`0 0 ${f.vb[0]} ${f.vb[1]}`} role="img" aria-label={f.aria} className="mx-auto block h-auto max-h-96 w-full max-w-sm lg:max-h-160">
      {f.piel && <path d={f.piel} className="fill-muted stroke-border" strokeWidth={1.5} />}
      {f.organos?.map((d, i) => <path key={i} d={d} className="fill-border/40 stroke-border" strokeWidth={1} />)}
      <Lado {...p} f={f} lado="U" /><Lado {...p} f={f} lado="D" /><Lado {...p} f={f} lado="I" />
      {rotulosMapa(f, p.datos).map((r) => (
        <g key={`${r.t}-${r.ax}-${r.ay}`} aria-hidden="true">
          {r.guia && <path d={`M${r.ax},${r.ay} L${r.x + (r.anchor === 'start' ? -2 : 2)},${r.y - 4}`} className="fill-none stroke-muted-foreground/60" strokeWidth={0.8} />}
          <text x={r.x} y={r.y} textAnchor={r.anchor} fontSize={12} fontWeight={700} strokeWidth={3} paintOrder="stroke" className="fill-foreground stroke-card">{r.t}</text>
        </g>
      ))}
      {f.etiquetas.map((e) => <text key={e.t} x={e.x} y={e.y} textAnchor="middle" fontSize={13} fontWeight={700} className="fill-muted-foreground">{e.t}</text>)}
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
