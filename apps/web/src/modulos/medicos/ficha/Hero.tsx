import { Link } from 'react-router-dom';
import type { Medico, OpcionesMedicos } from '@ecovita/shared';
import { Boton, BotonEnlace, BotonIcono, Cifras, Icono, Tarjeta, abrirMenu, nf, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { alternar, papelera } from '../acciones';
import { descargarFichaMedico, verFichaMedico } from './imprimirFicha';
import { enCrm } from '../api';
import { Avatar } from '../piezas';

/** Cabecera de la ficha / Mi consultorio: foto, especialidad, licencias, estado, contacto, usuario y números. */
export function Hero({ m, op, editar, cambio, salir }: { m: Medico; op: OpcionesMedicos; editar: () => void; cambio: () => void; salir: () => void }) {
  const s = m.stats;
  const pend = s.evaluacionesPend + s.notasPend;
  const mas = (btn: HTMLElement) => abrirMenu(btn, [
    { txt: 'Ficha en PDF (ver e imprimir)', ico: 'file-text', fn: () => void verFichaMedico(m.id).catch((e: Error) => toast('error', e.message)) },
    { txt: 'Descargar ficha PDF', ico: 'download', fn: () => void descargarFichaMedico(m.id).catch((e: Error) => toast('error', e.message)) },
    op.perm.agenda && { txt: 'Abrir la agenda', ico: 'calendar-days', href: enCrm.agenda() },
    op.perm.hc && { txt: 'Historias clínicas', ico: 'folder-heart', href: enCrm.misHistorias() },
    op.perm.admin && !!m.usuarioId && { txt: 'Ver su usuario', ico: 'user-round', href: `/perfil/${m.usuarioId}` },
    op.perm.editarRol && '-',
    op.perm.editarRol && { txt: m.activo ? 'Desactivar' : 'Activar', ico: m.activo ? 'circle-off' : 'circle-check', fn: () => void alternar(m, cambio) },
    op.perm.eliminar && { txt: 'Mover a la papelera', ico: 'trash-2', danger: true, fn: () => void papelera(m, salir) },
  ]);
  const dato = 'inline-flex items-center gap-1 text-sm text-muted-foreground no-underline hover:text-foreground focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-ring';
  return (
    <>
      <nav className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground" aria-label="Ruta">
        {op.perm.todos && <><Link className="inline-flex items-center gap-1 font-semibold text-foreground no-underline hover:underline" to="/medicos?vista=directorio"><Icono n="arrow-left" /> Directorio</Link><span aria-hidden="true">/</span></>}
        <span>{m.esMio ? 'Mi consultorio' : m.nombreCompleto}</span>
        {m.esMio && <Insignia tono="info" icono="badge-check">Vinculado a tu usuario</Insignia>}
      </nav>
      <Tarjeta clase="gap-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4 max-sm:items-start">
            <Avatar foto={m.foto} nombre={m.nombreCompleto} sexo={m.sexo} tam="lg" />
            <div className="flex min-w-0 flex-col gap-2">
              <span className="text-xs font-semibold text-muted-foreground">{[m.especialidad, m.subespecialidad].filter(Boolean).join(' · ') || 'Médico'}</span>
              <h1 className="m-0 text-2xl leading-tight font-semibold break-words sm:text-3xl">{m.nombreCompleto}</h1>
              <div className="flex flex-wrap gap-2">
                {m.exequatur && <Insignia icono="award">Exequátur {m.exequatur}</Insignia>}
                {m.cmd && <Insignia icono="badge">CMD {m.cmd}</Insignia>}
                {m.consultorio && <Insignia icono="door-open">{m.consultorio}</Insignia>}
                <Insignia tono={m.activo ? 'ok' : 'neutro'} icono={m.activo ? 'circle-check' : 'circle-off'}>{m.activo ? 'Activo' : m.esMio ? 'Falta que lo activen' : 'Inactivo'}</Insignia>
                <Insignia tono={m.firma ? 'ok' : 'aviso'} icono="signature">{m.firma ? 'Firma' : 'Sin firma'}</Insignia>
                <Insignia tono={m.sello ? 'ok' : 'aviso'} icono="stamp">{m.sello ? 'Sello' : 'Sin sello'}</Insignia>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {m.telefono && <a className={dato} href={`tel:${m.telefono}`}><Icono n="phone" /> {m.telefono}</a>}
                {m.email && <a className={dato} href={`mailto:${m.email}`}><Icono n="mail" /> {m.email}</a>}
                {m.usuarioId && op.perm.admin ? <Link className={dato} to={`/perfil/${m.usuarioId}`}><Icono n="user-round" /> Usuario: {m.usuario}</Link>
                  : <span className={dato}><Icono n="user-round" /> {m.usuario ? `Usuario: ${m.usuario}` : 'Sin usuario de acceso'}</span>}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {m.esMio && op.perm.hc && <BotonEnlace variante="primary" icono="folder-heart" href={enCrm.misHistorias()}>Mis historias</BotonEnlace>}
            {m.puedeEditar && <Boton icono="pencil" onClick={editar}>Editar perfil</Boton>}
            <BotonIcono icono="ellipsis-vertical" etiqueta="Más opciones" onClick={(e) => mas(e.currentTarget)} />
          </div>
        </div>
        <Cifras etiqueta="Números del médico" cifras={[
          { icono: 'calendar-heart', etiqueta: `citas hoy · ${nf(s.citasPend)} próximas`, valor: nf(s.citasHoy) },
          { icono: 'users-round', etiqueta: `pacientes · ${nf(s.historias)} de cabecera`, valor: nf(s.pacientes) },
          { icono: 'stethoscope', etiqueta: `consultas · ${nf(s.consultas30)} en 30 días`, valor: nf(s.consultas) },
          { icono: 'file-pen-line', etiqueta: s.borradores ? 'borradores por cerrar' : 'borradores · al día', valor: nf(s.borradores), titulo: s.borradores ? 'Consultas sin cerrar' : undefined },
          { icono: 'signature', etiqueta: 'por firmar (evaluaciones y notas)', valor: nf(pend) },
        ]} />
      </Tarjeta>
    </>
  );
}
