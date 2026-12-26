import { Link } from 'react-router-dom';
import type { FormEval } from '@ecovita/shared';
import { Codigo, Icono, Tarjeta, abrirMenu, Boton, BotonEnlace, fecha, fechaHora, iniciales, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';
import { cn } from '@/lib/utils';
import { crm } from '../api';
import { cedula, seEdita } from '../util';
import { docPantalla, verPdf } from '../pdf/archivo';
import { menuPdf } from '../pdf/acciones';
import { pedirEnvio } from '../envios/estado';
import type { Fe } from './useFormEval';

/** Cabecera del formulario: dónde estoy, de quién es la evaluación (siempre a la vista), su estado y sus acciones. */
const ESTADOS: Record<string, [Tono, string, string]> = {
  finalizado: ['ok', 'circle-check', 'Finalizada'], borrador: ['aviso', 'hourglass', 'Borrador'], anulado: ['peligro', 'ban', 'Anulada'], solicitada: ['info', 'calendar-plus', 'Solicitada'],
};
const DATO = 'inline-flex min-w-0 items-center gap-2 [&>svg]:size-4 [&>svg]:flex-none';
const MIGA = 'inline-flex min-w-0 items-center gap-2 rounded-sm font-medium text-muted-foreground no-underline outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:min-h-12 [&>svg]:size-4 [&>svg]:flex-none';

export function Migas({ d, nombre }: { d: FormEval; nombre: string }) {
  return (
    <nav className="flex min-w-0 flex-wrap items-center gap-x-2 text-sm text-muted-foreground" aria-label="Ubicación">
      <Link className={MIGA} to="/evaluacion_medica"><Icono n="arrow-left" /> Evaluaciones</Link><span aria-hidden="true">/</span>
      <Link className={MIGA} to={`/pacientes/${d.paciente.id}`}><span className="break-words">{nombre}</span></Link><span aria-hidden="true">/</span>
      <span className="font-medium text-foreground" aria-current="page">{d.codigo || 'Nueva evaluación'}</span>
    </nav>
  );
}

export function Cabecera({ d, f, nombre, recien, reabrir, eliminar }: { d: FormEval; f: Fe; nombre: string; recien: boolean; reabrir: () => void; eliminar: () => void }) {
  const p = d.paciente, id = d.id, fin = d.estado === 'finalizado', dias = d.dias_restantes ?? 0;
  const est = ESTADOS[d.estado] ?? ['info', 'file-plus-2', 'Nueva'];
  const sexo = p.sexo === 'F' ? 'Femenino' : p.sexo === 'M' ? 'Masculino' : '';
  /** Vista previa: lo que hay en pantalla, sin guardar, con la marca «VISTA PREVIA». */
  const previa = (tipo: 'expediente' | 'aptitud') => verPdf(() => docPantalla(d, f), tipo).catch((e: Error) => toast('error', e.message));
  const menuPrevia = (b: HTMLElement) => abrirMenu(b, [{ ico: 'file-text', txt: 'Expediente completo', fn: () => void previa('expediente') },
    { ico: 'badge-check', txt: 'Certificado de aptitud', fn: () => void previa('aptitud') }]);
  return (
    <Tarjeta aria-label="Paciente y estado de la evaluación" clase={cn(recien && 'animate-sube border-primary')}>
      <div className="flex min-w-0 flex-wrap items-start gap-4">
        <span className="grid size-12 flex-none place-items-center rounded-full bg-muted text-base font-semibold text-foreground" aria-hidden="true">{iniciales(nombre)}</span>
        <div className="grid min-w-0 flex-1 basis-56 gap-2">
          <h1 className="m-0 text-pagina font-semibold break-words text-foreground">{nombre}</h1>
          <p className="m-0 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className={DATO}><Icono n="cake" /> {[p.fecha_nacimiento && fecha(p.fecha_nacimiento), p.edad != null ? `${p.edad} años` : 'Edad sin registrar', sexo].filter(Boolean).join(' · ')}</span>
            {(p.cedula || p.pasaporte) && <span className={DATO}><Icono n="id-card" /> {cedula(p.cedula) || p.pasaporte}</span>}
            {p.telefono && <span className={DATO}><Icono n="phone" /> {p.telefono}</span>}
          </p>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {d.codigo && <Codigo>{d.codigo}</Codigo>}
          <Insignia tono={est[0]} icono={est[1]}>{est[2]}</Insignia>
          {fin && d.fecha_vencimiento && <Insignia tono={dias < 0 ? 'peligro' : dias <= 15 ? 'aviso' : 'neutro'} icono="timer">{dias < 0 ? 'Venció' : 'Vence'} el {fecha(d.fecha_vencimiento)}</Insignia>}
          {recien && <Insignia tono="ok" icono="user-check">Recién registrado</Insignia>}
        </div>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {id > 0 && f.ro && d.perm.crear && seEdita(d.estado) && <BotonEnlace variante="primary" icono="pencil" href={crm.editar(id)}>Editar evaluación</BotonEnlace>}
        {fin && d.perm.entregar && <Boton variante="primary" icono="send" onClick={() => pedirEnvio({ tipo: 'paciente', id })}>Enviar</Boton>}
        {id > 0 && f.ro && <Boton variante="soft" icono="file-text" onClick={(ev) => menuPdf(ev.currentTarget, id)}>PDF</Boton>}
        {!f.ro && <Boton variante="ghost" icono="eye" title="El PDF con lo que hay en pantalla, sin guardar" onClick={(ev) => menuPrevia(ev.currentTarget)}>Vista previa PDF</Boton>}
        {fin && <BotonEnlace variante="ghost" icono="notebook-pen" href={crm.notas(id)}>Nota de evolución</BotonEnlace>}
        {id > 0 && fin && d.perm.crear && <Boton variante="ghost" icono="lock-open" onClick={reabrir}>Reabrir para corregir</Boton>}
        {id > 0 && d.perm.eliminar && <Boton variante="danger-ghost" icono="trash-2" onClick={eliminar}>Eliminar</Boton>}
      </div>
    </Tarjeta>
  );
}

/** Por qué no se puede editar, o de qué cita viene. */
export function AvisosEstado({ d, ro }: { d: FormEval; ro: boolean }) {
  return <>
    {ro && d.id > 0 && <Aviso tono="aviso" icono="lock">{d.estado === 'anulado' ? 'Evaluación anulada: solo lectura.'
      : d.estado === 'finalizado' ? `Evaluación firmada${d.firmado ? ` el ${fechaHora(d.firmado.en)} por ${d.firmado.por}` : ''}: no se edita. Para corregirla, «Reabrir para corregir» (con su motivo).`
        : d.perm.crear ? 'Solo lectura. Usa «Editar evaluación» para corregirla.' : 'Solo lectura: no tienes permiso para editar evaluaciones.'}</Aviso>}
    {!ro && d.desde_hc && <Aviso tono="info" icono="folder-heart">Llegó con {d.desde_hc.campos} dato{d.desde_hc.campos === 1 ? '' : 's'} de la historia clínica {d.desde_hc.numero} (antecedentes, alergias, medicación y vacunas). Revísalos con el paciente antes de firmar.</Aviso>}
    {d.estado === 'solicitada' && <Aviso tono="info" icono="calendar-plus">Solicitada desde la Agenda{d.cita ? ` (cita #${d.cita.id} del ${d.cita.fecha}${d.cita.estudio ? ` · ${d.cita.estudio}` : ''})` : ''}: llénala y, al terminar, «Completar y firmar».</Aviso>}
  </>;
}
