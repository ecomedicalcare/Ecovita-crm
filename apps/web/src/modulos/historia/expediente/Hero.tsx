import type { ExpedienteHc } from '@ecovita/shared';
import { useNavigate } from 'react-router-dom';
import { Boton, BotonIcono, Icono, abrirMenu, fecha, hace, nf, toast } from '@/kit';
import { enCrm, pdf } from '../api';
import { Avatar, errorDe, nombreDe, sevI, sexoTxt } from '../util';
import '@/kit/estilos/modulos/historia.css';

/**
 * Cabecera del expediente (Exp.pintar): avatar, número, nombre, datos (edad, sexo, documento, grupo sanguíneo, seguro,
 * ocupación), contacto y emergencia, acciones (continuar borrador, nueva consulta, agendar, documento, más) y cuatro
 * cifras (consultas, última, próximo control, médico de cabecera). Debajo, las alertas (alergias y condiciones).
 */
interface Props {
  d: ExpedienteHc;
  hoy: string;
  perm: { agendar: boolean; pacientes: boolean; indicar: boolean };
  nueva: () => void;
  editar: (id: number) => void;
  ir: (tab: string) => void;
  irPaciente: (editar?: boolean) => void;
}

export function Hero({ d, hoy, perm, nueva, editar, ir, irPaciente }: Props) {
  const navegar = useNavigate();
  const p = d.paciente, hc = d.hc;
  const cerr = d.consultas.filter((c) => c.estado === 'cerrada');
  const ult = cerr[0] ?? null;
  const prox = ult?.proximo_control ?? null;
  const vencido = !!prox && prox < hoy;
  const borr = d.consultas.find((c) => c.estado === 'borrador' && c.puede_editar);
  const mr = d.medico_ref;
  const ts = hc.tipo_sangre && hc.tipo_sangre !== 'Desconocido' ? hc.tipo_sangre : '';
  const docs = (b: HTMLElement) => abrirMenu(b, [
    { ico: 'pill', txt: `Receta${ult ? ' (de la última consulta)' : ''}`, href: enCrm.receta(p.id, { consulta: ult?.id }) },
    { ico: 'pill-bottle', txt: 'Receta con la medicación activa', href: enCrm.receta(p.id, { hc: hc.id }) },
    { ico: 'flask-conical', txt: 'Orden de laboratorio / imágenes', href: enCrm.orden(p.id, ult?.id) },
    { ico: 'award', txt: 'Certificado médico', href: enCrm.certificadoNuevo(p.id) },
  ]);
  const mas = (b: HTMLElement) => abrirMenu(b, [
    { ico: 'file-text', txt: 'PDF del expediente completo', fn: () => void pdf(p.id).catch((e) => toast('error', errorDe(e))) },
    ult && { ico: 'file-check-2', txt: 'PDF de la última consulta', fn: () => void pdf(p.id, ult.id).catch((e) => toast('error', errorDe(e))) },
    '-',
    perm.pacientes && { ico: 'user-round', txt: 'Ver ficha en Pacientes', fn: () => irPaciente() },
    perm.pacientes && { ico: 'user-round-pen', txt: 'Editar datos personales', fn: () => irPaciente(true) },
    d.puede.editar && { ico: 'id-card', txt: 'Datos generales del expediente', fn: () => ir('generales') },
  ]);
  return (
    <section className="hc-hero" aria-label="Expediente">
      <span className="hc-hero__blob" />
      <div className="hc-hero__main">
        <Avatar p={p} grande />
        <div className="hc-hero__id">
          <div className="hc-hero__kicker"><span className="ck-code">{hc.numero_expediente}</span> <span>Expediente desde {fecha(hc.created_at)}</span></div>
          <h1 className="hc-hero__name">{nombreDe(p)}</h1>
          <div className="hc-hero__chips">
            {p.edad && <span><Icono n="cake" /> {p.edad}</span>}
            {sexoTxt(p.sexo) && <span><Icono n={p.sexo === 'F' ? 'venus' : 'mars'} /> {sexoTxt(p.sexo)}</span>}
            {(p.cedula || p.pasaporte) && <span><Icono n="id-card" /> {p.cedula || p.pasaporte}</span>}
            {ts ? <span className="hc-blood hc-blood--lg"><Icono n="droplet" /> {ts}</span> : <span className="hc-chip-muted"><Icono n="droplet" /> Grupo sanguíneo sin dato</span>}
            {hc.seguro_medico && <span><Icono n="shield-check" /> {hc.seguro_medico}{hc.numero_poliza ? ` · ${hc.numero_poliza}` : ''}</span>}
            {hc.ocupacion && <span><Icono n="briefcase" /> {hc.ocupacion}</span>}
          </div>
          <div className="hc-hero__contact">
            {p.telefono && <a href={`tel:${p.telefono}`}><Icono n="phone" /> {p.telefono}</a>}
            {hc.contacto_nombre
              ? <span><Icono n="siren" /> Emergencia: <b>{hc.contacto_nombre}</b>{hc.contacto_parentesco ? ` (${hc.contacto_parentesco})` : ''}{hc.contacto_telefono ? ` · ${hc.contacto_telefono}` : ''}</span>
              : <span className="hc-chip-muted"><Icono n="siren" /> Sin contacto de emergencia</span>}
            {hc.acompanante && <span><Icono n="users-round" /> Acompañante: {hc.acompanante}</span>}
          </div>
        </div>
      </div>
      <div className="hc-hero__acts">
        {d.puede.consultar && borr && <Boton variante="warn" icono="file-pen-line" onClick={() => editar(borr.id)}>Continuar borrador</Boton>}
        {d.puede.consultar && <Boton variante="primary" icono="stethoscope" onClick={nueva}>Nueva consulta</Boton>}
        {perm.agendar && <Boton icono="calendar-plus" onClick={() => navegar(enCrm.agendar(p.id, prox && prox >= hoy ? prox : null))}>Agendar</Boton>}
        <Boton icono="file-plus-2" onClick={(e) => docs(e.currentTarget)}>Documento</Boton>
        <BotonIcono icono="ellipsis-vertical" etiqueta="Más opciones" onClick={(e) => mas(e.currentTarget)} />
      </div>
      <div className="hc-hero__stats">
        <div><small>Consultas</small><b>{nf(cerr.length)}</b><em>{d.consultas.length > cerr.length ? `${d.consultas.length - cerr.length} en borrador` : cerr.length ? `desde ${fecha(cerr[cerr.length - 1]!.fecha_consulta)}` : 'Ninguna aún'}</em></div>
        <div><small>Última consulta</small><b>{ult ? hace(ult.fecha_consulta) : '—'}</b><em>{ult ? ult.diagnostico_nombre || ult.motivo_consulta || '' : 'Sin consultas'}</em></div>
        <div className={vencido ? 'is-danger' : prox ? 'is-info' : ''}><small>Próximo control</small><b>{prox ? fecha(prox) : '—'}</b><em>{prox ? (vencido ? `Vencido ${hace(prox)}` : hace(prox)) : 'Sin programar'}</em></div>
        <div><small>Médico de cabecera</small><b>{mr ? nombreDe(mr) : '—'}</b><em>{mr ? mr.especialidad ?? '' : 'Sin asignar'}</em></div>
      </div>
    </section>
  );
}

export function Alertas({ d, ir }: { d: ExpedienteHc; ir: (tab: string) => void }) {
  const act = d.tratamientos.filter((t) => t.activo).length;
  return (
    <div className="hc-alerts">
      <div className="hc-alerts__g">
        <span className="hc-alerts__l">Alergias</span>
        {d.alergias.length ? d.alergias.map((a) => {
          const s = sevI(a.severidad);
          return <button type="button" key={a.id} className="hc-alert-chip" style={{ ['--k' as string]: s.c }} title={a.reaccion ?? ''} onClick={() => ir('alergias')}><Icono n="shield-alert" /> {a.agente} <small>{s.l}</small></button>;
        }) : d.hc.no_aplica.includes('alergias')
          ? <button type="button" className="hc-alert-chip" style={{ ['--k' as string]: '#059669' }} onClick={() => ir('alergias')}><Icono n="shield-check" /> Niega alergias</button>
          : <button type="button" className="hc-alert-chip is-warn" onClick={() => ir('alergias')}><Icono n="shield-question" /> Alergias no registradas</button>}
      </div>
      {(d.cronicas.length > 0 || act > 0) && (
        <div className="hc-alerts__g">
          <span className="hc-alerts__l">Condiciones</span>
          {d.cronicas.length ? d.cronicas.map((c) => <button type="button" key={c} className="hc-alert-chip" style={{ ['--k' as string]: '#7c3aed' }} onClick={() => ir('antecedentes')}><Icono n="activity" /> {c}</button>)
            : <span className="ck-muted">Sin condiciones crónicas registradas</span>}
          {act > 0 && <button type="button" className="hc-alert-chip" style={{ ['--k' as string]: '#db2777' }} onClick={() => ir('medicacion')}><Icono n="pill" /> {act} medicamento{act === 1 ? '' : 's'} activo{act === 1 ? '' : 's'}</button>}
        </div>
      )}
    </div>
  );
}
