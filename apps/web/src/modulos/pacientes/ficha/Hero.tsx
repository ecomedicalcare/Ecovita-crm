import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { DatosFicha } from '@ecovita/shared';
import { BotonEnlace, Icono } from '@/kit';
import { cn } from '@/lib/utils';
import { Insignia } from '@/components/ecognia/Insignias';
import { FOCO } from '../clases';
import { urlArchivo } from '@/lib/archivos';
import { enCrm, rutaCarnet, rutaHistoria } from '../api';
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
  const enlace = cn('font-bold text-tono no-underline hover:underline', FOCO);
  const dato = (tono: string, ico: string, rotulo: string, valor: ReactNode, pie: ReactNode) => (
    <div data-tono={tono} className="pac-tono ficha-dato flex items-center gap-3 border border-border bg-card/80 px-3.5 py-3 backdrop-blur-md transition-all hover:shadow-card-hover animable:hover:-translate-y-0.5">
      <span className="ficha-gota inline-grid size-10 flex-none place-items-center bg-tono-medio text-lg text-tono"><Icono n={ico} /></span>
      <div className="flex min-w-0 flex-col leading-tight">
        <small className="text-2xs font-extrabold tracking-wider text-muted-foreground uppercase">{rotulo}</small>
        <b className="text-base font-extrabold">{valor}</b><span className="text-xs text-muted-foreground">{pie}</span>
      </div>
    </div>
  );
  return (
    <section data-sexo={sx} className="ficha-cabecera relative isolate min-w-0 overflow-hidden border border-border bg-card px-4 pt-5 pb-4 shadow-card animable:animate-pac-sube sm:px-6.5 sm:pt-6 sm:pb-5" aria-label="Expediente del paciente">
      {!!criticas.length && (
        <div className="-mt-1 mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-destructive/25 bg-destructive/10 px-3.5 py-2 text-sm text-destructive-texto animable:animate-ficha-alerta" role="alert">
          <Icono n="siren" /> <strong>Alergias críticas</strong>
          {criticas.map((a) => <Insignia key={a.agente} tono="peligro">{a.agente} · {a.severidad}</Insignia>)}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-4 sm:gap-5.5">
        <div className="ficha-avatar relative size-25 flex-none rounded-full animable:animate-pac-aparece sm:size-31" style={{ ['--p' as string]: p.completitud }} title={`Expediente completo al ${p.completitud}%`}>
          <span className="bg-ficha-cara absolute inset-1.5 grid place-items-center overflow-hidden rounded-full text-3xl font-extrabold text-white sm:inset-1.75">
            {p.foto && !rota ? <img className="size-full object-cover" src={urlArchivo(p.foto) ?? undefined} alt={`Foto de ${p.nombre}`} onError={() => setRota(true)} /> : <span>{ini}</span>}
          </span>
          <b className="absolute -right-0.5 bottom-0.5 rounded-full border border-border bg-card px-2 py-0.5 text-2xs font-extrabold text-foreground shadow-md">{p.completitud}%</b>
        </div>
        <div className="min-w-0 flex-auto basis-70">
          {p.codigo && <div className="inline-block rounded-full bg-marca-suave px-2.5 py-0.5 font-mono text-xs font-extrabold tracking-wide text-primary dark:text-primary-claro">{p.codigo}</div>}
          <h1 className="mt-1.5 mb-2 text-3xl leading-tight font-extrabold tracking-tight sm:text-4xl">{`${p.nombre} ${p.apellido}`.trim()}</h1>
          <div className="flex flex-wrap gap-1.5">
            {e && <Insignia icono="calendar-days">{e.txt}</Insignia>}
            {p.esMenor && <Insignia tono="aviso" icono="baby">Menor de edad</Insignia>}
            {sinDoc && <Insignia tono="info" icono="file-x">Sin documento</Insignia>}
            <Insignia icono={sx === 'f' ? 'venus' : sx === 'm' ? 'mars' : 'user-round'}>{sx === 'f' ? 'Femenino' : sx === 'm' ? 'Masculino' : 'Otro'}</Insignia>
            {p.fechaNacimiento && <Insignia>{fechaPv(p.fechaNacimiento)}</Insignia>}
            {p.nacionalidad && <Insignia icono="globe">{p.nacionalidad}</Insignia>}
            {p.hc?.tipoSangre && p.hc.tipoSangre !== 'Desconocido' && <Insignia tono="peligro" icono="droplet">{p.hc.tipoSangre}</Insignia>}
            {p.hc?.seguro && <Insignia tono="ok" icono="shield-check">{p.hc.seguro}</Insignia>}
          </div>
          <Etiquetas id={p.id} lista={p.etiquetas} editar={puede.editar} />
          <div className="mt-3 flex flex-wrap gap-x-4.5 gap-y-1.5 text-sm text-muted-foreground *:inline-flex *:items-center *:gap-1.5 *:text-inherit *:no-underline">
            {p.telefono && <a className="hover:text-primary" href={`tel:${p.telefono}`}><Icono n="phone" /> {p.telefono}</a>}
            {p.email && <a className="hover:text-primary" href={`mailto:${p.email}`}><Icono n="mail" /> {p.email}</a>}
            {p.cedula ? <span><Icono n="id-card" /> {p.cedula}</span> : p.pasaporte ? <span><Icono n="id-card" /> Pasaporte {p.pasaporte}</span> : null}
            {p.direccion && <span><Icono n="map-pin" /> {p.direccion}</span>}
            {p.tutor && (
              <span><Icono n="shield-check" /> Tutor: <b className="font-extrabold">{p.tutor.nombre}</b>{p.tutor.parentesco ? ` (${p.tutor.parentesco.toLowerCase()})` : ''}
                {p.tutor.telefono && <> · <a className="text-inherit hover:text-primary" href={`tel:${p.tutor.telefono}`}>{p.tutor.telefono}</a></>}{p.tutor.cedula ? ` · ${p.tutor.cedula}` : ''}</span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 self-start max-lg:w-full max-sm:*:flex-1 max-sm:*:justify-center">
          <BotonEnlace variante="ghost" icono="arrow-left" href="/pacientes">Volver</BotonEnlace>
          {puede.editar && <BotonEnlace variante="ghost" icono="pencil" href={`/pacientes/${p.id}/editar`}>Editar</BotonEnlace>}
          <BotonEnlace variante="ghost" icono="id-card" href={rutaCarnet(p.id)} target="_blank" rel="noopener" title="Carnet del paciente con QR para imprimir">Carnet</BotonEnlace>
          {puede.eval && <BotonEnlace variante="ghost" icono="stethoscope" href={enCrm.evaluacion(p.id)}>Evaluación</BotonEnlace>}
          {puede.cert && <BotonEnlace variante="primary" icono="scroll-text" href={enCrm.certificado(p.id)}>Certificado</BotonEnlace>}
        </div>
      </div>
      <div className="mt-5 grid grid-cols-auto-dato gap-3">
        {prox ? dato('indigo', 'calendar-clock', 'Próxima cita', <>{fechaPv(prox.fecha, true).slice(0, 5)}{fechaPv(prox.fecha, true).slice(10)}</>, <>{cuando(dProx)} · {prox.estudio ?? 'Cita médica'}</>)
          : dato('acc', 'calendar-plus', 'Próxima cita', 'Sin programar', <Link className={enlace} to={enCrm.agendar(p.id)}>Agendar ahora</Link>)}
        {dato('acc', 'calendar-check', 'Citas registradas', d.citas.length, d.ultimaEval ? `Última evaluación ${fechaPv(d.ultimaEval.fecha)}` : 'Sin evaluaciones')}
        {p.hc ? dato('acc', 'clipboard-check', 'Historia clínica', p.hc.expediente ?? 'Creada', <Link className={enlace} to={rutaHistoria(p.id)}>Abrir expediente</Link>)
          : dato('warn', 'triangle-alert', 'Historia clínica', 'Sin crear', puede.crearHc ? <Link className={enlace} to={rutaHistoria(p.id, true)}>Crear historia clínica</Link> : 'Pendiente')}
        {dato(d.saldo > 0 ? 'danger' : 'ok', d.saldo > 0 ? 'wallet' : 'circle-check', 'Estado de cuenta', d.saldo > 0 ? rd(d.saldo) : 'Al día', d.saldo > 0 ? 'Saldo pendiente' : 'Sin saldo pendiente')}
      </div>
    </section>
  );
}
