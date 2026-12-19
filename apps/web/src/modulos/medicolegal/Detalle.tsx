import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
import { EST, EVT, dmy, fDur, hora, tit } from './util';

/** DocDrawer (documentos_legales.js): hoja en miniatura, ficha, avisos, puntos, huella, línea de tiempo, vista previa y acciones. */
export function Detalle({ id, cerrar, p }: { id: number; cerrar: () => void; p: PermDl }) {
  const { datos: d, error } = useConsulta(claveDetalle(id), () => detalle(id), { activa: id > 0 });
  const nav = useNavigate(), e = d ? EST[d.estado_ef] ?? EST.firmado : null;
  const integ = !d || d.estado === 'pendiente' ? null : d.integro === true ? <span className="dlg-pill dlg-pill--ok"><Icono n="shield-check" /> Íntegro</span>
    : d.integro === false ? <span className="dlg-pill dlg-pill--anu"><Icono n="shield-alert" /> Huella NO coincide</span>
    : <span className="dlg-pill dlg-pill--neu" title="Firmado antes de la huella completa: se verifica con la huella corta del QR"><Icono n="fingerprint" /> Huella corta</span>;
  const pie = d && (d.estado === 'pendiente'
    ? <>{p.crear && <><Boton variante="primary" tamano="sm" icono="tablet" onClick={() => nav(urlDoc(d.id, true))}>Entregar al paciente</Boton>
        <Boton variante="soft" tamano="sm" icono="signature" onClick={() => nav(urlDoc(d.id))}>Firmar con el pad</Boton></>}
      <BotonIcono icono="ellipsis" etiqueta="Más acciones" className="dlg-mas" onClick={(ev) => menuDoc(ev.currentTarget, d, p, nav, true)} /></>
    : <><div className="dlg-acts">
        <button type="button" className="dlg-act is-prim" onClick={() => void verPdf(d.id).catch((x: Error) => toast('error', x.message))}><Icono n="file-down" /><span>PDF</span></button>
        <button type="button" className="dlg-act" onClick={() => emitir('correo', { id: d.id, email: d.pac_email })}><Icono n="mail" /><span>Correo</span></button>
        <a className="dlg-act" href={d.verificar_url} target="_blank" rel="noopener"><Icono n="shield-check" /><span>Verificar</span></a>
        {p.crear && <button type="button" className="dlg-act" onClick={() => void regenerar(d.id)}><Icono n="refresh-cw" /><span>Regenerar</span></button>}
        {p.crear && d.estado !== 'anulado' && <button type="button" className="dlg-act is-peligro" onClick={() => void anular(d)}><Icono n="ban" /><span>Anular</span></button>}
      </div><BotonIcono icono="ellipsis" etiqueta="Más acciones" onClick={(ev) => menuDoc(ev.currentTarget, d, p, nav, true)} /></>);
  return (
    <Panel abierto onCerrar={cerrar} ancho className="dlg-drawer" iconoAntetitulo="file-signature"
      antetitulo={d ? <span className="dlg-code">{d.codigo}</span> : 'Documento'} nombre={d ? d.tipo_doc : error ? 'No se pudo abrir' : 'Cargando…'}
      meta={d && e ? <><span className={`dlg-pill dlg-pill--${e.c}`}><Icono n={e.ico} /> {e.t}</span> {integ}</> : undefined}
      pie={pie ? <div className="dlg-drfoot">{pie}</div> : undefined}>
      {error && !d ? <div className="ck-empty ck-empty--err"><div className="ck-empty__ico"><Icono n="circle-x" /></div><div className="ck-empty__t">{String(error)}</div></div>
        : !d ? <div className="dlg-dr-skel"><i /><i /><i /><i /></div> : <Cuerpo d={d} />}
    </Panel>
  );
}

function Hoja({ d }: { d: DetalleDl }) {
  const s = ({ firmado: d.integro === false ? ['NO COINCIDE', 'anu'] : ['VERIFICADO', 'ok'], revocado: ['REVOCADO', 'rev'], anulado: ['ANULADO', 'anu'], pendiente: ['POR FIRMAR', 'pen'] } as const)[d.estado_ef] ?? ['', 'ok'];
  const F = ({ rol, img, nom }: { rol: string; img?: string; nom: string }) => <span className="dlg-hoja__f">{img ? <img src={img} alt="" /> : <i />}<b>{nom || '—'}</b><small>{rol}</small></span>;
  return (
    <Link className={`dlg-hoja dlg-hoja--${s[1]}`} to={urlDoc(d.id)} title="Abrir el documento">
      <span className="dlg-hoja__memb"><b>{d.clinica || 'Documento oficial'}</b><span className="dlg-code">{d.codigo}</span></span>
      <b className="dlg-hoja__t">{d.tipo_doc.toLocaleUpperCase('es')}</b>
      {d.extracto ? <p className="dlg-hoja__x">{d.extracto}</p> : <p className="dlg-hoja__x is-vacio"><i /><i /><i /></p>}
      <span className="dlg-hoja__firmas">
        {d.firmante_tipo === 'representante' ? <F rol="Representante" img={d.firma_pac} nom={d.firmante_nombre} />
          : <F rol="Paciente" img={d.firma_pac} nom={d.estado === 'pendiente' ? d.pac_completo : d.firmado_como || d.pac_completo} />}
        {d.testigo_nombre && <F rol="Testigo" img={d.firma_tes} nom={d.testigo_nombre} />}
        <F rol="Médico" nom={d.medico_nombre ? `${tit(d.medico_sexo)} ${d.medico_nombre}` : ''} />
        <F rol={d.director.cargo || 'Director médico'} nom={d.director.nombre} />
      </span>
      {s[0] && <span className="dlg-hoja__sello">{s[0]}{d.fecha_firma && d.estado !== 'pendiente' && <small>{dmy(d.fecha_firma)}</small>}</span>}
      <span className="dlg-hoja__abrir"><Icono n="maximize" /> Abrir</span>
    </Link>
  );
}

function Cuerpo({ d }: { d: DetalleDl }) {
  const [prev, setPrev] = useState<string | null>(null), [dz, setDz] = useState(false);
  const kv = (k: string, v: React.ReactNode) => <div className="ck-kv"><span>{k}</span><b>{v}</b></div>;
  const muted = (t: string) => <span className="is-muted">{t}</span>;
  const firmo = d.estado === 'pendiente' ? muted('Aún no firma') : d.firmante_tipo === 'representante'
    ? <>{d.firmante_nombre} <small>({d.firmante_parentesco}{d.firmante_cedula ? ` · Céd. ${d.firmante_cedula}` : ''})</small></> : d.firmado_como || d.pac_completo;
  const evs = d.eventos.length ? d.eventos : [{ tipo: 'creado', detalle: '', fecha: d.fecha_firma, usuario: '' }];
  const verPrevia = (ev: React.SyntheticEvent<HTMLDetailsElement>) => {
    if (!(ev.currentTarget as HTMLDetailsElement).open || prev !== null) return;
    setPrev(''); void pdfDatos(d.id).then((x) => { setDz(!!x.diseno); setPrev(x.diseno ? documentoDlDz(x, x.diseno, true) : documentoDl(x, true)); }).catch(() => setPrev('<p style="font:14px system-ui;padding:1rem">No se pudo preparar la vista previa.</p>'));
  };
  return <>
    <Hoja d={d} />
    <div className="ck-kvgrid dlg-kv">
      {kv('Paciente', <>{d.pac_completo}<small>{d.pac_edad != null ? `${d.pac_edad} años` : ''}{d.pac_sexo ? ` · ${d.pac_sexo === 'F' ? 'Femenino' : 'Masculino'}` : ''}</small></>)}
      {kv('Procedimiento', d.procedimiento || muted('No aplica'))}
      {kv('Médico que realiza', d.medico_nombre ? <>{`${tit(d.medico_sexo)} ${d.medico_nombre}`}{d.medico_cmd && <small>CMD {d.medico_cmd}</small>}</> : muted('—'))}
      {kv(d.firmante_tipo === 'representante' ? 'Firmó (representante)' : 'Firmó', firmo)}
      {d.testigo_nombre && kv('Testigo', <>{d.testigo_nombre}{d.testigo_cedula && <small>Céd. {d.testigo_cedula}</small>}</>)}
      {d.estado !== 'pendiente' && kv('Fecha de firma', <>{dmy(d.fecha_firma)} <small>{hora(d.fecha_firma)}</small></>)}
      {d.modo_firma === 'paciente' && kv('Lectura', <>{fDur(d.lectura_seg)} <small>modo paciente</small></>)}
      {d.puntos_total > 0 && kv('Puntos confirmados', `${d.puntos_ok.length} de ${d.puntos_total}`)}
    </div>
    {d.estado_ef === 'revocado' && d.revocado_motivo && <div className="dlg-aviso dlg-aviso--rev"><Icono n="undo-2" /><div><b>Revocado el {dmy(d.revocado_at)}</b><span>{d.revocado_motivo}</span></div></div>}
    {d.estado === 'anulado' && d.anulado_motivo && <div className="dlg-aviso dlg-aviso--anu"><Icono n="ban" /><div><b>Anulado{d.anulado_at ? ` el ${dmy(d.anulado_at)}` : ''}</b><span>{d.anulado_motivo}</span></div></div>}
    {d.puntos_ok.length > 0 && <div className="dlg-puntos"><p className="ck-label">{d.firmante_tipo === 'representante' ? 'El representante' : 'El paciente'} confirmó</p>
      <ul>{d.puntos_ok.map((x, i) => <li key={i}><Icono n="check" /> {x}</li>)}</ul></div>}
    {d.huella && <div className="dlg-huella"><span className="dlg-huella__ico"><Icono n="fingerprint" /></span>
      <div><span className="ck-label">Huella de verificación</span><b className="dlg-code">{d.huella}</b>{d.hash && <code title="SHA-256 completo">{d.hash}</code>}</div>
      {d.verificar_url && <BotonIcono icono="link" etiqueta="Copiar enlace de verificación" onClick={() => void copiar(d.verificar_url)} />}</div>}
    <p className="ck-label dlg-tl__t">Línea de tiempo</p>
    <ol className="dlg-tl">{evs.map((ev, i) => { const m = EVT[ev.tipo] ?? ['circle-dot', ev.tipo]; return (
      <li key={i} style={{ ['--i' as string]: i }} className={`dlg-tl--${ev.tipo}`}><span className="dlg-tl__dot"><Icono n={m[0]} /></span>
        <div><b>{m[1]}</b>{ev.detalle && <span>{ev.detalle}</span>}{ev.usuario && <small>{ev.usuario}</small>}</div>
        <time>{ev.fecha ? `${dmy(ev.fecha)} ${hora(ev.fecha)}` : ''}</time></li>); })}</ol>
    {d.estado !== 'pendiente' && <details className="dlg-prev" onToggle={verPrevia}><summary><Icono n="eye" /> Vista previa del PDF</summary>
      {prev && dz ? <div className="p-2"><VistaPreviaHtml html={prev} repartir={paginar} titulo="Vista previa del PDF" /></div> : prev ? <iframe title="Vista previa del PDF" srcDoc={prev} /> : <div className="dlg-dr-skel"><i /></div>}</details>}
  </>;
}
