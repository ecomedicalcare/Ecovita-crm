import { useEffect, useState } from 'react';
import { BarraViva, BotonAvance, BotonMantener, Boton, CampoValidado, FlujoPaciente, FuerzaClave, IndicadorVivo, InsigniaVerificado, Modal, SelloValidado, toast, validar } from '@/kit';

/** Segunda tanda de piezas elegidas por Carlos (22-nov-2026): acción, avance y validación. */
const mascCed = (v: string) => { const d = v.replace(/\D/g, '').slice(0, 11); return d.length > 10 ? `${d.slice(0, 3)}-${d.slice(3, 10)}-${d.slice(10)}` : d.length > 3 ? `${d.slice(0, 3)}-${d.slice(3)}` : d; };

export function MuestraAccion() {
  const [paso, setPaso] = useState(1), [pct, setPct] = useState(20), [sello, setSello] = useState(0), [hoja, setHoja] = useState(false);
  const [ced, setCed] = useState(''), [correo, setCorreo] = useState(''), [clave, setClave] = useState('');
  useEffect(() => { const t = window.setInterval(() => setPct((p) => (p >= 100 ? 0 : p + 12.5)), 900); return () => window.clearInterval(t); }, []);
  const caja = { padding: '1.1rem', display: 'grid', gap: '1rem', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', alignItems: 'start' } as const;
  return (
    <div className="ck-apilado" style={{ paddingTop: '1rem' }}>
      <section className="ck-card" style={caja}>
        <div className="ck-apilado" style={{ gap: '.6rem' }}><h3 className="ck-lbl">Botones</h3>
          <BotonAvance icono="save" onClick={() => new Promise((ok) => setTimeout(ok, 1200))}>Guardar cambios</BotonAvance>
          <BotonMantener onConfirmar={() => toast('ok', 'Certificado anulado (demostración)')}>Mantén para anular</BotonMantener>
          <div style={{ display: 'flex', gap: '.4rem' }}><Boton icono="eye">Ver</Boton><Boton icono="pencil">Editar</Boton><Boton icono="file-text">PDF</Boton></div>
          <Boton variante="soft" icono="smartphone" onClick={() => setHoja(true)}>Abrir hoja (en el celular sube desde abajo)</Boton></div>
        <div className="ck-apilado" style={{ gap: '.8rem' }}><h3 className="ck-lbl">Sello de validación</h3>
          <div style={{ minHeight: 70, display: 'grid', placeItems: 'center' }}>{sello > 0 && <SelloValidado key={sello} detalle="22/11/2026 · Carlos" />}</div>
          <Boton icono="stamp" onClick={() => setSello((s) => s + 1)}>Validar</Boton>
          <div style={{ display: 'flex', gap: '.8rem', flexWrap: 'wrap', alignItems: 'center' }}><InsigniaVerificado>Documento verificado</InsigniaVerificado><IndicadorVivo>En vivo · ahora</IndicadorVivo></div></div>
        <div className="ck-apilado" style={{ gap: '.8rem' }}><h3 className="ck-lbl">Avance</h3>
          <FlujoPaciente pasos={['Recepción', 'Triaje', 'Consulta', 'Caja']} actual={paso} />
          <Boton onClick={() => setPaso((p) => (p + 1) % 5)}>Avanzar paciente</Boton>
          <BarraViva valor={pct} texto={`Subiendo ${Math.round(pct / 12.5)} de 8 imágenes`} listo="Listo: 8 imágenes subidas" /></div>
      </section>
      <section className="ck-card" style={caja}>
        <CampoValidado id="kit-ced" etiqueta="Cédula" valor={ced} onCambio={setCed} regla={validar.cedula} mascara={mascCed} modo="numeric" placeholder="000-0000000-0" />
        <CampoValidado id="kit-correo" etiqueta="Correo" valor={correo} onCambio={setCorreo} regla={validar.correo} modo="email" placeholder="nombre@correo.com" />
        <div className="ck-field"><label className="ck-label" htmlFor="kit-clave">Contraseña nueva</label>
          <input id="kit-clave" type="password" className="ck-input" value={clave} onChange={(e) => setClave(e.target.value)} /><FuerzaClave clave={clave} /></div>
      </section>
      <Modal abierto={hoja} onCerrar={() => setHoja(false)} titulo="Cita 10:30 · Ana Pérez" icono="calendar" pie={<Boton variante="primary" onClick={() => setHoja(false)}>Listo</Boton>}>
        <p style={{ margin: 0 }}>En el celular esta ventana sube desde abajo: arrástrala hacia abajo desde la cabecera para cerrarla.</p>
      </Modal>
    </div>
  );
}
