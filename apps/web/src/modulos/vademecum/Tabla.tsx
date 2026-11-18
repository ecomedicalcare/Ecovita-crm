import { Link } from 'react-router-dom';
import type { MedFila, PaginaVad, PermisosVad } from '@ecovita/shared';
import { BotonIcono, Icono, Vacio, abrirMenu, nf } from '@/kit';
import { colorCat, icoForma, sig, tipoMed, urlRecetar } from './util';

/** Lista del catálogo (vademecum.js · Lista): tabla en escritorio, tarjetas en pantallas pequeñas. */
interface Props { d: PaginaVad; perm: PermisosVad; vista: string; ver: (id: number) => void; editar: (id: number) => void; estado: (m: MedFila, activar: boolean) => void; limpiar: () => void; filtrado: boolean }
const VACIOS: Record<string, [string, string]> = {
  inactivos: ['No hay medicamentos desactivados', 'Los que desactives aparecerán aquí y podrás reactivarlos.'],
  controlados: ['No hay medicamentos controlados', 'Marca «Medicamento controlado» en la ficha para que pida confirmación al recetar.'],
  incompletos: ['Todas las fichas están completas', 'Cada medicamento tiene principio activo, dosis y posología sugerida.'],
};

export function Tabla({ d, perm, vista, ver, editar, estado, limpiar, filtrado }: Props) {
  if (!d.items.length) {
    const [t, s] = filtrado ? ['Sin resultados', 'Ningún medicamento coincide con la búsqueda o los filtros.'] : VACIOS[vista] ?? ['El catálogo está vacío', 'Agrega el primer medicamento o importa un Excel.'];
    return <Vacio icono="pill" titulo={t} detalle={s} extra={filtrado && <button type="button" className="ck-btn ck-btn--ghost ck-btn--sm" onClick={limpiar}>Quitar filtros</button>} />;
  }
  const max = Math.max(1, ...d.items.map((m) => m.usos));
  const menu = (b: HTMLElement, m: MedFila) => abrirMenu(b, [
    { ico: 'book-open', txt: 'Ver ficha técnica', fn: () => ver(m.id) },
    perm.recetar && m.activo && { ico: 'pill', txt: 'Recetar este medicamento', href: urlRecetar(m.id) },
    perm.gestionar && { ico: 'pencil', txt: 'Editar', fn: () => editar(m.id) },
    perm.gestionar && '-',
    perm.gestionar && (m.activo ? { ico: 'eye-off', txt: 'Desactivar', danger: true, fn: () => estado(m, false) } : { ico: 'rotate-ccw', txt: 'Reactivar', fn: () => estado(m, true) }),
  ]);
  return (
    <div className="vd-tabla-cont"><div className="vd-tabla" role="table">
      <div className="vd-fila is-cab" role="row"><span>Medicamento</span><span>Principio activo</span><span>Presentación</span><span>Categoría</span><span>Posología sugerida</span><span className="c-num">Recetado · 90 d</span><span>Tipo</span><span className="c-acc">Acciones</span></div>
      {d.items.map((m, i) => {
        const t = tipoMed(m), s = sig(m), pres = [m.concentracion, m.forma_farmaceutica].filter(Boolean).join(' · '), inc = m.falta.filter((x) => x !== 'contraindicaciones');
        return (
          <div key={m.id} role="row" className={`vd-fila${m.activo ? '' : ' is-off'}`} style={{ ['--i' as string]: i, ['--k' as string]: t.k }} onClick={(e) => !(e.target as HTMLElement).closest('button, a') && ver(m.id)}>
            <span className="vd-med"><span className="vd-ico"><Icono n={icoForma(m.forma_farmaceutica)} /></span>
              <span><b>{m.nombre_comercial}{m.concentracion && <span className="vd-conc"> {m.concentracion}</span>}</b><small>{m.laboratorio || <em>Laboratorio no indicado</em>}</small></span></span>
            <span data-l="Principio activo">{m.principio_activo ? <b className="vd-pa">{m.principio_activo}</b> : <span className="ck-tag ck-tag--warn">Falta</span>}</span>
            <span data-l="Presentación">{pres || <em className="vd-mut">—</em>}</span>
            <span data-l="Categoría">{m.categoria ? <span className="ck-tag vd-cat" style={{ ['--k' as string]: colorCat(m.categoria) }}><i />{m.categoria}</span> : <em className="vd-mut">—</em>}</span>
            <span data-l="Posología sugerida">{s ? <span className="vd-sigline"><Icono n="sparkles" /> {s}</span> : m.dosis_usual ? <span className="vd-sigline is-soft">{m.dosis_usual}</span>
              : <span className="ck-tag ck-tag--warn"><Icono n="clipboard-pen-line" /> Sin posología</span>}</span>
            <span data-l="Recetado · 90 d" className="c-num"><span className={`vd-uso${m.usos ? '' : ' is-zero'}`}><b>{nf(m.usos)}</b><span className="ck-bar"><i style={{ width: `${(m.usos / max) * 100}%` }} /></span></span></span>
            <span data-l="Tipo" className="vd-tags"><span className={`ck-tag ${t.c}`}><Icono n={t.i} /> {t.t}</span>{!m.activo && <span className="ck-tag"><Icono n="eye-off" /> Desactivado</span>}
              {inc.length > 0 && <span className="ck-tag ck-tag--warn" title={`Falta: ${inc.join(', ')}`}><Icono n="circle-alert" /> Incompleta</span>}</span>
            <span className="vd-acts">
              <BotonIcono icono="book-open" etiqueta="Ficha técnica" onClick={() => ver(m.id)} />
              {perm.gestionar && <BotonIcono icono="pencil" etiqueta="Editar" onClick={() => editar(m.id)} />}
              {perm.recetar && m.activo && <Link className="ck-iconbtn ck-iconbtn--ok vd-ancho" to={urlRecetar(m.id)} title="Recetar" aria-label="Recetar"><Icono n="pill" /></Link>}
              <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(e) => menu(e.currentTarget, m)} />
            </span>
          </div>
        );
      })}
    </div></div>
  );
}
