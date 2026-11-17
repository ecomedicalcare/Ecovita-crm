import { Link } from 'react-router-dom';
import type { PrepFirmaDl } from '@ecovita/shared';
import { Boton, Icono, toast } from '@/kit';
import { verPdf } from '../pdf/archivo';
import { EST_LBL } from './Papel';

/** Panel lateral de un documento ya firmado, revocado o anulado (consentimiento_informado.php · dlf-estado). */
const dmy = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;
const h12 = (f: string) => { const x = Number(f.slice(11, 13)); return `${String(x % 12 || 12).padStart(2, '0')}:${f.slice(14, 16)} ${x < 12 ? 'am' : 'pm'}`; };
export function LadoVista({ d }: { d: PrepFirmaDl }) {
  const doc = d.doc!, est = doc.estado_ef as 'firmado' | 'revocado' | 'anulado', L = EST_LBL[est], rep = doc.firmante_tipo === 'representante', f = d.ahora;
  return (
    <section className={`ck-card dlf-card dlf-estado dlf-estado--${L[2]}`}>
      <div className="dlf-estado__sello"><Icono n={L[1]} /></div>
      <h2>{est === 'firmado' ? 'Documento firmado' : est === 'revocado' ? 'Consentimiento revocado' : 'Documento anulado'}</h2>
      <p>Firmó <b>{rep ? `${doc.firmante_nombre} (${doc.firmante_parentesco})` : doc.firmado_como || d.paciente.nombre}</b><br />el {dmy(f)} a las {h12(f)}{doc.modo_firma === 'paciente' ? ' · en modo paciente' : ''}</p>
      {est === 'revocado' && <p className="dlf-nota dlf-nota--rev"><Icono n="undo-2" /> {dmy(doc.revocado_at ?? '')}: {doc.revocado_motivo}</p>}
      {est === 'anulado' && doc.anulado_motivo && <p className="dlf-nota dlf-nota--anu"><Icono n="ban" /> {doc.anulado_motivo}</p>}
      <div className="dlf-huella"><span className="ck-label">Huella</span><b className="dlg-code">{doc.huella}</b>
        {doc.integro === true ? <span className="dlg-pill dlg-pill--ok"><Icono n="shield-check" /> Íntegro</span> : doc.integro === false ? <span className="dlg-pill dlg-pill--anu"><Icono n="shield-alert" /> NO coincide</span> : null}</div>
      <ol className="dlf-resumen" aria-label="Quién firmó">
        <li className="is-ok"><Icono n={rep ? 'users' : 'user-round'} /><span>{rep ? 'Representante legal' : 'Paciente'}</span></li>
        {doc.testigo_nombre && <li className="is-ok"><Icono n="eye" /><span>Testigo</span></li>}
        <li className={d.medico ? 'is-ok' : 'is-nd'}><Icono n="stethoscope" /><span>Médico</span></li>
        <li className="is-ok"><Icono n="landmark" /><span>Institución</span></li></ol>
      <div className="dlf-acciones">
        <Boton variante="primary" icono="file-down" onClick={() => void verPdf(doc.id).catch((x: Error) => toast('error', x.message))}>PDF firmado</Boton>
        <Boton variante="ghost" icono="printer" onClick={() => window.print()}>Imprimir esta vista</Boton>
        <Link to={`/medico-legales?doc=${doc.id}`} className="ck-btn ck-btn--ghost"><Icono n="history" /> Historia y acciones</Link>
      </div>
    </section>
  );
}
