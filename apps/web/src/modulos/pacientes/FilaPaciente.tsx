import type { FilaPaciente as Fila } from '@ecovita/shared';
import { ETIQUETAS_PACIENTE } from '@ecovita/shared';
import { BotonIcono, Icono, abrirMenu, money } from '@/kit';
import { Burbuja } from '@/marco/cuenta/Burbuja';
import { enCrm } from './api';

/**
 * Una fila de la lista (pacientes.php › tabla): selección, paciente (foto o iniciales con su anillo de completitud,
 * «Nuevo» y etiquetas), identificación, contacto, seguimiento (alergia, saldo, estudios, certificado, seguro, empresa),
 * expediente (HC con su barra de completitud) y acciones. En celular la fila pasa a tarjeta (data-label). En modo
 * tarjetas se dibuja igual pero como .eco-pac-card.
 */
export interface AccionesFila {
  rapida: (p: Fila) => void;
  desactivar: (p: Fila) => void;
  papelera: (p: Fila) => void;
}
interface Props extends AccionesFila {
  p: Fila;
  i: number;
  sel: boolean;
  alternar: (id: number) => void;
  puede: { editar: boolean; eliminar: boolean; hc: boolean; crearHc: boolean; citas: boolean };
  tarjeta?: boolean;
}

const tono = (c: number) => (c >= 80 ? 'ok' : c >= 50 ? 'warn' : 'err');

function Seguimiento({ p }: { p: Fila }) {
  const a = p.alertas;
  const t: [string, string, string][] = [];
  if (a.alergia) t.push(['danger', 'siren', `${a.alergia} alergia${a.alergia === 1 ? '' : 's'}`]);
  if (a.saldo > 0) t.push(['danger', 'wallet', money(a.saldo)]);
  if (a.estudios) t.push(['warn', 'microscope', `${a.estudios} estudio${a.estudios === 1 ? '' : 's'}`]);
  if (a.cert) t.push(['ok', 'scroll-text', 'Certificado']);
  if (p.seguro) t.push(['info', 'shield-check', p.seguro]);
  if (p.empresa) t.push(['', 'building-2', p.empresa]);
  if (!t.length) return <span className="eco-pac-muted">—</span>;
  return <div className="eco-pac-tags">{t.map(([c, i, x]) => <span key={i + x} className={`eco-pac-tag is-${c}`}><Icono n={i} /> {x}</span>)}</div>;
}

export function FilaPaciente({ p, i, sel, alternar, puede, tarjeta, rapida, desactivar, papelera }: Props) {
  const menu = (btn: HTMLElement) =>
    abrirMenu(btn, [
      { txt: 'Abrir expediente', ico: 'folder-open', href: enCrm.expediente(p.id), target: '_blank' },
      { txt: 'Vista rápida', ico: 'eye', fn: () => rapida(p) },
      puede.editar && { txt: 'Editar datos', ico: 'pencil', href: enCrm.editar(p.id), target: '_blank' },
      { txt: 'Nueva evaluación', ico: 'stethoscope', href: enCrm.evaluacion(p.id), target: '_blank' },
      puede.citas && { txt: 'Agendar cita', ico: 'calendar-plus', href: enCrm.agendar(p.id), target: '_blank' },
      p.hcId ? puede.hc && { txt: 'Historia clínica', ico: 'clipboard-list', href: enCrm.hc(p.id), target: '_blank' }
        : puede.crearHc && { txt: 'Crear historia clínica', ico: 'clipboard-plus', href: enCrm.hc(p.id, true), target: '_blank' },
      { txt: 'Carnet del paciente', ico: 'id-card', href: enCrm.carnet(p.id), target: '_blank' },
      puede.eliminar && '-',
      puede.eliminar && { txt: 'Desactivar', ico: 'user-x', fn: () => desactivar(p) },
      puede.eliminar && { txt: 'Mover a la papelera', ico: 'trash-2', danger: true, fn: () => papelera(p) },
    ]);

  const quien = (
    <div className="eco-pac-u">
      <span className={`eco-pac-av is-${tono(p.completitud)}`} style={{ ['--p' as string]: p.completitud }} title={`Expediente ${p.completitud}% completo`}>
        <Burbuja nombre={p.nombreCompleto} foto={p.foto ?? ''} punto={false} />
      </span>
      <span className="eco-pac-u__t">
        <button type="button" className="eco-pac-nombre" onClick={() => rapida(p)}>{p.nombreCompleto || 'Sin nombre'}</button>
        <span className="eco-pac-u__meta">
          {p.nuevo && <em className="eco-pac-nuevo">Nuevo</em>}
          {[p.sexo, p.edad !== null ? `${p.edad} años` : null].filter(Boolean).join(' · ') || 'Sin edad registrada'}
        </span>
        {!!p.etiquetas.length && (
          <span className="eco-pac-etqs">
            {p.etiquetas.map((e) => {
              const x = ETIQUETAS_PACIENTE[e];
              return x ? <span key={e} className="eco-pac-etq" style={{ ['--ec' as string]: x[2] }} title={x[0]}><Icono n={x[1]} /> {x[0]}</span> : null;
            })}
          </span>
        )}
      </span>
    </div>
  );
  const ident = (
    <div className="eco-pac-id">
      <code>{p.codigo ?? '—'}</code>
      <small>{p.cedula ? `Céd. ${p.cedula}` : p.pasaporte ? `Pas. ${p.pasaporte}` : 'Sin documento'}</small>
    </div>
  );
  const contacto = (
    <div className="eco-pac-contacto">
      {p.telefono ? <a href={`tel:${p.telefono}`}><Icono n="phone" /> {p.telefono}</a> : <span className="eco-pac-muted">Sin teléfono</span>}
      {p.email && <a href={`mailto:${p.email}`}><Icono n="mail" /> {p.email}</a>}
    </div>
  );
  const exp = (
    <div className="eco-pac-exp">
      {p.hcId
        ? <a href={enCrm.hc(p.id)} target="_blank" rel="noopener"><Icono n="clipboard-check" /> {p.expediente ?? 'HC'}</a>
        : puede.crearHc ? <a className="is-crear" href={enCrm.hc(p.id, true)} target="_blank" rel="noopener"><Icono n="clipboard-plus" /> Crear HC</a> : <span className="eco-pac-muted">Sin HC</span>}
      <span className={`eco-pac-bar is-${tono(p.completitud)}`} title={p.faltan.length ? `Falta: ${p.faltan.join(', ')}` : 'Expediente completo'}><i style={{ width: `${p.completitud}%` }} /></span>
      <small>{p.completitud}% completo</small>
    </div>
  );
  const acciones = (
    <div className="ck-acts eco-pac-acc">
      <BotonIcono icono="eye" etiqueta="Vista rápida" onClick={() => rapida(p)} />
      <a className="ck-iconbtn" href={enCrm.expediente(p.id)} target="_blank" rel="noopener" aria-label="Abrir expediente" title="Abrir expediente"><Icono n="folder-open" /></a>
      <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(e) => menu(e.currentTarget)} />
    </div>
  );
  const check = (
    <label className="eco-pac-check" title="Seleccionar">
      <input type="checkbox" className="ck-chk" checked={sel} onChange={() => alternar(p.id)} aria-label={`Seleccionar a ${p.nombreCompleto}`} />
    </label>
  );

  if (tarjeta)
    return (
      <article className={`ck-card eco-pac-card${sel ? ' is-sel' : ''}`} style={{ ['--i' as string]: i }}>
        <header>{check}{quien}{acciones}</header>
        <div className="eco-pac-card__fila">{ident}{contacto}</div>
        <Seguimiento p={p} />
        {exp}
      </article>
    );
  return (
    <tr className={`ck-row${sel ? ' is-sel' : ''}`} style={{ ['--i' as string]: i }}>
      <td className="c-chk">{check}</td>
      <td className="c-main" data-label="Paciente">{quien}</td>
      <td data-label="Identificación">{ident}</td>
      <td data-label="Contacto">{contacto}</td>
      <td data-label="Seguimiento"><Seguimiento p={p} /></td>
      <td data-label="Expediente">{exp}</td>
      <td className="c-act">{acciones}</td>
    </tr>
  );
}
