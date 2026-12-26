import { codigoItm } from '@ecovita/shared';
import { BotonAvance, Cargando, Icono, nf, toast } from '@/kit';
import { TEXTO } from '@/components/ecognia/tonos';
import { cn } from '@/lib/utils';
import { CAJA, SUB } from '../clases';
import { api } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { B, enviar } from '../api';
import { err } from '../util';

/** Salud del catálogo y numeración ITM. Cada aviso dice qué revisar. */
interface Salud { total: number; sin_categoria: number; sin_subcat: number; sin_unidad: number; sin_precio: number; sin_duracion: number; en_inactiva: number; cat_vacias: number;
  nombres_rep: { nombre: string; n: number }[]; numeracion: { max: number; huecos: number; repetidos: number; ok: boolean } }
const FILAS: [keyof Salud, string, string][] = [['sin_categoria', 'Sin categoría', 'folder-x'], ['sin_subcat', 'Sin subcategoría (su categoría tiene)', 'folder-tree'],
  ['sin_unidad', 'Sin unidad', 'ruler'], ['sin_precio', 'Sin precio', 'badge-dollar-sign'], ['sin_duracion', 'Servicios sin duración en la agenda', 'clock'],
  ['en_inactiva', 'En categorías inactivas', 'eye-off'], ['cat_vacias', 'Categorías vacías', 'folder-open']];

export function SaludCatalogo({ editar }: { editar: boolean }) {
  const k = `${B}salud`, { datos: d } = useConsulta(k, () => api<Salud>(k, { cache: 'no-store' }), { mantener: true });
  if (!d) return <Cargando n={2} />;
  const nu = d.numeracion;
  const ordenar = async () => { try { const r = await enviar<{ msg: string }>('renumerar', {}); toast('ok', r.msg); } catch (x) { toast('error', err(x)); throw x; } };
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <p className={cn(SUB, 'm-0 text-sm')}><b>{nf(d.total)}</b> ítem(s) en el catálogo. Lo que está en 0 está en orden.</p>
      <ul className="m-0 grid list-none grid-cols-iv-tarjetas gap-2 p-0">{FILAS.map(([c, l, ico]) => { const v = d[c] as number;
        return <li key={c} className={cn('flex items-center gap-2 rounded-xl border px-4 py-2 text-sm [&>svg]:size-4 [&>svg]:flex-none', v ? 'border-aviso/45' : 'border-border text-muted-foreground')}>
          <Icono n={v ? ico : 'circle-check'} className={v ? TEXTO.aviso : TEXTO.ok} /><span className="flex-1">{l}</span><b className="tabular-nums">{nf(v)}</b></li>; })}</ul>
      {d.nombres_rep.length > 0 && <div className={CAJA}><b><Icono n="copy" /> Nombres repetidos</b>
        <ul className="m-0 pl-4 text-sm">{d.nombres_rep.map((x) => <li key={x.nombre}>{x.nombre} <small>× {x.n}</small></li>)}</ul></div>}
      <div className={CAJA}><b><Icono n="list-ordered" /> Numeración ITM</b>
        {nu.ok ? <p className="text-muted-foreground">Va de {codigoItm(1)} a {codigoItm(nu.max)} sin huecos ni repetidos.</p>
          : <p>Llega hasta {codigoItm(nu.max)} con <b>{nf(nu.huecos)}</b> hueco(s){nu.repetidos ? <> y <b>{nf(nu.repetidos)}</b> repetido(s)</> : null}.</p>}
        {editar && !nu.ok && <BotonAvance icono="arrow-down-0-1" onClick={ordenar} ocupadoTexto="Ordenando…" listoTexto="Ordenada">Ordenar sin huecos</BotonAvance>}</div>
    </div>
  );
}
