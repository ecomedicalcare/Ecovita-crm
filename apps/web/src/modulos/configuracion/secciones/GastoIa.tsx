import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AVISO_TOPE_IA, MODULOS_IA, PROVEEDORES_IA, TOPE_IA, proveedorIa, type DefModuloIa, type GastoIa as Gasto, type GastoModuloIa } from '@ecovita/shared';
import { Alternar, CampoNumero, ListaBarras } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { Progress } from '@/components/ui/progress';
import { Tarjeta } from '../empresa/piezas';
import type { Seccion } from './useSeccion';

/** Plan de mejoras de la IA, ronda 1 · Cuánto va gastado este mes en cada módulo, su tope, qué recibe la IA y quién la usa. */
const usd = (n: number, dec = 2) => `US$${n.toLocaleString('es-DO', { minimumFractionDigits: dec, maximumFractionDigits: dec })}`;
const veces = (n: number, uno: string, varios: string) => `${n.toLocaleString('es-DO')} ${n === 1 ? uno : varios}`;
const ERROR = `De US$${TOPE_IA.min} a US$${TOPE_IA.max}, sin centavos.`;

/** Solo pasa al borrador un tope que sirve: vaciarlo o escribir de más deja el guardado y lo dice. */
function Tope({ s, m, guardado }: { s: Seccion; m: DefModuloIa; guardado: number }) {
  const [v, setV] = useState(String(s.b<number>(m.tope))), vale = (x: string) => x !== '' && Number.isInteger(Number(x)) && Number(x) >= TOPE_IA.min && Number(x) <= TOPE_IA.max;
  return <CampoNumero etiqueta={<>Tope al mes<span className="sr-only"> de {m.t}</span></>} unidad="US$" min={TOPE_IA.min} max={TOPE_IA.max} valor={v} error={vale(v) ? null : ERROR}
    onCambiar={(x) => { setV(x); s.poner(m.tope, vale(x) ? Number(x) : guardado); }} />;
}

function Modulo({ s, m, g }: { s: Seccion; m: DefModuloIa; g: GastoModuloIa }) {
  const parte = g.tope ? g.gastado / g.tope : 0, va = Math.min(100, Math.floor(parte * 100));
  // La IA se corta un poco antes del 100 %: antes de cada consulta se aparta lo más que puede costar
  const tono = g.gastado > 0 && (parte >= 0.95 || g.tope - g.gastado < 0.5) ? 'peligro' : parte >= AVISO_TOPE_IA ? 'aviso' : null;
  return (
    <li className="grid grid-cols-3 items-start gap-6 border-t border-border py-6 first:border-t-0 first:pt-0 last:pb-0 max-sm:grid-cols-1 max-sm:gap-4">
      <div className="col-span-2 flex min-w-0 flex-col gap-2 max-sm:col-span-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="m-0 text-sm font-semibold">{m.t}</h4>
          <span className="flex flex-wrap items-center gap-2 text-sm tabular-nums">
            {tono && <Insignia tono={tono}>{tono === 'peligro' ? 'Casi en el tope' : `Va por el ${va} %`}</Insignia>}
            <span><b>{usd(g.gastado)}</b> de {usd(g.tope, 0)}</span>
          </span>
        </div>
        <Progress value={va} aria-label={`${m.t}: ${va} % del tope de este mes`} />
        <p className="m-0 text-xs text-muted-foreground">{g.usos ? veces(g.usos, 'uso', 'usos') : 'Sin uso este mes'}{g.tapados > 0 && ` · ${veces(g.tapados, 'dato tapado', 'datos tapados')}`}</p>
        <p className="m-0 text-xs text-muted-foreground">Recibe: {m.recibe.charAt(0).toLowerCase() + m.recibe.slice(1)}.</p>
      </div>
      {m.k === 'eco'
        ? <p className="m-0 text-sm text-muted-foreground">Su tope se cambia en <Link className="inline-flex items-center text-foreground underline pointer-coarse:min-h-12 underline-offset-2" to="/configuracion/inteligencia?s=asistente">Asistente IA</Link>.</p>
        : <Tope key={`${s.vuelta}-${g.tope}`} s={s} m={m} guardado={g.tope} />}
    </li>
  );
}

export function GastoIa({ s }: { s: Seccion }) {
  const g = (s.d?.extra as { gasto?: Gasto } | undefined)?.gasto;
  if (!g) return null;
  const total = g.modulos.reduce((t, m) => t + m.gastado, 0), tope = g.modulos.reduce((t, m) => t + m.tope, 0);
  return (
    <Tarjeta icono="wallet" tinte="emerald" titulo="Gasto de este mes" desc={`Van ${usd(total)} de ${usd(tope, 0)} entre todos los módulos`}>
      <ul className="m-0 flex list-none flex-col p-0">
        {MODULOS_IA.map((m) => <Modulo key={m.k} s={s} m={m} g={g.modulos.find((x) => x.k === m.k)!} />)}
      </ul>
      {g.personas.length > 0 && (
        <section className="flex flex-col gap-2">
          <h4 className="m-0 text-sm font-semibold">Quién la usa más</h4>
          <ListaBarras completa etiqueta="Gasto por persona este mes" vacio="" filas={g.personas.map((p, i) => ({ clave: i, etiqueta: p.nombre, n: p.gastado, texto: <span className="inline-block min-w-20">{usd(p.gastado)}</span> }))} />
        </section>)}
      <p className="m-0 text-xs text-muted-foreground">Al llegar a su tope, el módulo sigue funcionando sin IA hasta el mes siguiente. {g.correo ? 'Al 80 % se avisa al correo del administrador.' : 'Para recibir un aviso al 80 %, pon el correo del administrador en Configuración › Correo.'} El costo es aproximado: el exacto lo da cada proveedor.</p>
    </Tarjeta>
  );
}

/** La otra IA que contesta si la principal no puede. Apagada de fábrica. */
export function RespaldoIa({ s, conClave }: { s: Seccion; conClave: (k: string) => boolean }) {
  const principal = proveedorIa(s.b<string>('ia_proveedor')), v = s.b<string>('ia_respaldo') || '', elegida = v && v !== principal.k ? proveedorIa(v) : null;
  const dice = !elegida ? 'Sin respaldo, la persona ve el motivo de la falla y puede intentarlo más tarde.'
    : !conClave(elegida.k) ? `Falta la clave de ${elegida.t}: ponla abajo para que pueda contestar.`
      : `Recibe lo mismo que ${principal.t} en cada módulo y gasta del mismo tope.${elegida.k === 'openai' ? ' ChatGPT no lee comprobantes ni estudios adjuntos.' : ''}`;
  return (
    <Tarjeta icono="refresh-cw" tinte="blue" titulo="IA de respaldo" desc={`Contesta cuando ${principal.t} no puede: sin saldo, con demasiada demanda o sin conexión`}>
      <div className="flex flex-col gap-2">
        <Alternar className="max-w-full self-start *:shrink-0" etiqueta="IA de respaldo" valor={elegida?.k ?? ''} onCambiar={(x) => s.poner('ia_respaldo', x)}
          opciones={[{ valor: '', etiqueta: 'Ninguna' }, ...PROVEEDORES_IA.filter((p) => p.k !== principal.k).map((p) => ({ valor: p.k as string, etiqueta: p.t }))]} />
        <p className="m-0 text-sm text-muted-foreground">{dice}</p>
      </div>
    </Tarjeta>
  );
}
