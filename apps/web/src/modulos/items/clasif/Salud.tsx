import { codigoItm } from '@ecovita/shared';
import { BotonAvance, Icono, nf, toast } from '@/kit';
import { api } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { B, enviar } from '../api';
import { err } from '../util';

/** Salud del catálogo y numeración ITM (catalogo_salud y renumerar_items del CRM). Cada aviso dice qué revisar. */
interface Salud { total: number; sin_categoria: number; sin_subcat: number; sin_unidad: number; sin_precio: number; sin_duracion: number; en_inactiva: number; cat_vacias: number;
  nombres_rep: { nombre: string; n: number }[]; numeracion: { max: number; huecos: number; repetidos: number; ok: boolean } }
const FILAS: [keyof Salud, string, string][] = [['sin_categoria', 'Sin categoría', 'folder-x'], ['sin_subcat', 'Sin subcategoría (su categoría tiene)', 'folder-tree'],
  ['sin_unidad', 'Sin Item Unidad', 'ruler'], ['sin_precio', 'Sin precio', 'badge-dollar-sign'], ['sin_duracion', 'Servicios sin duración en la agenda', 'clock'],
  ['en_inactiva', 'En categorías inactivas', 'eye-off'], ['cat_vacias', 'Categorías vacías', 'folder-open']];

export function SaludCatalogo({ editar }: { editar: boolean }) {
  const k = `${B}salud`, { datos: d } = useConsulta(k, () => api<Salud>(k, { cache: 'no-store' }), { mantener: true });
  if (!d) return <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>;
  const nu = d.numeracion;
  const ordenar = async () => { try { const r = await enviar<{ msg: string }>('renumerar', {}); toast('ok', r.msg); } catch (x) { toast('error', err(x)); throw x; } };
  return (
    <div className="ck-apilado">
      <p className="ck-muted it-cl__intro"><b>{nf(d.total)}</b> ítem(s) en el catálogo. Lo que está en 0 está en orden.</p>
      <ul className="it-salud">{FILAS.map(([c, l, ico]) => { const v = d[c] as number;
        return <li key={c} className={v ? 'is-aviso' : 'is-ok'}><Icono n={v ? ico : 'circle-check'} /><span>{l}</span><b>{nf(v)}</b></li>; })}</ul>
      {d.nombres_rep.length > 0 && <div className="it-cl__caja"><b><Icono n="copy" /> Nombres repetidos</b>
        <ul className="it-cl__rep">{d.nombres_rep.map((x) => <li key={x.nombre}>{x.nombre} <small>× {x.n}</small></li>)}</ul></div>}
      <div className="it-cl__caja"><b><Icono n="list-ordered" /> Numeración ITM</b>
        {nu.ok ? <p className="ck-muted">Va de {codigoItm(1)} a {codigoItm(nu.max)} sin huecos ni repetidos.</p>
          : <p>Llega hasta {codigoItm(nu.max)} con <b>{nf(nu.huecos)}</b> hueco(s){nu.repetidos ? <> y <b>{nf(nu.repetidos)}</b> repetido(s)</> : null}.</p>}
        {editar && !nu.ok && <BotonAvance icono="arrow-down-0-1" onClick={ordenar} ocupadoTexto="Ordenando…" listoTexto="Ordenada">Ordenar sin huecos</BotonAvance>}</div>
    </div>
  );
}
