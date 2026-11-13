import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { DatosFicha } from '@ecovita/shared';
import { Icono } from '@/kit';
import { urlCrm } from '@/lib/crm';
import { enCrm, rutaCarnet } from '../api';
import { edad } from '../form/util';
import { Etiquetas } from './Etiquetas';
import { cuando, diasA, fechaPv, rd } from './piezas';

/**
 * Cabecera del expediente (pac_render_hero): blobs del color del sexo, alergias críticas, avatar con el anillo de
 * completitud, código, nombre, pastillas (edad, menor, sin documento, sexo, nacimiento, nacionalidad, sangre, seguro),
 * etiquetas, contacto (y tutor si es menor), acciones y las cuatro estadísticas (próxima cita, citas, HC, cuenta).
 */
interface Props {
  d: DatosFicha;
  puede: { editar: boolean; eval: boolean; cert: boolean; crearHc: boolean };
}

export function Hero({ d, puede }: Props) {
  const p = d.paciente;
  const [rota, setRota] = useState(false);
  const sx = p.sexo === 'F' ? 'f' : p.sexo === 'M' ? 'm' : 'o';
  const e = edad(p.fechaNacimiento ?? '');
  const ini = `${p.nombre[0] ?? 'P'}${p.apellido[0] ?? 'A'}`.toUpperCase();
  const criticas = d.alergias.filter((a) => ['severa', 'anafilaxia'].includes(a.severidad));
  const prox = d.proxima;
  const dProx = prox ? diasA(prox.fecha) ?? 0 : 0;
  const sinDoc = p.sinDocumento && !p.cedula && !p.pasaporte;
  return (
    <section className={`pv-hero pv-hero--${sx}`} aria-label="Expediente del paciente">
      <div className="pv-hero__blobs" aria-hidden="true"><i /><i /><i /></div>
      {!!criticas.length && (
        <div className="pv-hero__alert" role="alert">
          <Icono n="siren" /> <strong>Alergias críticas</strong>
          {criticas.map((a) => <span key={a.agente} className="pv-chip pv-chip--danger">{a.agente} · {a.severidad}</span>)}
        </div>
      )}
      <div className="pv-hero__main">
        <div className="pv-avatar is-in" style={{ ['--p' as string]: p.completitud }} title={`Expediente completo al ${p.completitud}%`}>
          <span className="pv-avatar__img is-static">{p.foto && !rota ? <img src={urlCrm(p.foto) ?? undefined} alt={`Foto de ${p.nombre}`} onError={() => setRota(true)} /> : <span>{ini}</span>}</span>
          <b className="pv-avatar__pct">{p.completitud}%</b>
        </div>
        <div className="pv-hero__id">
          {p.codigo && <div className="pv-hero__code">{p.codigo}</div>}
          <h1 className="pv-hero__name">{`${p.nombre} ${p.apellido}`.trim()}</h1>
          <div className="pv-hero__pills">
            {e && <span className="pv-pill"><Icono n="calendar-days" /> {e.txt}</span>}
            {p.esMenor && <span className="pv-pill pv-pill--menor"><Icono n="baby" /> Menor de edad</span>}
            {sinDoc && <span className="pv-pill pv-pill--sindoc"><Icono n="file-x" /> Sin documento</span>}
            <span className="pv-pill"><Icono n={sx === 'f' ? 'venus' : sx === 'm' ? 'mars' : 'user-round'} /> {sx === 'f' ? 'Femenino' : sx === 'm' ? 'Masculino' : 'Otro'}</span>
            {p.fechaNacimiento && <span className="pv-pill">{fechaPv(p.fechaNacimiento)}</span>}
            {p.nacionalidad && <span className="pv-pill"><Icono n="globe" /> {p.nacionalidad}</span>}
            {p.hc?.tipoSangre && p.hc.tipoSangre !== 'Desconocido' && <span className="pv-pill pv-pill--blood"><Icono n="droplet" /> {p.hc.tipoSangre}</span>}
            {p.hc?.seguro && <span className="pv-pill pv-pill--seg"><Icono n="shield-check" /> {p.hc.seguro}</span>}
          </div>
          <Etiquetas id={p.id} lista={p.etiquetas} editar={puede.editar} />
          <div className="pv-hero__contact">
            {p.telefono && <a href={`tel:${p.telefono}`}><Icono n="phone" /> {p.telefono}</a>}
            {p.email && <a href={`mailto:${p.email}`}><Icono n="mail" /> {p.email}</a>}
            {p.cedula ? <span><Icono n="id-card" /> {p.cedula}</span> : p.pasaporte ? <span><Icono n="id-card" /> Pasaporte {p.pasaporte}</span> : null}
            {p.direccion && <span><Icono n="map-pin" /> {p.direccion}</span>}
            {p.tutor && (
              <span className="pv-hero__tutor"><Icono n="shield-check" /> Tutor: <b>{p.tutor.nombre}</b>{p.tutor.parentesco ? ` (${p.tutor.parentesco.toLowerCase()})` : ''}
                {p.tutor.telefono && <> · <a href={`tel:${p.tutor.telefono}`}>{p.tutor.telefono}</a></>}{p.tutor.cedula ? ` · ${p.tutor.cedula}` : ''}</span>
            )}
          </div>
        </div>
        <div className="pv-hero__actions">
          <Link to="/pacientes" className="pv-hbtn pv-hbtn--ghost"><Icono n="arrow-left" /> Volver</Link>
          {puede.editar && <Link to={`/pacientes/${p.id}/editar`} className="pv-hbtn pv-hbtn--ghost"><Icono n="pencil" /> Editar</Link>}
          <a href={rutaCarnet(p.id)} target="_blank" rel="noopener" className="pv-hbtn pv-hbtn--ghost" title="Carnet del paciente con QR para imprimir"><Icono n="id-card" /> Carnet</a>
          {puede.eval && <a href={enCrm.evaluacion(p.id)} target="_blank" rel="noopener" className="pv-hbtn pv-hbtn--ghost"><Icono n="stethoscope" /> Evaluación</a>}
          {puede.cert && <a href={enCrm.certificado(p.id)} target="_blank" rel="noopener" className="pv-hbtn pv-hbtn--solid"><Icono n="scroll-text" /> Certificado</a>}
        </div>
      </div>
      <div className="pv-hero__stats">
        {prox ? (
          <div className="pv-stat pv-stat--accent"><span className="pv-stat__ico"><Icono n="calendar-clock" /></span>
            <div><small>Próxima cita</small><b>{fechaPv(prox.fecha, true).slice(0, 5)}{fechaPv(prox.fecha, true).slice(10)}</b><em>{cuando(dProx)} · {prox.estudio ?? 'Cita médica'}</em></div></div>
        ) : (
          <div className="pv-stat"><span className="pv-stat__ico"><Icono n="calendar-plus" /></span>
            <div><small>Próxima cita</small><b>Sin programar</b><em><a href={enCrm.agendar(p.id)} target="_blank" rel="noopener">Agendar ahora</a></em></div></div>
        )}
        <div className="pv-stat"><span className="pv-stat__ico"><Icono n="calendar-check" /></span>
          <div><small>Citas registradas</small><b>{d.citas.length}</b><em>{d.ultimaEval ? `Última evaluación ${fechaPv(d.ultimaEval.fecha)}` : 'Sin evaluaciones'}</em></div></div>
        {p.hc ? (
          <div className="pv-stat"><span className="pv-stat__ico"><Icono n="clipboard-check" /></span>
            <div><small>Historia clínica</small><b>{p.hc.expediente ?? 'Creada'}</b><em><a href={enCrm.hc(p.id)} target="_blank" rel="noopener">Abrir expediente</a></em></div></div>
        ) : (
          <div className="pv-stat pv-stat--warn"><span className="pv-stat__ico"><Icono n="triangle-alert" /></span>
            <div><small>Historia clínica</small><b>Sin crear</b><em>{puede.crearHc ? <a href={enCrm.hc(p.id, true)} target="_blank" rel="noopener">Crear historia clínica</a> : 'Pendiente'}</em></div></div>
        )}
        <div className={`pv-stat ${d.saldo > 0 ? 'pv-stat--danger' : 'pv-stat--ok'}`}><span className="pv-stat__ico"><Icono n={d.saldo > 0 ? 'wallet' : 'circle-check'} /></span>
          <div><small>Estado de cuenta</small><b>{d.saldo > 0 ? rd(d.saldo) : 'Al día'}</b><em>{d.saldo > 0 ? 'Saldo pendiente' : 'Sin saldo pendiente'}</em></div></div>
      </div>
    </section>
  );
}
