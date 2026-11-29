import { useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import type { CarnetPaciente, CentroDoc } from '@ecovita/shared';
import { ETIQUETAS_PACIENTE } from '@ecovita/shared';
import { urlArchivo } from '@/lib/archivos';
import '@/kit/estilos/modulos/pacientes-carnet.css';

/**
 * Carnet tamaño cédula (CR80 · 85,6 × 54 mm), frente y dorso (pacientes-carnet.php). El color sigue el sexo
 * (rosado / azul) y, si no se indicó, la paleta de Personalizar. El QR se genera aquí mismo: el CRM, si fallaba su
 * librería del CDN, mandaba la dirección del expediente a un servicio externo de QR (corregido).
 */
const fecha = (f: string | null) => (f ? f.split('-').reverse().join('/') : '');
const sexoCls = (s: string | null) => (s === 'F' ? 'f' : s === 'M' ? 'm' : 'o');

function Qr({ url }: { url: string }) {
  const svg = useMemo(() => {
    const q = qrcode(0, 'M');
    q.addData(url);
    q.make();
    return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  }, [url]);
  return <div className="cnt-qr" aria-label="Código QR del expediente" dangerouslySetInnerHTML={{ __html: svg }} />;
}

function Ava({ foto, ini }: { foto: string | null; ini: string }) {
  const [rota, setRota] = useState(false);
  return <div className="cnt-ava">{foto && !rota ? <img src={urlArchivo(foto) ?? undefined} alt="" onError={() => setRota(true)} /> : ini}</div>;
}

export function Carnet({ p, c, hoy }: { p: CarnetPaciente; c: CentroDoc; hoy: string }) {
  const nombre = `${p.nombre} ${p.apellido}`.trim();
  const ini = `${p.nombre.charAt(0)}${p.apellido.charAt(0)}`.toUpperCase();
  const doc = p.cedula ? ['Cédula', p.cedula] : p.pasaporte ? ['Pasaporte', p.pasaporte] : ['Documento', 'Sin documento'];
  const logo = urlArchivo(c.logoBlanco || c.logo);
  const tutor = p.esMenor && p.tutorNombre;
  const qr = `${window.location.origin}/pacientes/${p.id}`;
  return (
    <div className="cnt-par">
      <section className={`cnt-car cnt-car--f s-${sexoCls(p.sexo)}`} aria-label={`Carnet de ${nombre}, frente`}>
        <div className="cnt-band">
          {logo && <img src={logo} alt="" onError={(e) => (e.currentTarget.style.display = 'none')} />}
          <b>{c.nombre}<small>Carnet del paciente</small></b>
        </div>
        <div className="cnt-body">
          <Ava foto={p.foto} ini={ini} />
          <div className="cnt-id">
            <div className="cnt-nom">{nombre}</div>
            {p.codigo && <div className="cnt-cod">{p.codigo}</div>}
            <dl className="cnt-dl">
              <dt>{doc[0]}</dt><dd>{doc[1]}</dd>
              {p.fechaNacimiento && <><dt>Nacimiento</dt><dd>{fecha(p.fechaNacimiento)}{p.edadTxt ? ` · ${p.edadTxt}` : ''}</dd></>}
              {p.seguro && <><dt>Seguro</dt><dd>{p.seguro}</dd></>}
            </dl>
            <div className="cnt-tags">
              {p.tipoSangre && <span className="cnt-tag cnt-tag--sangre">{p.tipoSangre}</span>}
              {p.esMenor && <span className="cnt-tag cnt-tag--menor">Menor de edad</span>}
              {p.etiquetas.slice(0, 2).map((k) => <span key={k} className="cnt-tag">{ETIQUETAS_PACIENTE[k]?.[0]}</span>)}
            </div>
          </div>
          <div><Qr url={qr} /><div className="cnt-qr-t">Escanee en<br />recepción</div></div>
        </div>
      </section>
      <section className={`cnt-car cnt-car--d s-${sexoCls(p.sexo)}`} aria-label={`Carnet de ${nombre}, dorso`}>
        <div className="cnt-stripe" />
        <div className="cnt-cont">
          <div className="cnt-row">
            <div>
              <h4>Centro</h4>
              <p><b>{c.nombre}</b>{c.telefono && <><br />Tel. {c.telefono}</>}{c.whatsapp && <><br />WhatsApp {c.whatsapp}</>}{c.web && <><br />{c.web}</>}</p>
            </div>
            <div>
              <h4>{tutor ? 'Tutor' : 'Contacto'}</h4>
              <p>
                {tutor ? <><b>{p.tutorNombre}</b>{p.tutorParentesco ? ` (${p.tutorParentesco.toLowerCase()})` : ''}{p.tutorTelefono && <><br />Tel. {p.tutorTelefono}</>}</>
                  : <>{p.telefono ? `Tel. ${p.telefono}` : '—'}{p.expediente && <><br />Exp. {p.expediente}</>}</>}
              </p>
            </div>
          </div>
          <p>Presente este carnet en cada visita. Si lo encuentra, por favor devuélvalo al centro.</p>
          <div className="cnt-row"><div className="cnt-firma">Firma del paciente</div><div className="cnt-firma">Emitido el {hoy}</div></div>
          {c.direccion && <div className="cnt-pie">{c.direccion}</div>}
        </div>
      </section>
    </div>
  );
}
