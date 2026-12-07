import { Link } from 'react-router-dom';
import type { FilaPaciente as Fila } from '@ecovita/shared';
import { BotonIcono, Icono, hace } from '@/kit';
import { rutaCarnet } from './api';
import { Avatar, Cara, Etiquetas, Hc, Progreso, Seguimiento, documento, edadSexo, menuPaciente, sexoClase, type AccionesFila, type Permisos } from './piezas';

/**
 * Fila de la tabla (renderRow de pacientes_lista.js): selección, paciente (avatar del color del sexo con su anillo de
 * completitud, nombre, «Nuevo», etiquetas, edad · sexo, alta), identificación, contacto, seguimiento, expediente y
 * acciones (expediente, vista rápida, más). Es una fila de la lista del kit (.ck-filas, la de Órdenes): en poco ancho
 * pasa sola a tarjeta.
 */
interface Props extends AccionesFila {
  p: Fila;
  i: number;
  sel: boolean;
  alternar: (id: number) => void;
  puede: Permisos;
}

const Check = ({ p, sel, alternar }: Pick<Props, 'p' | 'sel' | 'alternar'>) => (
  <input type="checkbox" className="ck-chk" checked={sel} onChange={() => alternar(p.id)} aria-label={`Seleccionar a ${p.nombreCompleto}`} />
);

export function FilaPaciente({ p, i, sel, alternar, puede, ...acc }: Props) {
  const doc = documento(p);
  return (
    <div role="row" className={`ck-fila${sel ? ' is-sel' : ''}`} style={{ ['--i' as string]: i, ['--k' as string]: p.sexo === 'F' ? '#db2777' : p.sexo === 'M' ? '#2563eb' : 'var(--ck-acc)' }}>
      <label className="ck-fila__chk"><Check p={p} sel={sel} alternar={alternar} /></label>
      <div className="ck-fila__main">
        <div className="eco-pac-u">
          <Avatar p={p} />
          <div className="eco-pac-u__t">
            <span className="eco-pac-u__n">
              <button type="button" className="eco-pac-nombre" onClick={() => acc.rapida(p)}>{p.nombreCompleto || 'Sin nombre'}</button>
              {p.nuevo && <em className="eco-pac-nuevo">Nuevo</em>}
              <Etiquetas p={p} mini />
            </span>
            <span className="eco-pac-u__sub">{edadSexo(p)}</span>
            {p.alta && <span className="eco-pac-u__sub is-alta">Alta {hace(p.alta)}</span>}
          </div>
        </div>
      </div>
      <div><span className="ck-fila__lbl">Identificación</span>
        <span className="eco-pac-code">{p.codigo ?? '—'}</span>
        <div className="eco-pac-doc">{doc || <span className="eco-pac-muted">Sin documento</span>}</div>
      </div>
      <div><span className="ck-fila__lbl">Contacto</span>
        {p.telefono || p.email ? (
          <>
            {p.telefono && <a href={`tel:${p.telefono}`} className="eco-pac-contacto"><Icono n="phone" /> {p.telefono}</a>}
            {p.email && <span className="eco-pac-contacto is-mail" title={p.email}><Icono n="mail" /> <span>{p.email}</span></span>}
          </>
        ) : <span className="eco-pac-muted">Sin contacto</span>}
      </div>
      <div><span className="ck-fila__lbl">Seguimiento</span><Seguimiento p={p} /></div>
      <div><span className="ck-fila__lbl">Expediente</span>
        <div className="eco-pac-exp"><Hc p={p} puede={puede} /><Progreso p={p} /><small>{p.completitud} % completo</small></div>
      </div>
      <div className="ck-fila__acts">
          <Link className="ck-iconbtn" to={`/pacientes/${p.id}`} aria-label="Abrir expediente" title="Abrir expediente"><Icono n="eye" /></Link>
          <BotonIcono icono="panel-right" etiqueta="Vista rápida" onClick={() => acc.rapida(p)} />
          <BotonIcono icono="ellipsis" etiqueta="Más acciones" aria-haspopup="menu" onClick={(e) => menuPaciente(e.currentTarget, p, puede, acc)} />
      </div>
    </div>
  );
}

/** Tarjeta (renderCards · pm-pcard): centrada, tinte del sexo, punto de la última visita, caja de datos y barra. */
export function TarjetaPaciente({ p, i, sel, alternar, puede, ...acc }: Props) {
  const dv = p.diasVisita;
  const rec = dv === null ? 'nunca' : dv <= 90 ? 'reciente' : dv <= 365 ? 'media' : 'lejana';
  const recTxt = p.ultimaVisita ? `Última visita ${hace(p.ultimaVisita)}` : 'Sin visitas registradas';
  return (
    <article className={`eco-pac-card is-${sexoClase(p.sexo)}${sel ? ' is-sel' : ''}`} style={{ ['--i' as string]: i, ['--p' as string]: p.completitud }}>
      <label className="eco-pac-card__chk"><Check p={p} sel={sel} alternar={alternar} /></label>
      <span className={`eco-pac-card__rec is-${rec}`} title={recTxt} />
      <button type="button" className="eco-pac-card__ava" onClick={() => acc.rapida(p)} title={`Expediente completo al ${p.completitud} %`}><Cara p={p} /></button>
      <button type="button" className="eco-pac-card__name" onClick={() => acc.rapida(p)}>{p.nombreCompleto || 'Sin nombre'}</button>
      {p.nuevo && <em className="eco-pac-nuevo">Nuevo</em>}
      <div className="eco-pac-card__sub">
        {edadSexo(p)}
        {p.tipoSangre && p.tipoSangre !== 'Desconocido' && <> · <b className="eco-pac-card__sangre">{p.tipoSangre}</b></>}
      </div>
      {!!p.etiquetas.length && <div className="eco-pac-card__etq"><Etiquetas p={p} /></div>}
      <dl className="eco-pac-card__dl">
        <div><dt>Código</dt><dd>{p.codigo ?? '—'}</dd></div>
        <div><dt>Documento</dt><dd>{documento(p) || 'Sin documento'}</dd></div>
        <div><dt>Teléfono</dt><dd>{p.telefono ? <a href={`tel:${p.telefono}`}>{p.telefono}</a> : '—'}</dd></div>
        <div><dt>Seguro</dt><dd>{p.seguro ?? '—'}</dd></div>
      </dl>
      <div className="eco-pac-card__vis"><Icono n="calendar-check" /> {recTxt}</div>
      <div className="eco-pac-card__foot">
        <Progreso p={p} />
        <div className="ck-acts">
          <BotonIcono icono="panel-right" etiqueta="Vista rápida" onClick={() => acc.rapida(p)} />
          <a className="ck-iconbtn" href={rutaCarnet(p.id)} target="_blank" rel="noopener" aria-label="Carnet con QR" title="Carnet con QR"><Icono n="id-card" /></a>
          <BotonIcono icono="ellipsis" etiqueta="Más acciones" aria-haspopup="menu" onClick={(e) => menuPaciente(e.currentTarget, p, puede, acc)} />
        </div>
      </div>
    </article>
  );
}
