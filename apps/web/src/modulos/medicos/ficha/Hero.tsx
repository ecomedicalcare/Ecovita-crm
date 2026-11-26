import { Link } from 'react-router-dom';
import type { Medico, OpcionesMedicos } from '@ecovita/shared';
import { Boton, BotonEnlace, BotonIcono, Icono, abrirMenu, nf, toast } from '@/kit';
import { alternar, papelera } from '../acciones';
import { descargarFichaMedico, verFichaMedico } from './pdf';
import { enCrm } from '../api';
import { Avatar } from '../piezas';
import '@/kit/estilos/modulos/medicos.css';

/** Cabecera de la ficha / Mi consultorio (md-hero): foto, especialidad, licencias, estado, contacto, usuario y números. */
export function Hero({ m, op, editar, cambio, salir }: { m: Medico; op: OpcionesMedicos; editar: () => void; cambio: () => void; salir: () => void }) {
  const s = m.stats;
  const pend = s.evaluacionesPend + s.notasPend;
  const mas = (btn: HTMLElement) => abrirMenu(btn, [
    { txt: 'Ficha en PDF (ver e imprimir)', ico: 'file-text', fn: () => void verFichaMedico(m.id).catch((e: Error) => toast('error', e.message)) },
    { txt: 'Descargar ficha PDF', ico: 'download', fn: () => void descargarFichaMedico(m.id).catch((e: Error) => toast('error', e.message)) },
    op.perm.agenda && { txt: 'Abrir la agenda', ico: 'calendar-days', href: enCrm.agenda(), target: '_blank' },
    op.perm.hc && { txt: 'Historias clínicas', ico: 'folder-heart', href: enCrm.misHistorias() },
    op.perm.admin && !!m.usuarioId && { txt: 'Ver su usuario', ico: 'user-round', href: `/perfil/${m.usuarioId}` },
    op.perm.editarRol && '-',
    op.perm.editarRol && { txt: m.activo ? 'Desactivar' : 'Activar', ico: m.activo ? 'circle-off' : 'circle-check', fn: () => void alternar(m, cambio) },
    op.perm.eliminar && { txt: 'Mover a la papelera', ico: 'trash-2', danger: true, fn: () => void papelera(m, salir) },
  ]);
  return (
    <>
      <nav className="md-crumb" aria-label="Ruta">
        {op.perm.todos && <><Link className="md-crumb__back" to="/medicos?vista=directorio"><Icono n="arrow-left" /> Directorio</Link><span className="md-crumb__sep">/</span></>}
        <span>{m.esMio ? 'Mi consultorio' : m.nombreCompleto}</span>
        {m.esMio && <span className="md-mio-chip"><Icono n="badge-check" /> Vinculado a tu usuario</span>}
      </nav>
      <section className="md-hero ck-card">
        <span className="md-hero__blob" aria-hidden="true" />
        <div className="md-hero__main">
          <Avatar foto={m.foto} nombre={m.nombreCompleto} sexo={m.sexo} tam="lg" />
          <div className="md-hero__id">
            <div className="md-hero__kicker">{m.especialidad ?? 'Médico'}{m.subespecialidad ? ` · ${m.subespecialidad}` : ''}</div>
            <h1 className="md-hero__name">{m.nombreCompleto}</h1>
            <div className="md-hero__chips">
              {m.exequatur && <span><Icono n="award" /> Exequátur {m.exequatur}</span>}
              {m.cmd && <span><Icono n="badge" /> CMD {m.cmd}</span>}
              {m.consultorio && <span><Icono n="door-open" /> {m.consultorio}</span>}
              <span className={m.activo ? 'is-ok' : 'is-off'}><Icono n={m.activo ? 'circle-check' : 'circle-off'} /> {m.activo ? 'Activo' : 'Inactivo'}</span>
              <span className={m.firma ? 'is-ok' : 'is-warn'}><Icono n="signature" /> {m.firma ? 'Firma' : 'Sin firma'}</span>
              <span className={m.sello ? 'is-ok' : 'is-warn'}><Icono n="stamp" /> {m.sello ? 'Sello' : 'Sin sello'}</span>
            </div>
            <div className="md-hero__contact">
              {m.telefono && <a href={`tel:${m.telefono}`}><Icono n="phone" /> {m.telefono}</a>}
              {m.email && <a href={`mailto:${m.email}`}><Icono n="mail" /> {m.email}</a>}
              {m.usuarioId && op.perm.admin ? <Link to={`/perfil/${m.usuarioId}`}><Icono n="user-round" /> Usuario: {m.usuario}</Link>
                : <span><Icono n="user-round" /> {m.usuario ? `Usuario: ${m.usuario}` : 'Sin usuario del CRM'}</span>}
            </div>
          </div>
        </div>
        <div className="md-hero__acts">
          {m.esMio && op.perm.hc && <BotonEnlace variante="primary" icono="folder-heart" href={enCrm.misHistorias()}>Mis historias</BotonEnlace>}
          {m.puedeEditar && <Boton icono="pencil" onClick={editar}>Editar perfil</Boton>}
          <BotonIcono icono="ellipsis-vertical" etiqueta="Más opciones" onClick={(e) => mas(e.currentTarget)} />
        </div>
        <div className="md-hero__stats">
          <div><small>Citas hoy</small><b>{nf(s.citasHoy)}</b><em>{nf(s.citasPend)} próximas</em></div>
          <div><small>Pacientes atendidos</small><b>{nf(s.pacientes)}</b><em>{nf(s.historias)} de cabecera</em></div>
          <div><small>Consultas</small><b>{nf(s.consultas)}</b><em>{nf(s.consultas30)} en 30 días</em></div>
          <div className={s.borradores ? 'is-warn' : ''}><small>Borradores</small><b>{nf(s.borradores)}</b><em>{s.borradores ? 'por cerrar' : 'Al día'}</em></div>
          <div className={pend ? 'is-warn' : ''}><small>Por firmar</small><b>{nf(pend)}</b><em>Evaluaciones y notas</em></div>
        </div>
      </section>
    </>
  );
}
