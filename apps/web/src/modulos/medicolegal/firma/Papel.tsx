import { forwardRef } from 'react';
import type { PrepFirmaDl } from '@ecovita/shared';
import { Icono } from '@/kit';
import { urlArchivo } from '@/lib/archivos';
import { CUERPO, PAPEL, SELLO } from './clases';
import type { EstadoFirma } from './estado';

/** El papel (ronda 40b): membrete con folio, ficha en dos cajas, cuerpo numerado y firmas en orden notarial. */
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const dmy = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;
const h12 = (f: string) => { const x = Number(f.slice(11, 13)); return `${String(x % 12 || 12).padStart(2, '0')}:${f.slice(14, 16)} ${x < 12 ? 'am' : 'pm'}`; };
export const EST_LBL = { firmado: ['Firmado', 'circle-check', 'ok'], revocado: ['Revocado', 'undo-2', 'rev'], anulado: ['Anulado', 'ban', 'anu'], pendiente: ['Por firmar', 'hourglass', 'pend'], nuevo: ['Nuevo', 'file-signature', 'pend'] } as const;
const Img = ({ r, alt = '', cls }: { r: string | null | undefined; alt?: string; cls?: string }) => { const u = r ? (r.startsWith('data:') ? r : urlArchivo(r)) : null; return u ? <img src={u} alt={alt} className={cls} /> : null; };

export const Papel = forwardRef<HTMLElement, { d: PrepFirmaDl; e: EstadoFirma | null }>(function Papel({ d, e }, ref) {
  const doc = d.doc, ver = d.modo === 'ver', cl = d.clinica, pac = d.paciente, f = d.ahora;
  const est = doc ? (doc.estado_ef as keyof typeof EST_LBL) : 'nuevo', L = EST_LBL[est];
  const esRep = ver ? doc!.firmante_tipo === 'representante' : !!e?.esRep;
  const med = ver ? d.medico : e?.medico ?? null, tes = e?.tes;
  const tesVisible = ver ? !!doc!.testigo_nombre : d.opc.testigo === 'obligatorio' || !!tes?.nombre || !!tes?.firma;
  const sexo = pac.sexo === 'M' ? 'Masculino' : pac.sexo === 'F' ? 'Femenino' : '—';
  const contacto = [cl.rnc && `RNC ${cl.rnc}`, cl.telefono && `Tel. ${cl.telefono}`, cl.whatsapp && `WhatsApp ${cl.whatsapp}`, cl.email, cl.web].filter(Boolean).join(' · ');
  const lect = doc?.lectura_seg ? `${Math.floor(doc.lectura_seg / 60) ? `${Math.floor(doc.lectura_seg / 60)} min ` : ''}${doc.lectura_seg % 60} s` : '';
  const medSub = med ? [med.especialidad, med.cmd && `CMD ${med.cmd}`].filter(Boolean).join(' · ') : 'Elige el médico en el panel';
  return (
    <article ref={ref} className={`dlf-paper dls-host ${PAPEL} ${SELLO} is-${L[2]}`} id="docPaper" style={{ ['--dlp' as string]: d.opc.color }} aria-label={d.plantilla.nombre}>
      {(est === 'revocado' || est === 'anulado') && <div className="dlp-marca-agua" aria-hidden="true">{est === 'revocado' ? 'REVOCADO' : 'ANULADO'}</div>}
      <header className="dlp-head">
        <div className="dlp-clinica"><Img r={cl.logo} cls="dlp-logo" /><div>
          <b>{cl.nombre}{cl.comercial && <span> · {cl.comercial}</span>}</b>{cl.eslogan && <i>{cl.eslogan}</i>}<small>{contacto}</small>{cl.direccion && <small>{cl.direccion}</small>}</div></div>
        <div className="dlp-folio"><small>Documento No.</small><b>{doc?.codigo || 'Se asigna al firmar'}</b>
          <span>{ver ? `Firmado: ${dmy(f)} · ${h12(f)}` : `Fecha: ${dmy(f)}`}</span><em className={`dlp-estado is-${L[2]}`}>{L[0].toUpperCase()}</em></div>
      </header>
      <div className="dlp-titulo"><h2>{d.plantilla.nombre.toLocaleUpperCase('es')}</h2>{d.plantilla.descripcion && <p className="dlp-titulo__sub">{d.plantilla.descripcion}</p>}
        <p>{cl.nombre} — Documento oficial{d.procedimiento && ` · ${d.procedimiento}`}</p></div>
      {est === 'revocado' ? <div className="dlp-banda is-rev" role="note"><Icono n="undo-2" /><span><b>Consentimiento revocado</b> el {dmy(doc!.revocado_at ?? '')}{doc!.revocado_motivo && `. Motivo: ${doc!.revocado_motivo}`}. Se conserva como constancia, pero ya no autoriza el procedimiento.</span></div>
        : est === 'anulado' ? <div className="dlp-banda is-anu" role="note"><Icono n="ban" /><span><b>Documento anulado.</b> No tiene validez{doc!.anulado_motivo && `. Motivo: ${doc!.anulado_motivo}`}.</span></div>
        : est === 'pendiente' ? <div className="dlp-banda is-pend" role="note"><Icono n="hourglass" /><span><b>Por firmar.</b> Preparado el {dmy(doc!.fecha_firma ?? f)}. El texto queda congelado en el momento de la firma.</span></div> : null}
      <div className="dlp-ficha">
        <section className="dlp-caja"><h3>Datos del paciente</h3><dl>
          <div className="is-ancho"><dt>Nombre completo</dt><dd className="is-grande">{pac.nombre}</dd></div>
          <div><dt>Cédula / Pasaporte</dt><dd>{pac.cedula || '—'}</dd></div><div><dt>Edad · sexo</dt><dd>{pac.edad == null ? '—' : `${pac.edad} años`} · {sexo}</dd></div>
          <div className="is-ancho"><dt>Fecha de nacimiento</dt><dd>{pac.fnac && !pac.fnac.startsWith('0000') ? dmy(pac.fnac) : '—'}</dd></div></dl></section>
        <section className="dlp-caja is-doc"><h3>Datos del documento</h3><dl>
          <div className="is-ancho"><dt>Procedimiento o estudio</dt><dd className="is-grande">{d.procedimiento || <span className="is-nd">No aplica</span>}</dd></div>
          <div className="is-ancho"><dt>Médico que realiza</dt><dd className={med ? '' : 'is-nd'}>{med ? <>{med.nombre}{med.cmd && <small> CMD {med.cmd}</small>}</> : 'Sin elegir'}</dd></div>
          <div><dt>{ver ? 'Fecha y hora de firma' : 'Fecha'}</dt><dd>{dmy(f)}{ver && ` · ${h12(f)}`}</dd></div>
          <div><dt>Firma</dt><dd>{esRep ? 'Representante legal' : 'El paciente'}{(ver ? doc!.testigo_nombre : tes?.nombre) ? ' + testigo' : ''}</dd></div>
          {ver && <div className="is-ancho"><dt>Modalidad</dt><dd>{doc!.modo_firma === 'paciente' ? `Leído y firmado en pantalla completa${lect ? ` · lectura de ${lect}` : ''}` : 'Firmado en el pad con asistencia del personal'}</dd></div>}
        </dl></section>
      </div>
      <div className={`doc-body dlp-cuerpo ${CUERPO}`} id="docBody" dangerouslySetInnerHTML={{ __html: d.contenido }} />
      {ver && doc!.puntos_ok.length > 0 && <section className="dlp-sec"><h3 className="dlp-sec__t">Declaración expresa</h3>
        <p className="dlp-nota">{esRep ? 'El representante legal' : 'El paciente'} confirmó uno por uno, antes de firmar, que:</p>
        <ul className="dlp-puntos">{doc!.puntos_ok.map((p, i) => <li key={i}><Icono n="check" /> {p}</li>)}</ul></section>}
      <section className={`dlp-sec dlp-firmas${cl.sello.mostrar ? '' : ' is-sin-sello'}`} id="dlFirmas" style={{ ['--dl-seal-mm' as string]: cl.sello.mm }}>
        <h3 className="dlp-sec__t">Otorgamiento y firmas</h3>
        <p className="dlp-nota">En fe de lo anterior, y habiendo leído y comprendido el contenido de este documento, firman {ver ? <>el <b>{`${Number(f.slice(8, 10))} de ${MESES[Number(f.slice(5, 7)) - 1]} de ${f.slice(0, 4)}`}</b>, a las <b>{h12(f)}</b></> : 'en la fecha y hora en que se registre la firma'}.</p>
        <div className="dlp-grupo"><h4><Icono n="user-round-check" /> Quien otorga el consentimiento</h4>
          <div className={`dlp-grid${tesVisible ? '' : ' is-solo'}`}>
            <div className="dlp-firma is-decl">
              <span className="dlp-firma__rol">{esRep ? `Representante legal${(ver ? doc!.firmante_parentesco : e?.rep.par) ? ` · ${ver ? doc!.firmante_parentesco : e!.rep.par}` : ''}` : 'El paciente'}</span>
              <div className="dlp-firma__trazo">{ver ? <Img r={doc!.firma_pac} alt="Firma" /> : <div className={`dlf-firma-hueco${e?.firmaPac ? ' is-firmado' : ''}`}>{e?.firmaPac && <img src={e.firmaPac} alt="Firma" />}</div>}</div>
              <span className="dlp-firma__linea" />
              {esRep ? <><b className="dlp-firma__nom">{ver ? doc!.firmante_nombre : e!.rep.nombre || 'Representante legal'}</b>
                <small className="dlp-firma__sub">{ver ? `${doc!.firmante_cedula ? `Cédula ${doc!.firmante_cedula} · ` : ''}En representación de ${pac.nombre}`
                  : `Representante legal${e!.rep.par ? ` (${e!.rep.par})` : ''}${e!.rep.ced ? ` · Céd. ${e!.rep.ced}` : ''} · en representación de ${pac.nombre}`}</small></>
                : <><b className="dlp-firma__nom">{ver ? doc!.firmado_como || pac.nombre : e!.nombre.trim() || pac.nombre}</b><small className="dlp-firma__sub">{pac.cedula ? `Cédula ${pac.cedula}` : 'Firma del paciente'}</small></>}
              <small className="dlp-firma__fecha">{ver ? `${dmy(f)} · ${h12(f)}` : 'Fecha y hora al firmar'}</small>
            </div>
            {tesVisible && <div className={`dlp-firma is-tes${ver ? '' : ' is-preview'}${!ver && !tes?.nombre ? ' is-vacio' : ''}`} id="dlfTesSlot">
              <span className="dlp-firma__rol">Testigo{!ver && d.opc.testigo === 'obligatorio' && <em> obligatorio</em>}</span>
              <div className="dlp-firma__trazo">{ver ? <Img r={doc!.firma_tes} alt="Firma del testigo" /> : tes?.firma ? <img src={tes.firma} alt="Firma del testigo" /> : <div className="dlf-firma-hueco is-tes" />}</div>
              <span className="dlp-firma__linea" /><b className="dlp-firma__nom">{ver ? doc!.testigo_nombre : tes?.nombre || 'Nombre del testigo'}</b>
              <small className="dlp-firma__sub">{(ver ? doc!.testigo_cedula : tes?.ced) ? `Cédula ${ver ? doc!.testigo_cedula : tes!.ced} · ` : ''}Presenció la lectura y la firma</small></div>}
          </div></div>
        <div className="dlp-grupo"><h4><Icono n="landmark" /> Por la institución</h4><div className="dlp-grid">
          {!(ver && !med) && <div className="dlp-firma is-med" id="dlFirmaMedico"><span className="dlp-firma__rol">Médico que realiza el procedimiento</span>
            <div className="dlp-firma__trazo"><Img r={med?.firma} /></div><span className="dlp-firma__linea" /><b className="dlp-firma__nom">{med?.nombre ?? ''}</b><small className="dlp-firma__sub">{medSub}</small></div>}
          <div className="dlp-firma is-dir"><span className="dlp-firma__rol">{cl.director.cargo}</span><div className="dlp-firma__trazo"><Img r={cl.director.firma} /></div>
            <span className="dlp-firma__linea" /><b className="dlp-firma__nom">{cl.director.nombre || '—'}</b><small className="dlp-firma__sub">{cl.director.cmd && `CMD ${cl.director.cmd} · `}{cl.nombre}</small>
            {cl.sello.mostrar && <div className="dlp-sello dls-sello" id="dlpSello" aria-label="Sello de la clínica">
              {cl.sello.ruta ? <img className="dl-sello-img" src={urlArchivo(cl.sello.ruta) ?? ''} alt="Sello" style={{ width: `${cl.sello.mm}mm`, height: `${cl.sello.mm}mm` }} />
                : <div className="dl-sello-vacio" style={{ width: `${cl.sello.mm}mm`, height: `${cl.sello.mm}mm` }}>Sello</div>}</div>}</div>
        </div></div>
      </section>
      <footer className="dlp-verif"><span className="dlp-verif__ico" aria-hidden="true"><Icono n={ver ? 'shield-check' : 'fingerprint'} /></span>
        <div><b>{ver ? 'Firma electrónica registrada' : 'Se sella al firmar'}</b>
          <span>{ver ? 'El texto firmado quedó congelado y sellado con una huella SHA-256. El PDF lleva un código QR para comprobarlo.' : 'Al firmar, el texto queda congelado y sellado con una huella SHA-256 que el QR del PDF permite verificar.'}</span>
          {d.opc.pie.trim() && <small>{d.opc.pie}</small>}</div>
        {ver && <div className="dlp-verif__cod"><small>Código de verificación</small><b>{doc!.huella}</b><span>{doc!.codigo}</span></div>}</footer>
    </article>
  );
});
