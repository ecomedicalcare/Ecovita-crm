import type { ExpedienteHc } from '@ecovita/shared';
import { useNavigate } from 'react-router-dom';
import { Boton, BotonIcono, Codigo, Icono, abrirMenu, fecha, hace, nf, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { ROTULO } from '../clases';
import { enCrm, pdf } from '../api';
import { Avatar, conK, errorDe, nombreDe, sevI, sexoTxt } from '../util';
import { AMBAR, ROSA, VERDE, VIOLETA } from '../colores';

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
    { ico: 'flask-conical', txt: 'Orden de laboratorio o imágenes', href: enCrm.orden(p.id, ult?.id) },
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
  const dato = 'inline-flex items-center gap-1 rounded-full border border-border bg-card/70 px-2.5 py-1 text-xs font-bold [&>svg]:size-3.5';
  const apagado = 'italic font-semibold text-muted-foreground';
  return (
    <section aria-label="Expediente" className="bg-hc-cabecera relative grid grid-cols-1 gap-4 overflow-hidden rounded-2xl border border-border p-6 shadow-card animable:animate-pac-entra max-md:p-4 xl:grid-cols-hc-cabecera">
      <div className="flex min-w-0 items-center gap-4 max-md:flex-col max-md:items-start">
        <Avatar p={p} grande />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground"><Codigo>{hc.numero_expediente}</Codigo> <span>Expediente desde {fecha(hc.created_at)}</span></div>
          <h1 className="mt-1 mb-2 text-titulo wrap-anywhere">{nombreDe(p)}</h1>
          <div className="flex flex-wrap gap-2">
            {p.edad && <span className={dato}><Icono n="cake" /> {p.edad}</span>}
            {sexoTxt(p.sexo) && <span className={dato}><Icono n={p.sexo === 'F' ? 'venus' : 'mars'} /> {sexoTxt(p.sexo)}</span>}
            {(p.cedula || p.pasaporte) && <span className={dato}><Icono n="id-card" /> {p.cedula || p.pasaporte}</span>}
            {ts ? <span className={cn(dato, 'border-destructive/25 bg-destructive/10 font-extrabold text-destructive-texto')}><Icono n="droplet" /> {ts}</span>
              : <span className={cn(dato, apagado)}><Icono n="droplet" /> Grupo sanguíneo sin dato</span>}
            {hc.seguro_medico && <span className={dato}><Icono n="shield-check" /> {hc.seguro_medico}{hc.numero_poliza ? ` · ${hc.numero_poliza}` : ''}</span>}
            {hc.ocupacion && <span className={dato}><Icono n="briefcase" /> {hc.ocupacion}</span>}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground [&>*]:inline-flex [&>*]:items-center [&>*]:gap-1">
            {p.telefono && <a className="text-inherit no-underline hover:text-primary" href={`tel:${p.telefono}`}><Icono n="phone" /> {p.telefono}</a>}
            {hc.contacto_nombre
              ? <span><Icono n="siren" /> Emergencia: <b className="text-foreground">{hc.contacto_nombre}</b>{hc.contacto_parentesco ? ` (${hc.contacto_parentesco})` : ''}{hc.contacto_telefono ? ` · ${hc.contacto_telefono}` : ''}</span>
              : <span className={apagado}><Icono n="siren" /> Sin contacto de emergencia</span>}
            {hc.acompanante && <span><Icono n="users-round" /> Acompañante: {hc.acompanante}</span>}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-start gap-2 xl:justify-end print:hidden max-md:[&>button]:flex-auto">
        {d.puede.consultar && borr && <Boton variante="warn" icono="file-pen-line" onClick={() => editar(borr.id)}>Continuar borrador</Boton>}
        {d.puede.consultar && <Boton variante="primary" icono="stethoscope" onClick={nueva}>Nueva consulta</Boton>}
        {perm.agendar && <Boton icono="calendar-plus" onClick={() => navegar(enCrm.agendar(p.id, prox && prox >= hoy ? prox : null))}>Agendar</Boton>}
        <Boton icono="file-plus-2" onClick={(e) => docs(e.currentTarget)}>Documento</Boton>
        <BotonIcono icono="ellipsis-vertical" etiqueta="Más opciones" onClick={(e) => mas(e.currentTarget)} />
      </div>
      <dl className="col-span-full m-0 grid grid-cols-2 gap-2 border-t border-dashed border-border pt-4 lg:grid-cols-4">
        <Cifra t="Consultas" v={nf(cerr.length)} d={d.consultas.length > cerr.length ? `${d.consultas.length - cerr.length} en borrador` : cerr.length ? `desde ${fecha(cerr[cerr.length - 1]!.fecha_consulta)}` : 'Ninguna aún'} />
        <Cifra t="Última consulta" v={ult ? hace(ult.fecha_consulta) : '—'} d={ult ? ult.diagnostico_nombre || ult.motivo_consulta || '' : 'Sin consultas'} />
        <Cifra t="Próximo control" tono={vencido ? 'peligro' : prox ? 'info' : undefined} v={prox ? fecha(prox) : '—'} d={prox ? (vencido ? `Vencido ${hace(prox)}` : hace(prox)) : 'Sin programar'} />
        <Cifra t="Médico de cabecera" v={mr ? nombreDe(mr) : '—'} d={mr ? mr.especialidad ?? '' : 'Sin asignar'} />
      </dl>
    </section>
  );
}

/** Una cifra de la cabecera: rótulo, valor y una línea de detalle; `peligro` (control vencido) la pinta de rojo. */
function Cifra({ t, v, d, tono }: { t: string; v: string; d: string; tono?: 'peligro' | 'info' }) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-0.5 rounded-lg border border-border bg-card/75 px-3 py-2',
      tono === 'peligro' && 'border-destructive/35 bg-destructive/6')}>
      <dt className={ROTULO}>{t}</dt>
      <dd className={cn('m-0 truncate text-base font-extrabold', tono === 'peligro' ? 'text-destructive-texto' : tono === 'info' ? 'text-info-texto' : 'text-foreground')}>{v}</dd>
      <dd className="m-0 truncate text-xs text-muted-foreground">{d || ' '}</dd>
    </div>
  );
}

/** Ficha de una alerta (alergia, condición, medicación): el color de la pieza y, al tocarla, abre su pestaña. */
function Ficha({ k, aviso, titulo, onClick, children }: { k: string; aviso?: boolean; titulo?: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" style={conK(k)} title={titulo} onClick={onClick}
      className={cn('inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border border-k/30 bg-k/10 px-3 text-xs font-extrabold text-foreground transition-transform pointer-coarse:min-h-12 hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&>svg]:size-3.5 [&>svg]:text-k [&_small]:font-bold [&_small]:opacity-80',
        aviso && 'border-dashed')}>{children}</button>
  );
}

export function Alertas({ d, ir }: { d: ExpedienteHc; ir: (tab: string) => void }) {
  const act = d.tratamientos.filter((t) => t.activo).length;
  const rot = cn(ROTULO, 'min-w-24 max-md:w-full max-md:min-w-0');
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className={rot}>Alergias</span>
        {d.alergias.length ? d.alergias.map((a) => {
          const s = sevI(a.severidad);
          return <Ficha key={a.id} k={s.c} titulo={a.reaccion ?? ''} onClick={() => ir('alergias')}><Icono n="shield-alert" /> {a.agente} <small>{s.l}</small></Ficha>;
        }) : d.hc.no_aplica.includes('alergias')
          ? <Ficha k={VERDE} onClick={() => ir('alergias')}><Icono n="shield-check" /> Niega alergias</Ficha>
          : <Ficha k={AMBAR} aviso onClick={() => ir('alergias')}><Icono n="shield-question" /> Alergias no registradas</Ficha>}
      </div>
      {(d.cronicas.length > 0 || act > 0) && (
        <div className="flex flex-wrap items-center gap-2">
          <span className={rot}>Condiciones</span>
          {d.cronicas.length ? d.cronicas.map((c) => <Ficha key={c} k={VIOLETA} onClick={() => ir('antecedentes')}><Icono n="activity" /> {c}</Ficha>)
            : <span className="text-xs text-muted-foreground">Sin condiciones crónicas registradas</span>}
          {act > 0 && <Ficha k={ROSA} onClick={() => ir('medicacion')}><Icono n="pill" /> {act} medicamento{act === 1 ? '' : 's'} activo{act === 1 ? '' : 's'}</Ficha>}
        </div>
      )}
    </div>
  );
}
