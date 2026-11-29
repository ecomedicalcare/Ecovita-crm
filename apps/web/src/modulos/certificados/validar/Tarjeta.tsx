import { Bandera, Icono } from '@/kit';
import { urlArchivo } from '@/lib/archivos';
import { dmy, dmyHm } from '../util';
import type { ValCert } from './tipos';

/** Estado, número, paciente (parcial), emisión, firma/sello, signos y nota de privacidad (la tarjeta central de validar-certificado.php). */
const EST = { activo: ['ok', 'shield-check', 'Certificado válido', 'Es auténtico y se encuentra vigente.'], vencido: ['warn', 'timer-off', 'Certificado vencido', 'Es auténtico, pero superó su período de vigencia.'],
  anulado: ['danger', 'ban', 'Certificado anulado', 'Fue invalidado por el centro médico y no tiene valor legal.'] } as const;
const I = ({ n }: { n: string }) => <Icono n={n} className="vc-i" />;

export function Tarjeta({ c }: { c: ValCert }) {
  const [tono, ico, t, s] = EST[c.estado] ?? EST.anulado, activo = c.estado === 'activo', idi = c.idioma_info;
  const sv = c.sv, peso = sv?.peso ? (sv.peso_unidad === 'lbs' ? Math.round(sv.peso * 2.20462 * 10) / 10 : sv.peso) : null;
  return (
    <article className="vc-card">
      <div className={`vc-estado vc-estado--${tono}`}>
        <div className="vc-seal" style={{ ['--p' as string]: activo && c.dias_vigencia ? c.pct : 100 }} title={activo && c.dias_vigencia ? 'Vigencia restante' : undefined}><I n={ico} /></div>
        <div><div className="vc-estado__t">{t}</div>
          <div className="vc-estado__s">{s}
            {activo && c.dias_vigencia && c.fecha_vencimiento ? <><br />Vigente por <b>{c.dias_restantes} de {c.dias_vigencia} días</b> · hasta el <b>{dmy(c.fecha_vencimiento)}</b>.</>
              : c.estado === 'vencido' && c.fecha_vencimiento ? <><br />Fue válido por {c.dias_vigencia} días · venció el <b>{dmy(c.fecha_vencimiento)}</b>.</>
              : c.estado === 'anulado' && c.fecha_anulacion ? <><br />Anulado el <b>{dmyHm(c.fecha_anulacion)}</b>.</> : null}
          </div></div>
      </div>
      <div className="vc-id"><span className="vc-num">{c.numero}</span><span className="vc-tag"><I n="file-text" /> {c.tipo}</span>
        <span className="vc-tag vc-tag--soft"><Bandera pais={idi.bandera} tamano="sm" /> {idi.nombre}</span></div>
      {c.estado === 'anulado' && c.motivo_anulacion && <div className="vc-aviso vc-aviso--danger vc-in"><I n="triangle-alert" /><div><b>Motivo de la anulación:</b> {c.motivo_anulacion}</div></div>}
      <section className="vc-sec"><h2 className="vc-sec__t"><I n="user" /> Paciente</h2>
        <dl className="vc-grid"><div><dt>Nombre</dt><dd>{c.paciente.nombre}</dd></div><div><dt>{c.paciente.doc_label}</dt><dd className="vc-code">{c.paciente.doc || '—'}</dd></div></dl></section>
      <section className="vc-sec"><h2 className="vc-sec__t"><I n="stethoscope" /> Emisión</h2>
        <dl className="vc-grid">
          <div className="full"><dt>Médico emisor</dt><dd>{c.medico.nombre}</dd></div>
          {activo && <><div><dt>Especialidad</dt><dd>{c.medico.especialidad}</dd></div><div><dt>Exequátur</dt><dd className="vc-code">{c.medico.exequatur}</dd></div>
            {c.medico.cmd && <div><dt>CMD</dt><dd className="vc-code">{c.medico.cmd}</dd></div>}</>}
          <div><dt>Fecha de emisión{c.estado === 'anulado' ? ' original' : ''}</dt><dd>{activo ? dmyHm(c.fecha_emision) : dmy(c.fecha_emision)}</dd></div>
          {!activo && c.fecha_vencimiento && <div><dt>Fecha de vencimiento</dt><dd>{dmy(c.fecha_vencimiento)}</dd></div>}
          {activo && c.fecha_inicio && <div><dt>Período</dt><dd>{dmy(c.fecha_inicio)} — {c.fecha_fin ? dmy(c.fecha_fin) : '…'}</dd></div>}
        </dl>
        {(c.medico.firma || c.medico.sello) && <div className="vc-firmas">
          {c.medico.firma && <figure><span className="vc-firmas__papel"><img src={urlArchivo(c.medico.firma)!} alt="Firma del médico" /></span><figcaption>Firma</figcaption></figure>}
          {c.medico.sello && <figure className={`vc-sello${c.medico.sello_redondo ? ' vc-sello--redondo' : ''}`}><span className="vc-firmas__papel"><img src={urlArchivo(c.medico.sello)!} alt="Sello del médico" /></span><figcaption>Sello</figcaption></figure>}
        </div>}
      </section>
      {activo && sv && (sv.ta_s || sv.fc || sv.peso) ? <section className="vc-sec"><h2 className="vc-sec__t"><I n="heart-pulse" /> Signos vitales registrados</h2>
        <div className="vc-vitals">
          {sv.ta_s ? <span><small>TA</small><b>{sv.ta_s}/{sv.ta_d}</b><em>mmHg</em></span> : null}
          {sv.fc ? <span><small>FC</small><b>{sv.fc}</b><em>l/m</em></span> : null}
          {sv.resp ? <span><small>Resp.</small><b>{sv.resp}</b><em>r/m</em></span> : null}
          {peso !== null ? <span><small>Peso</small><b>{peso}</b><em>{sv.peso_unidad}</em></span> : null}
          {sv.talla ? <span><small>Talla</small><b>{sv.talla}</b><em>cm</em></span> : null}
        </div></section> : null}
      <p className="vc-nota">
        {activo ? <><I n="lock" /> Por privacidad, algunos datos se muestran de forma parcial. Compáralos con el documento que tienes en mano; para una verificación completa contacta a <strong>{c.centro.nombre}</strong>.</>
          : c.estado === 'vencido' ? <>Este certificado fue emitido por <strong>{c.centro.nombre}</strong> pero <strong>ya no está vigente</strong>. Para fines oficiales solicita uno actualizado.</>
          : <>Este certificado <strong>no tiene validez</strong>. Si te lo presentaron como vigente, comunícate con <strong>{c.centro.nombre}</strong>.</>}
      </p>
    </article>
  );
}
