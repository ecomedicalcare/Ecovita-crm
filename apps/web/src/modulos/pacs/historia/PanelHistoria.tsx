import { useEffect, useState } from 'react';
import { MODALIDAD_PACS, lapsoPacs, type EstudioLineaPacs, type ModalidadPacs, type OpcionesPacs } from '@ecovita/shared';
import { Boton, Icono, Panel, TarjetasCifra, Vacio, fecha, nf } from '@/kit';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { PUNTO_MOD } from '../comun/clases';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { cedula, mesAnio, nombrePac } from '../comun/piezas';
import { Actual, PieActual } from './Actual';
import { Linea } from './Linea';
import { Chip } from '@/components/ecognia/Chips';

/**
 * Panel «Historia de imágenes» (Historia de pacs.js · RONDA 34): el estudio elegido arriba (al abrir, el más reciente),
 * cifras del paciente, franja con el tiempo real entre estudios, fichas por modalidad y la línea de tiempo por año
 * (12 y «ver más»; los cancelados aparte). Flechas ↑/↓ recorren la línea; Enter elige; las casillas suman a la selección.
 */
export interface PedidoHistoria { pid: number; estudioId: number | null; nombre: string }
interface Props { pedido: PedidoHistoria | null; op: OpcionesPacs; onCerrar: () => void; sel: number[]; setSel: (v: number[]) => void }

export function PanelHistoria({ pedido, op, onCerrar, sel, setSel }: Props) {
  const k = pedido ? api.claveHistoria(pedido.pid) : '';
  const { datos: d, error, recargar } = useConsulta(k, () => api.historia(k), { activa: !!pedido });
  const [elegido, setElegido] = useState<number | null>(null), [filtro, setFiltro] = useState<ModalidadPacs | ''>('');
  useEffect(() => { setElegido(pedido?.estudioId ?? null); setFiltro(''); }, [pedido]);
  const L = d?.estudios ?? [];
  const actual = L.find((e) => e.id === elegido) ?? L.find((e) => e.estado !== 'cancelado') ?? L[0] ?? null;
  const reciente = L.find((e) => e.estado !== 'cancelado') ?? L[0] ?? null;
  const p = d?.paciente;
  const elegir = (id: number) => { setElegido(id); document.querySelector('[data-historia]')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  const meta = p && <>{p.cedula && <span><Icono n="id-card" /> {cedula(p.cedula)}</span>}
    <span><Icono n="user-round" /> {p.edad != null ? `${p.edad} años` : 'Edad —'} · {p.sexo === 'F' || p.sexo === 'M' ? p.sexo : '—'}</span></>;
  return (
    <Panel abierto={!!pedido} onCerrar={onCerrar} antetitulo="Historia de imágenes" iconoAntetitulo="history" ancho
      nombre={p ? nombrePac(p) : pedido?.nombre ?? 'Paciente'} meta={meta} acento={actual ? MODALIDAD_PACS[actual.modalidad]?.color : undefined}
      pie={actual && <PieActual e={actual} reciente={reciente} L={L} op={op} />}>
      {error ? <Vacio error icono="circle-x" titulo="No se pudo cargar el historial" detalle={String(error)} extra={<Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={recargar}>Reintentar</Boton>} />
        : !d ? <div className="grid gap-4" aria-busy="true"><Skeleton className="h-20" /><Skeleton className="h-40" /><Skeleton className="h-64" /></div>
        : !L.length ? <Vacio icono="image-off" titulo="Sin estudios activos" detalle="Los estudios de este paciente están en la papelera." />
        : <div className="grid gap-4" data-historia="">
          <Cifras L={L} />
          {L.length > 1 && <Mapa L={L} sel={actual?.id ?? 0} elegir={(id) => { setFiltro(''); elegir(id); }} />}
          <Fichas L={L} filtro={filtro} setFiltro={setFiltro} />
          {actual && <Actual e={actual} reciente={reciente} volver={() => reciente && elegir(reciente.id)} meses={d.vigenciaMeses} />}
          {L.length === 1 ? <p className="m-0 flex items-center gap-2 rounded-md bg-muted p-4 text-sm text-muted-foreground [&>svg]:size-4"><Icono n="sparkles" /> Este es su primer estudio en este centro.{op.perm.crear && <> <a href={api.rutas.nuevo(p?.id)}>Nuevo estudio</a></>}</p>
            : <Linea L={filtro ? L.filter((e) => e.modalidad === filtro) : L} sel={actual?.id ?? 0} elegir={elegir} meses={d.vigenciaMeses} marcadas={sel}
              marcar={(id, on) => setSel(on ? [...new Set([...sel, id])] : sel.filter((x) => x !== id))} />}
        </div>}
    </Panel>
  );
}

function Cifras({ L }: { L: EstudioLineaPacs[] }) {
  const act = L.filter((e) => e.estado !== 'cancelado');
  const porMod = Object.entries(act.reduce<Record<string, number>>((a, e) => ({ ...a, [e.modalidad]: (a[e.modalidad] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
  const vig = act.filter((e) => e.informe?.estado === 'final' && (e.informe.dias ?? -1) >= 0).length;
  const pend = act.filter((e) => e.informe?.estado !== 'final' && e.estado !== 'entregado').length;
  return (
    <TarjetasCifra etiqueta="Resumen del paciente" className="[&>*]:min-w-0 [&>*]:flex-1 [&>*]:basis-36" cifras={[
      { icono: 'images', valor: nf(L.length), etiqueta: `estudio${L.length === 1 ? '' : 's'}${L.length > 1 ? ` en ${lapsoPacs(L[L.length - 1]!.solicitado, L[0]!.solicitado)}` : ''}` },
      { icono: 'layers', valor: porMod.map(([m, n]) => `${nf(n)} ${m}`).join(' · ') || '—', etiqueta: 'por modalidad' },
      { icono: 'file-check-2', valor: nf(vig), etiqueta: `informe${vig === 1 ? '' : 's'} vigente${vig === 1 ? '' : 's'}` },
      { icono: 'file-clock', valor: nf(pend), etiqueta: 'por informar', cambio: pend ? { texto: 'pendiente', tono: 'aviso' } : undefined },
    ]} />
  );
}

/** Franja con el tiempo real entre estudios (un punto por estudio). */
function Mapa({ L, sel, elegir }: { L: EstudioLineaPacs[]; sel: number; elegir: (id: number) => void }) {
  const t = (e: EstudioLineaPacs) => new Date(`${e.solicitado.slice(0, 10)}T12:00:00`).getTime();
  const min = t(L[L.length - 1]!), rango = Math.max(1, t(L[0]!) - min);
  return (
    <div className="relative mx-1 h-10" aria-label="Estudios en el tiempo"><span className="absolute inset-x-0 top-3 h-0.5 rounded-full bg-border" />
      {[...L].reverse().map((e) => <button type="button" key={e.id} ref={(el) => { if (el) el.style.left = `${(3 + ((t(e) - min) / rango) * 94).toFixed(2)}%`; }}
        className={cn('absolute top-1.5 -ml-2 size-4 cursor-pointer rounded-full border-2 border-card p-0 transition-transform outline-none before:absolute before:-inset-3 hover:scale-125 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none',
          PUNTO_MOD[e.modalidad] ?? PUNTO_MOD.OTR, e.id === sel && 'scale-135 ring-3 ring-ring/40', e.estado === 'cancelado' && 'opacity-35')}
        title={`${e.modalidad} · ${e.tipo} · ${fecha(e.solicitado)}`} aria-label={`${e.tipo} del ${fecha(e.solicitado)}`} onClick={() => elegir(e.id)} />)}
      <small className="absolute bottom-0 left-0 text-2xs text-muted-foreground">{mesAnio(L[L.length - 1]!.solicitado)}</small><small className="absolute right-0 bottom-0 text-2xs text-muted-foreground">{mesAnio(L[0]!.solicitado)}</small>
    </div>
  );
}

function Fichas({ L, filtro, setFiltro }: { L: EstudioLineaPacs[]; filtro: string; setFiltro: (m: ModalidadPacs | '') => void }) {
  const mods = [...new Set(L.map((e) => e.modalidad))];
  if (mods.length < 2) return null;
  return (
    <div className="flex flex-wrap gap-2" role="toolbar" aria-label="Filtrar por modalidad">
      <Chip seleccionado={!filtro} aria-pressed={!filtro} contador={L.length} className="pointer-coarse:h-12" onClick={() => setFiltro('')}>Todos</Chip>
      {mods.map((m) => <Chip key={m} seleccionado={filtro === m} aria-pressed={filtro === m} contador={L.filter((e) => e.modalidad === m).length} className="pointer-coarse:h-12"
        onClick={() => setFiltro(filtro === m ? '' : m)}><span className="inline-flex items-center gap-2"><i className={cn('size-2 rounded-full', PUNTO_MOD[m])} aria-hidden="true" />{m}</span></Chip>)}
    </div>
  );
}
