import { ESTADOS_VISIBLES, type CitaAgenda, type EstadoVisible } from '@ecovita/shared';
import { vis } from './util';
import '@/kit/estilos/modulos/agenda.css';

/**
 * Pie del calendario (#agLeyenda del CRM): «N citas en esta vista» con su punto en vivo, la barra proporcional por estado
 * y un chip por estado con su número. Al pasar el puntero (o enfocar) se resaltan en el calendario las citas de ese estado
 * y se apagan las demás; un clic lo deja fijo (otro clic lo suelta). Aparte, Festivo (cuántos hay en la vista) y No
 * laborable resaltan esos días.
 */
export type ClaveLg = EstadoVisible | 'festivo' | 'nolab';
interface Props { citas: CitaAgenda[]; festivos: number; foco: ClaveLg | null; fijo: ClaveLg | null; setFoco: (k: ClaveLg | null) => void; setFijo: (k: ClaveLg | null) => void; cargando?: boolean }

export function Pie({ citas, festivos, foco, fijo, setFoco, setFijo, cargando }: Props) {
  const n = new Map<EstadoVisible, number>();
  for (const c of citas) n.set(vis(c), (n.get(vis(c)) ?? 0) + 1);
  const tot = citas.length, activo = foco ?? fijo;
  const chip = (k: ClaveLg) => ({
    'aria-pressed': fijo === k, onMouseEnter: () => setFoco(k), onMouseLeave: () => setFoco(null), onFocus: () => setFoco(k), onBlur: () => setFoco(null),
    onClick: () => setFijo(fijo === k ? null : k),
  });
  return (
    <footer className={`ag-lg${activo ? ' has-foco' : ''}${fijo ? ' has-fijo' : ''}`} role="group" aria-label="Estados de las citas en esta vista">
      <span className="ag-lg__cap"><i className={`ag-lg__live${cargando ? ' is-carga' : ''}`} aria-hidden="true" /><b>{tot}</b> cita{tot === 1 ? '' : 's'} en esta vista</span>
      <span className={`ag-lg__bar${tot ? '' : ' is-vacia'}`} aria-hidden="true">
        {(Object.keys(ESTADOS_VISIBLES) as EstadoVisible[]).filter((k) => n.get(k)).map((k) => (
          <i key={k} className={activo === k ? 'is-sel' : ''} style={{ flexGrow: n.get(k), ['--c' as string]: ESTADOS_VISIBLES[k][1] }} onClick={() => setFijo(fijo === k ? null : k)} />
        ))}
      </span>
      <span className="ag-lg__grp">
        {(Object.keys(ESTADOS_VISIBLES) as EstadoVisible[]).map((k) => (
          <button key={k} type="button" className={`ag-lg__chip${n.get(k) ? '' : ' is-cero'}`} style={{ ['--c' as string]: ESTADOS_VISIBLES[k][1] }} {...chip(k)}>
            <i className="ag-lg__dot" /><span>{ESTADOS_VISIBLES[k][0]}</span><b>{n.get(k) ?? 0}</b>
          </button>
        ))}
      </span>
      <span className="ag-lg__grp ag-lg__grp--dia" aria-label="Días del calendario">
        <button type="button" className="ag-lg__chip ag-lg__sw" style={{ ['--c' as string]: '#8b5cf6' }} {...chip('festivo')}><i className="ag-lg__sw-m is-fes" /><span>Festivo</span><b>{festivos}</b></button>
        <button type="button" className="ag-lg__chip ag-lg__sw" style={{ ['--c' as string]: '#94a3b8' }} {...chip('nolab')}><i className="ag-lg__sw-m is-nol" /><span>No laborable</span></button>
      </span>
    </footer>
  );
}
