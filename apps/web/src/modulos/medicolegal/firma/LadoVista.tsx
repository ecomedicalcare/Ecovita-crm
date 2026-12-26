import { Link } from 'react-router-dom';
import type { PrepFirmaDl } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import { Boton, Icono, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { CODIGO } from '../clases';
import { verPdf } from '../pdf/archivo';
import { TARJETA } from './clases';
import { EST_LBL } from './Papel';

/** Panel lateral de un documento ya firmado, revocado o anulado. Parte B (26-dic-2026): Tailwind y kit (antes .dlf-estado). */
const dmy = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;
const h12 = (f: string) => { const x = Number(f.slice(11, 13)); return `${String(x % 12 || 12).padStart(2, '0')}:${f.slice(14, 16)} ${x < 12 ? 'am' : 'pm'}`; };
/** Franja de arriba y sello del estado (semánticos; revocado es su violeta). */
const COLOR = {
  ok: ['bg-ok', 'bg-ok/10 text-ok-texto ring-ok/10'],
  rev: ['bg-revocado', 'bg-revocado/10 text-revocado ring-revocado/10 dark:text-revocado-oscuro'],
  anu: ['bg-destructive', 'bg-destructive/10 text-destructive-texto ring-destructive/10'],
} as const;
const CHIP = 'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold [&>svg]:size-3.5';

export function LadoVista({ d }: { d: PrepFirmaDl }) {
  const doc = d.doc!, est = doc.estado_ef as 'firmado' | 'revocado' | 'anulado', L = EST_LBL[est], rep = doc.firmante_tipo === 'representante', f = d.ahora;
  const c = COLOR[L[2] as keyof typeof COLOR];
  return (
    <section className={cn(TARJETA, 'relative overflow-hidden text-center max-xl:-order-1')}>
      <span aria-hidden="true" className={cn('absolute inset-x-0 top-0 h-1', c[0])} />
      <div className={cn('mx-auto mt-2 grid size-16 place-items-center rounded-full ring-6 [&>svg]:size-7', c[1])}><Icono n={L[1]} /></div>
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-extrabold">{est === 'firmado' ? 'Documento firmado' : est === 'revocado' ? 'Consentimiento revocado' : 'Documento anulado'}</h2>
        <p className="text-sm leading-normal text-muted-foreground [&>b]:text-foreground">Firmó <b>{rep ? `${doc.firmante_nombre} (${doc.firmante_parentesco})` : doc.firmado_como || d.paciente.nombre}</b><br />el {dmy(f)} a las {h12(f)}{doc.modo_firma === 'paciente' ? ' · en modo paciente' : ''}</p>
      </div>
      {est === 'revocado' && <Aviso tono="aviso" icono="undo-2" className="text-left">{dmy(doc.revocado_at ?? '')}: {doc.revocado_motivo}</Aviso>}
      {est === 'anulado' && doc.anulado_motivo && <Aviso tono="peligro" icono="ban" className="text-left">{doc.anulado_motivo}</Aviso>}
      <div className="flex flex-wrap items-center justify-center gap-2 rounded-lg border border-border bg-muted p-2">
        <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">Huella</span><b className={cn(CODIGO, 'text-base tracking-widest')}>{doc.huella}</b>
        {doc.integro === true ? <Insignia tono="ok" icono="shield-check">Íntegro</Insignia> : doc.integro === false ? <Insignia tono="peligro" icono="shield-alert">NO coincide</Insignia> : null}</div>
      <ol className="flex list-none flex-wrap justify-center gap-1 p-0" aria-label="Quién firmó">
        <li className={cn(CHIP, 'bg-ok/10 text-ok-texto')}><Icono n={rep ? 'users' : 'user-round'} /><span>{rep ? 'Representante legal' : 'Paciente'}</span></li>
        {doc.testigo_nombre && <li className={cn(CHIP, 'bg-ok/10 text-ok-texto')}><Icono n="eye" /><span>Testigo</span></li>}
        <li className={cn(CHIP, d.medico ? 'bg-ok/10 text-ok-texto' : 'bg-muted text-muted-foreground line-through')}><Icono n="stethoscope" /><span>Médico</span></li>
        <li className={cn(CHIP, 'bg-ok/10 text-ok-texto')}><Icono n="landmark" /><span>Institución</span></li></ol>
      <div className="flex flex-col gap-2 [&>*]:justify-center">
        <Boton variante="primary" icono="file-down" onClick={() => void verPdf(doc.id).catch((x: Error) => toast('error', x.message))}>PDF firmado</Boton>
        <Boton variante="ghost" icono="printer" onClick={() => window.print()}>Imprimir esta vista</Boton>
        <Link to={`/medico-legales?doc=${doc.id}`} className="ck-btn ck-btn--ghost"><Icono n="history" /> Historia y acciones</Link>
      </div>
    </section>
  );
}
