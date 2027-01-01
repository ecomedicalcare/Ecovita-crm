import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HojaMini } from './HojaMini';
import type { DetalleDl } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Panel, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveDetalle, detalle, pdfDatos } from './api';
import { anular, copiar, menuDoc, regenerar, type PermDl } from './acciones';
import { emitir, urlDoc } from './eventos';
import { VistaPreviaHtml } from '@/kit/documento/VistaPreviaHtml';
import { paginar } from '../evaluaciones/pdf/paginar';
import { documentoDl } from './pdf/hoja';
import { documentoDlDz } from './pdf/diseno';
import { verPdf } from './pdf/archivo';
import { ACCION, AVISO, CODIGO, KV, ROTULO } from './clases';
import { PildoraDl } from './Estado';
import { EST, EVT, dmy, fDur, hora, tit } from './util';
import { cn } from '@/lib/utils';
import { Cargando } from '@/kit';
import { Vacio } from '@/components/ecognia/Vacio';

/** Panel del documento: hoja en miniatura, ficha, avisos, puntos, huella, línea de tiempo, vista previa y acciones. */
/** Color del punto de la línea de tiempo según el evento. */
const PUNTO: Record<string, string> = { firmado: 'border-ok/45 text-ok-texto', pdf: 'border-ok/45 text-ok-texto', revocado: 'border-revocado/45 text-revocado dark:text-revocado-oscuro',
  anulado: 'border-destructive/45 text-destructive-texto', papelera: 'border-destructive/45 text-destructive-texto' };

export function Detalle({ id, cerrar, p }: { id: number; cerrar: () => void; p: PermDl }) {
  const { datos: d, error } = useConsulta(claveDetalle(id), () => detalle(id), { activa: id > 0 });
  const nav = useNavigate(), e = d ? EST[d.estado_ef] ?? EST.firmado : null;
  const integ = !d || d.estado === 'pendiente' ? null : d.integro === true ? <PildoraDl c="ok" ico="shield-check" t="Íntegro" />
    : d.integro === false ? <PildoraDl c="anu" ico="shield-alert" t="Huella NO coincide" />
    : <span title="Firmado antes de la huella completa: se verifica con la huella corta del QR"><PildoraDl c="neu" ico="fingerprint" t="Huella corta" /></span>;
  const pie = d && (d.estado === 'pendiente'
    ? <>{p.crear && <><Boton variante="primary" tamano="sm" icono="tablet" onClick={() => nav(urlDoc(d.id, true))}>Entregar al paciente</Boton>
        <Boton variante="soft" tamano="sm" icono="signature" onClick={() => nav(urlDoc(d.id))}>Firmar con el pad</Boton></>}
      <BotonIcono icono="ellipsis" etiqueta="Más acciones" onClick={(ev) => menuDoc(ev.currentTarget, d, p, nav, true)} /></>
    : <><div className="grid min-w-0 flex-1 auto-cols-fr grid-flow-col gap-2">
        <button type="button" className={cn(ACCION, 'border-transparent bg-primary text-primary-foreground hover:text-primary-foreground')} onClick={() => void verPdf(d.id).catch((x: Error) => toast('error', x.message))}><Icono n="file-down" /><span>PDF</span></button>
        <button type="button" className={ACCION} onClick={() => emitir('correo', { id: d.id, email: d.pac_email })}><Icono n="mail" /><span>Correo</span></button>
        <a className={ACCION} href={d.verificar_url} target="_blank" rel="noopener"><Icono n="shield-check" /><span>Verificar</span></a>
        {p.crear && <button type="button" className={ACCION} onClick={() => void regenerar(d.id)}><Icono n="refresh-cw" /><span>Regenerar</span></button>}
        {p.crear && d.estado !== 'anulado' && <button type="button" className={cn(ACCION, 'hover:border-destructive/45 hover:bg-destructive/8 hover:text-destructive-texto')} onClick={() => void anular(d)}><Icono n="ban" /><span>Anular</span></button>}
      </div><BotonIcono icono="ellipsis" etiqueta="Más acciones" onClick={(ev) => menuDoc(ev.currentTarget, d, p, nav, true)} /></>);
  return (
    <Panel abierto onCerrar={cerrar} ancho iconoAntetitulo="file-signature"
      antetitulo={d ? <span className={CODIGO}>{d.codigo}</span> : 'Documento'} nombre={d ? d.tipo_doc : error ? 'No se pudo abrir' : 'Cargando…'}
      meta={d && e ? <span className="flex flex-wrap gap-2"><PildoraDl c={e.c} ico={e.ico} t={e.t} /> {integ}</span> : undefined}
      pie={pie ? <div className="flex w-full flex-wrap items-center gap-2 [&>button:last-child]:ml-auto">{pie}</div> : undefined}>
      {error && !d ? <Vacio caso="error" titulo="No se pudo abrir el documento" detalle={String(error)} />
        : !d ? <Cargando n={3} /> : <Cuerpo d={d} />}
    </Panel>
  );
}

function Cuerpo({ d }: { d: DetalleDl }) {
  const [prev, setPrev] = useState<string | null>(null), [dz, setDz] = useState(false);
  const kv = (k: string, v: React.ReactNode) => <div className="flex min-w-0 flex-col gap-1"><span className={ROTULO}>{k}</span><b className="text-sm font-semibold [&>small]:block [&>small]:text-xs [&>small]:font-medium [&>small]:text-muted-foreground">{v}</b></div>;
  const muted = (t: string) => <span className="font-medium text-muted-foreground">{t}</span>;
  const firmo = d.estado === 'pendiente' ? muted('Aún no firma') : d.firmante_tipo === 'representante'
    ? <>{d.firmante_nombre} <small>({d.firmante_parentesco}{d.firmante_cedula ? ` · Céd. ${d.firmante_cedula}` : ''})</small></> : d.firmado_como || d.pac_completo;
  const evs = d.eventos.length ? d.eventos : [{ tipo: 'creado', detalle: '', fecha: d.fecha_firma, usuario: '' }];
  const verPrevia = (ev: React.SyntheticEvent<HTMLDetailsElement>) => {
    if (!(ev.currentTarget as HTMLDetailsElement).open || prev !== null) return;
    setPrev(''); void pdfDatos(d.id).then((x) => { setDz(!!x.diseno); setPrev(x.diseno ? documentoDlDz(x, x.diseno, true) : documentoDl(x, true)); }).catch(() => setPrev('<p style="font:14px system-ui;padding:1rem">No se pudo preparar la vista previa.</p>'));
  };
  return <div className="flex flex-col gap-4">
    <HojaMini d={d} />
    <div className={KV}>
      {kv('Paciente', <>{d.pac_completo}<small>{d.pac_edad != null ? `${d.pac_edad} años` : ''}{d.pac_sexo ? ` · ${d.pac_sexo === 'F' ? 'Femenino' : 'Masculino'}` : ''}</small></>)}
      {kv('Procedimiento', d.procedimiento || muted('No aplica'))}
      {kv('Médico que realiza', d.medico_nombre ? <>{`${tit(d.medico_sexo)} ${d.medico_nombre}`}{d.medico_cmd && <small>CMD {d.medico_cmd}</small>}</> : muted('—'))}
      {kv(d.firmante_tipo === 'representante' ? 'Firmó (representante)' : 'Firmó', firmo)}
      {d.testigo_nombre && kv('Testigo', <>{d.testigo_nombre}{d.testigo_cedula && <small>Céd. {d.testigo_cedula}</small>}</>)}
      {d.estado !== 'pendiente' && kv('Fecha de firma', <>{dmy(d.fecha_firma)} <small>{hora(d.fecha_firma)}</small></>)}
      {d.modo_firma === 'paciente' && kv('Lectura', <>{fDur(d.lectura_seg)} <small>modo paciente</small></>)}
      {d.puntos_total > 0 && kv('Puntos confirmados', `${d.puntos_ok.length} de ${d.puntos_total}`)}
    </div>
    {d.estado_ef === 'revocado' && d.revocado_motivo && <div className={cn(AVISO, 'bg-revocado/10 text-revocado dark:text-revocado-oscuro')}><Icono n="undo-2" /><div><b>Revocado el {dmy(d.revocado_at)}</b><span>{d.revocado_motivo}</span></div></div>}
    {d.estado === 'anulado' && d.anulado_motivo && <div className={cn(AVISO, 'bg-destructive/8 text-destructive-texto')}><Icono n="ban" /><div><b>Anulado{d.anulado_at ? ` el ${dmy(d.anulado_at)}` : ''}</b><span>{d.anulado_motivo}</span></div></div>}
    {d.puntos_ok.length > 0 && <div className="flex flex-col gap-2"><p className={cn(ROTULO, 'm-0')}>{d.firmante_tipo === 'representante' ? 'El representante' : 'El paciente'} confirmó</p>
      <ul className="m-0 grid list-none gap-1 p-0">{d.puntos_ok.map((x, i) => <li key={i} className="flex gap-2 text-sm [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:flex-none [&>svg]:text-ok-texto"><Icono n="check" /> {x}</li>)}</ul></div>}
    {d.huella && <div className="flex items-center gap-4 rounded-lg border border-primary/18 bg-primary/6 p-4"><span className="grid size-10 flex-none place-items-center rounded-md bg-primary text-primary-foreground [&>svg]:size-5"><Icono n="fingerprint" /></span>
      <div className="flex min-w-0 flex-1 flex-col gap-1"><span className={ROTULO}>Huella de verificación</span><b className={cn(CODIGO, 'text-base tracking-widest')}>{d.huella}</b>{d.hash && <code className="font-mono text-xs break-all text-muted-foreground" title="SHA-256 completo">{d.hash}</code>}</div>
      {d.verificar_url && <BotonIcono icono="link" etiqueta="Copiar enlace de verificación" onClick={() => void copiar(d.verificar_url)} />}</div>}
    <p className={cn(ROTULO, 'm-0')}>Línea de tiempo</p>
    <ol className="relative m-0 list-none p-0 before:absolute before:inset-y-3 before:left-4 before:w-0.5 before:rounded-full before:bg-border">{evs.map((ev, i) => { const m = EVT[ev.tipo] ?? ['circle-dot', ev.tipo]; return (
      <li key={i} className="relative grid grid-cols-linea-dl items-start gap-2 py-2"><span className={cn('relative z-1 grid size-8 place-items-center rounded-full border-2 bg-card [&>svg]:size-4', PUNTO[ev.tipo] ?? 'border-primary/35 text-primary')}><Icono n={m[0]} /></span>
        <div className="flex min-w-0 flex-col gap-0.5 pt-1"><b className="text-sm">{m[1]}</b>{ev.detalle && <span className="text-sm text-muted-foreground">{ev.detalle}</span>}{ev.usuario && <small className="text-xs text-muted-foreground">{ev.usuario}</small>}</div>
        <time className="pt-1 text-xs whitespace-nowrap text-muted-foreground tabular-nums">{ev.fecha ? `${dmy(ev.fecha)} ${hora(ev.fecha)}` : ''}</time></li>); })}</ol>
    {d.estado !== 'pendiente' && <details className="overflow-hidden rounded-lg border border-border" onToggle={verPrevia}><summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 text-sm font-semibold text-muted-foreground [&::-webkit-details-marker]:hidden [&>svg]:size-4"><Icono n="eye" /> Vista previa del PDF</summary>
      {prev && dz ? <div className="p-2"><VistaPreviaHtml html={prev} repartir={paginar} titulo="Vista previa del PDF" /></div> : prev ? <iframe className="block h-previa-dl w-full border-0 border-t border-border bg-hoja-dl" title="Vista previa del PDF" sandbox="" srcDoc={prev} /> : <Cargando clase="p-4" />}</details>}
  </div>;
}
