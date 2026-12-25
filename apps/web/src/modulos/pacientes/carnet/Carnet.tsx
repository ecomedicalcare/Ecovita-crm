import { useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import type { CarnetPaciente, CentroDoc } from '@ecovita/shared';
import { ETIQUETAS_PACIENTE } from '@ecovita/shared';
import { urlArchivo } from '@/lib/archivos';

/**
 * Carnet tamaño cédula (CR80 · 85,6 × 54 mm), frente y dorso. El color sigue el sexo
 * (rosado / azul) y, si no se indicó, la paleta de Personalizar. El QR se genera aquí mismo, sin servicios externos.
 * Sus medidas en mm están en estilos/tokens-pacientes-carnet.css.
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
  return <div className="carnet-qr" aria-label="Código QR del expediente" dangerouslySetInnerHTML={{ __html: svg }} />;
}

function Ava({ foto, ini }: { foto: string | null; ini: string }) {
  const [rota, setRota] = useState(false);
  return <div className="carnet-foto">{foto && !rota ? <img src={urlArchivo(foto) ?? undefined} alt="" onError={() => setRota(true)} /> : ini}</div>;
}

export function Carnet({ p, c, hoy }: { p: CarnetPaciente; c: CentroDoc; hoy: string }) {
  const nombre = `${p.nombre} ${p.apellido}`.trim();
  const ini = `${p.nombre.charAt(0)}${p.apellido.charAt(0)}`.toUpperCase();
  const doc = p.cedula ? ['Cédula', p.cedula] : p.pasaporte ? ['Pasaporte', p.pasaporte] : ['Documento', 'Sin documento'];
  const logo = urlArchivo(c.logoBlanco || c.logo);
  const tutor = p.esMenor && p.tutorNombre;
  const qr = `${window.location.origin}/pacientes/${p.id}`;
  return (
    <div className="carnet-par">
      <section data-sexo={sexoCls(p.sexo)} className="carnet" aria-label={`Carnet de ${nombre}, frente`}>
        <div className="carnet-banda">
          {logo && <img src={logo} alt="" onError={(e) => e.currentTarget.remove()} />}
          <b>{c.nombre}<small>Carnet del paciente</small></b>
        </div>
        <div className="carnet-cuerpo">
          <Ava foto={p.foto} ini={ini} />
          <div className="min-w-0">
            <div className="carnet-nombre">{nombre}</div>
            {p.codigo && <div className="carnet-codigo">{p.codigo}</div>}
            <dl className="carnet-datos">
              <dt>{doc[0]}</dt><dd>{doc[1]}</dd>
              {p.fechaNacimiento && <><dt>Nacimiento</dt><dd>{fecha(p.fechaNacimiento)}{p.edadTxt ? ` · ${p.edadTxt}` : ''}</dd></>}
              {p.seguro && <><dt>Seguro</dt><dd>{p.seguro}</dd></>}
            </dl>
            <div className="carnet-etiquetas">
              {p.tipoSangre && <span data-tipo="sangre">{p.tipoSangre}</span>}
              {p.esMenor && <span data-tipo="menor">Menor de edad</span>}
              {p.etiquetas.slice(0, 2).map((k) => <span key={k}>{ETIQUETAS_PACIENTE[k]?.[0]}</span>)}
            </div>
          </div>
          <div><Qr url={qr} /><div className="carnet-nota mt-0.5">Escanee en<br />recepción</div></div>
        </div>
      </section>
      <section data-sexo={sexoCls(p.sexo)} className="carnet carnet-dorso" aria-label={`Carnet de ${nombre}, dorso`}>
        <div className="carnet-franja" />
        <div className="carnet-dorso-cuerpo">
          <div className="carnet-fila">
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
          <div className="carnet-fila"><div className="carnet-firma carnet-nota">Firma del paciente</div><div className="carnet-firma carnet-nota">Emitido el {hoy}</div></div>
          {c.direccion && <div className="carnet-nota font-normal">{c.direccion}</div>}
        </div>
      </section>
    </div>
  );
}
