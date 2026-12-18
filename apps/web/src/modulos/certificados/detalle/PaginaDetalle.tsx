import { useEffect } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Bandera, Boton, BotonIcono, EstadoCarga, Icono, toast } from '@/kit';
import { infoIdioma } from '../pdf/otros';
import { useConsulta } from '@/lib/consulta';
import { claveDetalle, detalle, pdfDatos } from '../api';
import { copiarEnlace, emitirCert } from '../acciones';
import { abrirCert } from '../eventos';
import { HostCert } from '../Host';
import { menuDetalle, menuEnviar, ver, type RefCert } from '../menus';
import { urlValidarCert } from '../pdf/hoja';
import { docCert } from '../diseno/documento';
import { useAccCert, useOpcEstado } from '../useAcc';
import { DIAS_POR_VENCER, ESTADOS, TIPOS, cedulaRD, dmy, dmyHm, dr, pctVig } from '../util';
import { Actividad } from './Actividad';
import { TarjetaApostilla } from './Apostilla';
import { FirmaSello } from './FirmaSello';
import '../certificados.css';
import { escribirDoc } from '@/lib/ventanaDoc';

/** Detalle de un certificado (modo ver): ruta, hero con acciones, datos, signos, actividad, vigencia y verificación. */
export default function PaginaDetalle() {
  const id = Number(useParams().id) || 0;
  const nav = useNavigate();
  const a = useAccCert(), oe = useOpcEstado();
  const [sp] = useSearchParams();
  useEffect(() => { // ?pdf=1 (Historia clínica, ficha del paciente): esta pestaña muestra el certificado listo para imprimir
    if (sp.get('pdf') === '1' && id) void pdfDatos(id).then(async (d) => { escribirDoc(window, await docCert([d])); }).catch((e: Error) => toast('error', `No se pudo abrir el PDF: ${e.message}`));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const { datos: c, error } = useConsulta(claveDetalle(id), () => detalle(claveDetalle(id)), { mantener: true });
  if (error) return <div className="ck-page cx-page"><div className="ck-empty ck-empty--err"><div className="ck-empty__ico"><Icono n="search-x" /></div>
    <div className="ck-empty__t">{error}</div><Boton variante="soft" icono="arrow-left" onClick={() => nav('/certificados')}>Volver a certificados</Boton></div></div>;
  if (!a && oe.error) return <div className="ck-page"><EstadoCarga q={oe} titulo="No se pudo abrir Certificados" /></div>;
  if (!c || !a) return <div className="ck-page"><div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div></div>;
  const t = TIPOS[c.tipo] ?? { corto: c.tipo, ico: 'file-text', color: '#0284c7' }, p = c.paciente, m = c.medico, sv = c.sv, e = ESTADOS[c.efectivo], perm = a.op.perm;
  const borrador = c.estado === 'borrador', num = c.numero || 'Borrador';
  const doc = p.cedula ? cedulaRD(p.cedula) : p.pasaporte ?? '', idi = infoIdioma(c.idioma), drest = c.dias_restantes, url = urlValidarCert(c.qr_token);
  const ref: RefCert = { id: c.id, numero: c.numero, estado: c.estado, qr_token: c.qr_token, paciente_id: p.id, renovable: c.renovable, email: p.email, tel: p.telefono, eval: c.evaluacion_id };
  const peso = sv.peso ? (sv.peso_unidad === 'lbs' ? Math.round(sv.peso * 2.20462 * 10) / 10 : sv.peso) : null;
  const imc = sv.peso && sv.talla ? Math.round((sv.peso / (sv.talla / 100) ** 2) * 10) / 10 : null;
  const haySv = !!(sv.ta_s || sv.fc || sv.peso || sv.resp || sv.talla);
  return (
    <div className="ck-page cx-page">
      <nav className="cx-crumb" aria-label="Ruta"><Link to="/certificados"><Icono n="scroll-text" /> Certificados</Link><Icono n="chevron-right" /><span>{num}</span></nav>
      <section className="ck-card cx-hero" style={{ ['--k' as string]: t.color }}>
        <span className="cx-hero__tile"><Icono n={t.ico} /></span>
        <div className="cx-hero__t">
          <span className="ck-code">{num}</span>
          <h1>Certificado {t.corto}</h1>
          <p className="cx-hero__pac"><Icono n="user-round" /> <Link to={`/pacientes/${p.id}`}>{`${p.nombre} ${p.apellido}`}</Link>
            {p.edad ? <span>· {p.edad} años</span> : null}{doc ? <span>· {doc}</span> : null}</p>
          <div className="cx-hero__chips">
            <span className={`ck-tag ck-tag--${e.tono}`}><Icono n={e.ico} /> {e.lbl}</span>
            <span className={`ck-tag ck-tag--${c.apto ? 'ok' : 'warn'}`}><Icono n={c.apto ? 'badge-check' : 'circle-x'} /> {c.apto ? 'Apto' : 'No apto'}</span>
            <span className="ck-tag"><Bandera pais={idi.bandera} tamano="sm" /> {idi.nombre}</span>
            {c.empresa && <span className="ck-tag ck-tag--info"><Icono n="building-2" /> {c.empresa.nombre}</span>}
            {c.destino && <span className="ck-tag"><Icono n="plane" /> {c.destino}</span>}
            {c.apostilla.pedir && <span className="ck-tag ck-tag--info"><Icono n="stamp" /> {c.apostilla.archivo ? 'Apostillado' : 'Para apostillar'}</span>}
          </div>
        </div>
        <div className="cx-hero__acts">
          {borrador && perm.crear && <Boton variante="primary" icono="badge-check" onClick={() => void emitirCert(c.id)}>Emitir</Boton>}
          <Boton variante={borrador ? 'ghost' : 'primary'} icono="file-text" onClick={() => ver(c.id)}>{borrador ? 'Vista previa' : 'Ver PDF'}</Boton>
          {(c.estado === 'activo' || borrador) && perm.editar && <Boton variante="ghost" icono="pencil" onClick={() => abrirCert({ modo: 'editar', id: c.id })}>Editar</Boton>}
          {c.renovable && perm.crear && <Boton variante="warn" icono="refresh-cw" onClick={() => abrirCert({ modo: 'renovar', id: c.id, numero: c.numero })}>Renovar</Boton>}
          {c.estado !== 'anulado' && !borrador && <Boton variante="ghost" icono="send" onClick={(ev) => menuEnviar(ev.currentTarget, ref)}>Enviar</Boton>}
          <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(ev) => menuDetalle(ev.currentTarget, ref, a, () => nav('/certificados'))} />
        </div>
      </section>
      {c.estado === 'anulado' && <div className="cx-alert cx-alert--error" role="alert"><Icono n="ban" /> <div><strong>Certificado anulado</strong>
        {c.fecha_anulacion ? ` — ${dmyHm(c.fecha_anulacion)}` : ''}{c.motivo_anulacion && <><br />Motivo: {c.motivo_anulacion}</>}</div></div>}
      <div className="cx-ver">
        <div className="cx-ver__main">
          <section className="ck-card cx-box">
            <h2 className="cx-box__t"><Icono n="file-badge" /> Datos del certificado</h2>
            <dl className="cx-kv">
              <div><dt>Médico emisor</dt><dd>{m ? `${dr(m.sexo)} ${m.nombre} ${m.apellido}` : '—'}<small>{m ? [m.especialidad, m.subespecialidad].filter(Boolean).join(' · ') : ''}</small></dd></div>
              <div><dt>Exequátur · CMD</dt><dd>{m?.exequatur || '—'}{m?.cmd ? ` · ${m.cmd}` : ''}</dd></div>
              {c.cofirmante && <div><dt>Co-firmante</dt><dd>{`${dr(c.cofirmante.sexo)} ${c.cofirmante.nombre}`}</dd></div>}
              <div><dt>Fecha de emisión</dt><dd>{c.fecha_emision ? dmyHm(c.fecha_emision) : 'Sin emitir: recibe número y QR al pulsar «Emitir»'}</dd></div>
              <div><dt>Idioma</dt><dd><Bandera pais={idi.bandera} tamano="sm" /> {idi.nombre}</dd></div>
              <div><dt>Aptitud</dt><dd>{c.apto ? 'Apto' : 'No apto'}{!c.apto && c.justificacion_no_apto && <small>{c.justificacion_no_apto}</small>}</dd></div>
              {c.diagnostico && <div className="full"><dt>Diagnóstico</dt><dd>{c.diagnostico}</dd></div>}
              {c.reposo_dias ? <div><dt>Días de reposo</dt><dd>{c.reposo_dias} días</dd></div> : null}
              {c.fecha_inicio && <div><dt>Período</dt><dd>{dmy(c.fecha_inicio)} — {c.fecha_fin ? dmy(c.fecha_fin) : '…'}</dd></div>}
              {c.observaciones && <div className="full"><dt>Observaciones</dt><dd className="cx-pre">{c.observaciones}</dd></div>}
            </dl>
            {haySv && <>
              <h3 className="cx-box__sub"><Icono n="heart-pulse" /> Signos vitales</h3>
              <div className="cx-vitals">
                {sv.ta_s ? <span><small>TA</small><b>{sv.ta_s}/{sv.ta_d}</b><em>mmHg</em></span> : null}
                {sv.fc ? <span><small>FC</small><b>{sv.fc}</b><em>l/m</em></span> : null}
                {sv.resp ? <span><small>Resp.</small><b>{sv.resp}</b><em>r/m</em></span> : null}
                {peso ? <span><small>Peso</small><b>{peso}</b><em>{sv.peso_unidad}</em></span> : null}
                {sv.talla ? <span><small>Talla</small><b>{sv.talla}</b><em>cm</em></span> : null}
                {imc ? <span><small>IMC</small><b>{imc}</b><em>kg/m²</em></span> : null}
              </div>
            </>}
          </section>
          <Actividad items={c.actividad} />
        </div>
        <aside className="cx-ver__side">
          <FirmaSello c={c} editar={perm.editar && c.estado !== 'anulado'} />
          <TarjetaApostilla c={c} editar={perm.editar} />
          {c.fecha_vencimiento && c.estado !== 'anulado' && drest !== null && <section className="ck-card cx-box cx-vig">
            <h2 className="cx-box__t"><Icono n="timer" /> Vigencia del QR</h2>
            <div className={`ck-ringwrap cx-vig__ring${drest < 0 ? ' is-danger' : drest <= DIAS_POR_VENCER ? ' is-warn' : ''}`}>
              <span className="ck-ring" style={{ ['--ck-p' as string]: pctVig(drest, c.dias_vigencia) }}><b>{drest < 0 ? '!' : drest}</b></span>
              <span className="ck-ringwrap__t"><b>{drest < 0 ? 'Vencido' : `${drest} día${drest === 1 ? '' : 's'} restantes`}</b><small>{c.dias_vigencia} días · vence el {dmy(c.fecha_vencimiento)}</small></span>
            </div>
          </section>}
          {!borrador && <section className="ck-card cx-box">
            <h2 className="cx-box__t"><Icono n="qr-code" /> Verificación</h2>
            <div className="cx-verif">
              <span className="cx-lbl">Enlace de validación</span>
              <div className="cx-copy"><a href={url} target="_blank" rel="noopener noreferrer">{url}</a><BotonIcono icono="copy" etiqueta="Copiar enlace" onClick={() => void copiarEnlace(c.qr_token)} /></div>
              {c.codigo_corto && <><span className="cx-lbl">Código corto</span><div className="cx-code">{c.codigo_corto}</div></>}
              {c.pdf_hash && <><span className="cx-lbl">Hash del PDF (SHA-256)</span><div className="cx-hash">{c.pdf_hash}
                {c.pdf_generado_en && <small>Generado el {dmyHm(c.pdf_generado_en)} — se recalcula si el certificado se edita.</small>}</div></>}
            </div>
          </section>}
          {c.evaluacion_id && <button type="button" className="ck-card cx-link-card" onClick={() => a.evaluacion(p.id, c.evaluacion_id)}>
            <Icono n="stethoscope" /><span><b>Evaluación médica</b><small>Ver la evaluación {c.evaluacion_vinculada ? 'vinculada' : 'más reciente'} del paciente</small></span><Icono n="chevron-right" /></button>}
        </aside>
      </div>
      <HostCert a={a} />
    </div>
  );
}
