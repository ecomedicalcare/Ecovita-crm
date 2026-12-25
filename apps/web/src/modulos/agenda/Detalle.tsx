import { Insignia } from '@/components/ecognia/Insignias';
import { NotaCampo } from '@/components/ecognia/Bloques';
import { DET } from './clasesDetalle';
import { ESTADO } from './vistas/clasesLista';
import { Clinico, Documentos, LineaTiempo, frase } from './DetalleExtras';
import { Link } from 'react-router-dom';
import { Origen } from './Origen';
import type { CitaAgenda, OpcionesAgenda } from '@ecovita/shared';
import { Boton, BotonEnlace, Icono, Panel, abrirMenu, fechaHora, hace, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { urlArchivo } from '@/lib/archivos';
import { rutaHcPaciente } from '../historia/rutas';
import { claveCita, cita, enviar } from './api';
import { colorDe, diaLargo, dinero, h12, nombreEstado } from './util';

/**
 * Detalle de la cita (agModalDetalle del CRM): estado y sala, fecha y hora, estudios con su médico y costo, cobro,
 * contacto (llamar / WhatsApp), datos del paciente, notas, receta, historial de cambios y notificaciones enviadas.
 * Acciones: llegada / atención / deshacer / volver a llamar, confirmar, completar, no se presentó y cancelar.
 */
export type AccionCita = 'llegada' | 'atencion' | 'deshacer' | 'llamar' | 'confirmada' | 'completada' | 'no_show' | 'cancelada' | 'pendiente' | 'editar' | 'papelera'
  | 'cobrar' | 'recibo' | 'anular_cobro' | 'corregir_cobro' | 'ticket' | 'acceso' | 'serie_mover' | 'serie_cancelar';
interface Props { base: CitaAgenda | null; op: OpcionesAgenda; hoy: string; onCerrar: () => void; accion: (c: CitaAgenda, a: AccionCita) => void }
const wa = (t: string, n: string) => `https://wa.me/${(t.replace(/\D/g, '').length === 10 ? '1' : '') + t.replace(/\D/g, '')}?text=${encodeURIComponent(`Hola ${n.split(' ')[0]}, le escribimos de la clínica sobre su cita.`)}`;

/** Recordatorio o SMS a mano (recordatorio / enviar_sms_manual). */
async function avisar(accion: 'recordatorio' | 'sms_manual', datos: Record<string, unknown> & { id?: number }) {
  try { toast('ok', (await enviar(accion, datos)).msg, { ms: 7000 }); } catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo enviar.'); }
}

export function Detalle({ base, op, hoy, onCerrar, accion }: Props) {
  const { datos } = useConsulta(claveCita(base?.id ?? 0), () => cita(base!.id), { activa: !!base, frescoMs: 3_000 });
  const d = datos && datos.cita.id === base?.id ? datos : null;
  const c = d?.cita ?? base;
  if (!c) return <Panel abierto={false} onCerrar={onCerrar} nombre="">{null}</Panel>;
  const activa = ['pendiente', 'confirmada'].includes(c.estado);
  const pe = op.perm.cambiarEstado;
  const esHoy = c.fecha.slice(0, 10) === hoy;
  // La acción que toca ahora: llegó → pasar a atención → completar (o confirmar si aún no es el día)
  const principal: [AccionCita, string, string] | null = !activa ? null
    : esHoy && !c.hora_llegada ? ['llegada', 'Llegó', 'log-in']
    : esHoy && !c.hora_inicio_atencion ? ['atencion', 'Pasar a atención', 'megaphone']
    : esHoy ? ['completada', 'Completar', 'flag']
    : c.estado === 'pendiente' ? ['confirmada', 'Confirmar', 'circle-check'] : null;
  const btn = (a: AccionCita, t: string, ico: string, variante: 'primary' | 'soft' | 'ghost' | 'warn' | 'ok' = 'ghost') =>
    <Boton variante={variante} tamano="sm" icono={ico} onClick={() => accion(c, a)}>{t}</Boton>;
  return (
    <Panel abierto={!!base} onCerrar={onCerrar} antetitulo={`Cita #${c.id}`} iconoAntetitulo="calendar-check" nombre={c.nombre}
      meta={<><span className={ESTADO} style={{ ['--k' as string]: colorDe(c) }}>{nombreEstado(c)}{c.turno ? ` · ${c.turno}` : ''}</span> <Origen c={c} /></>} acento={colorDe(c)}
      pie={<>
        {op.perm.editar && ['pendiente', 'confirmada'].includes(c.estado) && <Boton variante="ghost" icono="calendar-clock" onClick={() => accion(c, 'editar')}>Editar o reagendar</Boton>}
        {op.perm.hc && c.paciente_id && <BotonEnlace variante="primary" icono="stethoscope" href={rutaHcPaciente(c.paciente_id, { nueva: activa, cita: activa ? c.id : null })}>{activa ? 'Atender' : 'Historia clínica'}</BotonEnlace>}
      </>}>
      <div className={DET.raiz}>
        {pe && (
          <div className={DET.acciones}>
            {principal && btn(principal[0], principal[1], principal[2], 'primary')}
            {esHoy && c.hora_inicio_atencion && activa && btn('llamar', `Volver a llamar${c.llamados > 1 ? ` (${c.llamados})` : ''}`, 'bell-ring')}
            <Boton variante="ghost" tamano="sm" icono="chevron-down" onClick={(e) => abrirMenu(e.currentTarget, [
              !!c.hora_llegada && activa && { ico: 'undo-2', txt: c.hora_inicio_atencion ? 'Deshacer «en atención»' : 'Deshacer «llegó»', fn: () => accion(c, 'deshacer') },
              c.estado === 'pendiente' && principal?.[0] !== 'confirmada' && { ico: 'circle-check', txt: 'Confirmar', fn: () => accion(c, 'confirmada') },
              c.estado !== 'completada' && principal?.[0] !== 'completada' && { ico: 'flag', txt: 'Completar', fn: () => accion(c, 'completada') },
              ['cancelada', 'no_show', 'completada'].includes(c.estado) && !(c.estado === 'completada' && c.pagado) && { ico: 'rotate-ccw', txt: 'Volver a pendiente', fn: () => accion(c, 'pendiente') },
              '-',
              c.estado !== 'no_show' && !c.pagado && { ico: 'ban', txt: 'No se presentó', fn: () => accion(c, 'no_show') },
              c.estado !== 'cancelada' && !c.pagado && { ico: 'circle-x', txt: 'Cancelar la cita', fn: () => accion(c, 'cancelada'), danger: true },
              // ag-1d: la serie de citas repetidas
              !!c.serie_id && activa && op.perm.editar && { ico: 'repeat', txt: 'Mover esta y las siguientes', fn: () => accion(c, 'serie_mover') },
              !!c.serie_id && activa && !c.pagado && { ico: 'circle-x', txt: 'Cancelar esta y las siguientes', fn: () => accion(c, 'serie_cancelar'), danger: true },
              esHoy && !!c.hora_llegada && { ico: 'ticket', txt: 'Imprimir ticket de turno', fn: () => accion(c, 'ticket') },
              // qr-2a (V5): el ticket de acceso al portal con los documentos de la visita
              !!c.paciente_id && !['cancelada', 'no_show'].includes(c.estado) && { ico: 'qr-code', txt: 'Ticket de acceso al portal', fn: () => accion(c, 'acceso') },
              op.perm.eliminar && !c.pagado && { ico: 'trash-2', txt: 'Mandar a la papelera', fn: () => accion(c, 'papelera'), danger: true },
            ])}>Cambiar estado</Boton>
          </div>
        )}
        <LineaTiempo c={c} />
        <dl className={DET.datos}>
          <dt><Icono n="calendar" /> Fecha</dt><dd>{diaLargo(c.fecha)} · {c.hora ? h12(c.hora) : 'Sin hora'} <small>· {c.duracion} min{c.duracion_manual ? ' (ajustada)' : ''}</small></dd>
          {c.medico_nombre && <><dt><Icono n="stethoscope" /> Médico</dt><dd>{c.medico_nombre}</dd></>}
          {!!d?.extras?.recursos.length && <><dt><Icono n="monitor" /> Sala o equipo</dt><dd>{[...new Set(d.extras.recursos.map((r) => r.recurso))].join(', ')}</dd></>}
          {d?.extras?.agendo && <><dt><Icono n="user-round" /> Agendó</dt><dd>{d.extras.agendo}</dd></>}
          {c.hora_llegada && <><dt><Icono n="log-in" /> Llegada</dt><dd>{h12(c.hora_llegada.slice(11, 16))}{c.hora_inicio_atencion ? ` · atención ${h12(c.hora_inicio_atencion.slice(11, 16))}` : ` · esperando ${hace(c.hora_llegada).replace('hace ', '')}`}</dd></>}
        </dl>
        <section className={DET.seccion}>
          <h5><Icono n="clipboard-list" /> Estudios</h5>
          {c.estudios.length ? (
            <ul className={DET.estudios}>{c.estudios.map((e, i) => <li key={i}><b>{e.estudio}</b>{e.medico_nombre && <small>{e.medico_nombre}</small>}<span>{dinero(e.costo)}</span></li>)}</ul>
          ) : <p>{c.estudio ?? '—'}</p>}
          {!!c.serie_id && <NotaCampo><Icono n="repeat" /> Cita {c.serie_n ?? ''} de una serie repetida</NotaCampo>}
          {c.costo_final != null && (
            <p className={DET.total}>
              {c.descuento_valor ? <small>Original {dinero(c.costo_original)} · descuento {c.descuento_tipo === 'porcentaje' ? `${c.descuento_valor}%` : dinero(c.descuento_valor)}{c.descuento_motivo ? ` (${c.descuento_motivo})` : ''}</small> : null}
              {c.cobertura > 0 && <small>{c.ars_nombre ?? 'ARS'} cubre {dinero(c.cobertura)}{c.ars_autorizacion ? ` · autorización ${c.ars_autorizacion}` : ''}{c.ars_afiliado ? ` · afiliado ${c.ars_afiliado}` : ''}</small>}
              <b>{c.cobertura > 0 ? 'Paga el paciente' : 'Total'} {dinero(c.costo_final)}</b>
              {c.pagado ? <Insignia tono="ok" icono="badge-check">Cobrada{c.metodo_pago_nombre ? ` · ${c.metodo_pago_nombre}` : ''}{c.cuenta_destino_nombre ? ` · ${c.cuenta_destino_nombre}` : ''}</Insignia>
                : <Insignia tono="aviso">Por cobrar</Insignia>}
            </p>
          )}
          {pe && <Cobro c={c} op={op} accion={accion} />}
          <Documentos x={d?.extras} />
          {d?.cita.pagado_por_nombre && <NotaCampo>Cobró {d.cita.pagado_por_nombre}{c.pagado_at ? ` · ${fechaHora(c.pagado_at)}` : ''}{d.cita.asiento_numero ? ` · asiento ${d.cita.asiento_numero}` : ''}</NotaCampo>}
        </section>
        <section className={DET.seccion}>
          <h5><Icono n="user-round" /> Paciente</h5>
          <div className={DET.contacto}>
            {c.telefono && <BotonEnlace variante="ghost" tamano="sm" icono="phone" href={`tel:${c.telefono}`}>{c.telefono}</BotonEnlace>}
            {c.telefono && <BotonEnlace variante="ghost" tamano="sm" icono="message-circle" href={wa(c.telefono, c.nombre)} target="_blank" rel="noopener">WhatsApp</BotonEnlace>}
            {c.email && <BotonEnlace variante="ghost" tamano="sm" icono="mail" href={`mailto:${c.email}`}>Correo</BotonEnlace>}
            {op.perm.recordatorio && c.estado !== 'cancelada' && (c.email || c.telefono) && (
              <Boton variante="soft" tamano="sm" icono="send" onClick={(e) => abrirMenu(e.currentTarget, [
                !!c.email && { ico: 'mail', txt: 'Recordatorio por correo', fn: () => void avisar('recordatorio', { id: c.id, canal: 'email' }) },
                !!c.telefono && { ico: 'message-circle', txt: 'Recordatorio por WhatsApp', fn: () => void avisar('recordatorio', { id: c.id, canal: 'whatsapp' }) },
                !!c.email && !!c.telefono && { ico: 'send', txt: 'Por correo y WhatsApp', fn: () => void avisar('recordatorio', { id: c.id, canal: 'ambos' }) },
                !!c.telefono && '-',
                !!c.telefono && { ico: 'smartphone', txt: 'SMS: cita confirmada', fn: () => void avisar('sms_manual', { id: c.id, tipo: 'confirmada' }) },
                !!c.telefono && { ico: 'smartphone', txt: 'SMS: cita cancelada', fn: () => void avisar('sms_manual', { id: c.id, tipo: 'cancelada' }) },
                !!c.telefono && { ico: 'smartphone', txt: 'SMS: gracias por su visita', fn: () => void avisar('sms_manual', { id: c.id, tipo: 'completada' }) },
              ])}>Avisar</Boton>
            )}
          </div>
          <p className={DET.paciente}>
            {c.cedula_pasaporte && <span><Icono n="id-card" /> {c.cedula_pasaporte}</span>}
            {d?.cita.edad != null && <span><Icono n="cake" /> {d.cita.edad} años</span>}
            {d?.cita.sexo && <span>{d.cita.sexo === 'F' ? 'Femenino' : d.cita.sexo === 'M' ? 'Masculino' : d.cita.sexo}</span>}
            {d?.cita.nacionalidad && <span><Icono n="flag" /> {d.cita.nacionalidad}</span>}
          </p>
          {c.paciente_id
            ? op.perm.pacientes && <Link className="inline-flex items-center gap-1 text-xs font-extrabold text-primary no-underline hover:underline" to={`/pacientes/${c.paciente_id}`}><Icono n="user-round" /> Ficha del paciente{d?.cita.paciente_codigo ? ` · ${d.cita.paciente_codigo}` : ''}</Link>
            : <NotaCampo><Icono n="user-x" /> Sin ficha de paciente vinculada.</NotaCampo>}
        </section>
        <Clinico x={d?.extras} />
        {(c.notas || c.mensaje_contacto) && <section className={DET.seccion}><h5><Icono n="sticky-note" /> Notas</h5>{c.notas && <p className="m-0 whitespace-pre-wrap wrap-anywhere">{c.notas}</p>}{c.mensaje_contacto && <p className="m-0 whitespace-pre-wrap wrap-anywhere text-muted-foreground">{c.mensaje_contacto}</p>}</section>}
        {c.imagen_receta && <section className={DET.seccion}><h5><Icono n="image" /> Receta adjunta</h5><a href={urlArchivo(c.imagen_receta) ?? '#'} target="_blank" rel="noopener"><img className={DET.imagen} src={urlArchivo(c.imagen_receta) ?? ''} alt="Receta adjunta" /></a></section>}
        {!!d?.historial.length && (
          <section className={DET.seccion}><h5><Icono n="history" /> Historial</h5>
            <ul className={DET.historial}>{d.historial.map((h, i) => <li key={i}><b>{frase(h.accion, h.estado_nuevo)}</b><small>{fechaHora(h.fecha)}{h.usuario ? ` · ${h.usuario}` : ''}</small></li>)}</ul>
          </section>
        )}
        {!!d?.logs.length && (
          <section className={DET.seccion}><h5><Icono n="send" /> Notificaciones</h5>
            <ul className={DET.historial}>{d.logs.map((l, i) => <li key={i} className={l.estado === 'fallido' ? DET.fallo : undefined} title={l.error ?? undefined}><b>{l.tipo.replace(/_/g, ' ')}</b> · {l.canal}{l.estado === 'fallido' ? ' · no llegó' : ''}<small>{fechaHora(l.fecha_envio)}</small></li>)}</ul>
          </section>
        )}
        <NotaCampo>Registrada {c.fecha_registro ? fechaHora(c.fecha_registro) : '—'}{c.ultimo_recordatorio ? ` · último recordatorio ${hace(c.ultimo_recordatorio)}` : ''}</NotaCampo>
      </div>
    </Panel>
  );
}

/** Acciones del cobro: cobrar (si tiene costo y no está cobrada) o recibo, corregir (administradores) y anular. */
function Cobro({ c, op, accion }: { c: CitaAgenda; op: OpcionesAgenda; accion: (c: CitaAgenda, a: AccionCita) => void }) {
  if (c.pagado) return (
    <div className={DET.cobro}>
      <Boton variante="ghost" tamano="sm" icono="printer" onClick={() => accion(c, 'recibo')}>Recibo</Boton>
      {(op.perm.anularCobro || (op.perm.corregirCobro && !!c.metodo_pago_id)) && <Boton variante="ghost" tamano="sm" icono="chevron-down" onClick={(e) => abrirMenu(e.currentTarget, [
        op.perm.corregirCobro && !!c.metodo_pago_id && { ico: 'pencil', txt: 'Corregir método, cuenta o fecha', fn: () => accion(c, 'corregir_cobro') },
        op.perm.anularCobro && { ico: 'undo-2', txt: 'Anular el cobro', fn: () => accion(c, 'anular_cobro'), danger: true },
      ])}>Cobro</Boton>}
    </div>
  );
  if (!(Number(c.costo_final) > 0) || ['cancelada', 'no_show'].includes(c.estado)) return null;
  return <div className={DET.cobro}><Boton variante="soft" tamano="sm" icono="banknote" onClick={() => accion(c, 'cobrar')}>Cobrar {dinero(c.costo_final)}</Boton></div>;
}
