import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ESTADOS_CIVILES, type ExpedienteHc, type OpcionesHc } from '@ecovita/shared';
import { Boton, Icono, fecha, toast } from '@/kit';
import { enviar } from '../api';
import { CabezaPane, errorDe, nombreDe, sexoTxt } from '../util';
import '@/kit/estilos/modulos/historia.css';

/** Datos generales del expediente: identificación (se edita en Pacientes), datos clínicos y seguro, emergencia y observaciones. */
const CAMPOS = ['tipo_sangre', 'estado_civil', 'ocupacion', 'nivel_educativo', 'religion', 'medico_ref_id', 'seguro_medico', 'numero_poliza', 'contacto_nombre',
  'contacto_telefono', 'contacto_parentesco', 'acompanante', 'observaciones'] as const;
type K = (typeof CAMPOS)[number];

export function TabGenerales({ d, op }: { d: ExpedienteHc; op: OpcionesHc | undefined }) {
  const ed = d.puede.editar, hc = d.hc, pac = d.paciente;
  const ini = () => Object.fromEntries(CAMPOS.map((k) => [k, hc[k] == null ? '' : String(hc[k])])) as Record<K, string>;
  const [v, setV] = useState(ini);
  const [sucio, setSucio] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { setV(ini()); setSucio(false); }, [d]); // eslint-disable-line react-hooks/exhaustive-deps
  const p = (k: K) => ({ id: `hcG-${k}`, value: v[k], disabled: !ed, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => { setV((o) => ({ ...o, [k]: e.target.value })); setSucio(true); } });
  const inp = (k: K, l: string, max: number, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    <div className="ck-field"><label className="ck-label" htmlFor={`hcG-${k}`}>{l}</label><input className="ck-input" maxLength={max} {...extra} {...p(k)} /></div>;
  const guardar = async () => {
    setOcupado(true);
    try { const r = await enviar('guardar_generales', { hc_id: hc.id, ...v }); toast('ok', r.msg ?? 'Datos generales guardados.'); setSucio(false); }
    catch (e) { toast('error', errorDe(e)); } finally { setOcupado(false); }
  };
  const kv = (l: string, x: React.ReactNode, ancho = false) => <div className={`ck-kv${ancho ? ' ck-kv--wide' : ''}`}><span>{l}</span><b>{x || '—'}</b></div>;
  return (
    <>
      <CabezaPane ico="id-card" titulo="Datos generales" sub="Datos clínicos y administrativos del expediente. Los datos personales se editan en Pacientes."
        cta={ed && <>{sucio && <span className="hc-dirty"><Icono n="circle-dot" /> Sin guardar</span>}<Boton variante="primary" tamano="sm" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></>} />
      <div className="hc-gen">
        <section className="hc-box">
          <h4><Icono n="user-round" /> Identificación <Link className="hc-a hc-box__a" to={`/pacientes/${pac.id}/editar`}><Icono n="pencil" /> Editar en Pacientes</Link></h4>
          <div className="ck-kvgrid">
            {kv('Nombre', nombreDe(pac))}{kv('Código', pac.codigo)}{kv('Documento', pac.cedula || pac.pasaporte)}
            {kv('Nacimiento', pac.fecha_nacimiento ? `${fecha(pac.fecha_nacimiento)} · ${pac.edad}` : '')}{kv('Sexo', sexoTxt(pac.sexo))}{kv('Nacionalidad', pac.nacionalidad)}
            {kv('Teléfono', [pac.telefono, pac.telefono2].filter(Boolean).join(' · '))}{kv('Correo', pac.email)}{kv('Dirección', pac.direccion, true)}
          </div>
        </section>
        <section className="hc-box">
          <h4><Icono n="stethoscope" /> Datos clínicos y seguro</h4>
          <div className="ck-grid">
            <div className="ck-field"><label className="ck-label" htmlFor="hcG-tipo_sangre">Grupo sanguíneo</label>
              <select className="ck-select" {...p('tipo_sangre')}>{(op?.sangre ?? ['Desconocido']).map((t) => <option key={t} value={t}>{t === 'Desconocido' ? 'No sabe / sin dato' : t}</option>)}</select></div>
            <div className="ck-field"><label className="ck-label" htmlFor="hcG-estado_civil">Estado civil</label>
              <select className="ck-select" {...p('estado_civil')}><option value="">Sin indicar</option>{Object.entries(ESTADOS_CIVILES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
            {inp('ocupacion', 'Ocupación', 100)}{inp('nivel_educativo', 'Nivel educativo', 60)}{inp('religion', 'Religión', 60)}
            <div className="ck-field"><label className="ck-label" htmlFor="hcG-medico_ref_id">Médico de cabecera</label>
              <select className="ck-select" {...p('medico_ref_id')}><option value="">Sin asignar</option>{(op?.medicos ?? []).map((m) => <option key={m.id} value={m.id}>{nombreDe(m)}</option>)}</select></div>
            {inp('seguro_medico', 'Aseguradora (ARS)', 100, { list: 'hcArsList' })}{inp('numero_poliza', 'N.º de afiliado / póliza', 60)}
          </div>
        </section>
        <section className="hc-box">
          <h4><Icono n="siren" /> Contacto de emergencia y acompañante</h4>
          <div className="ck-grid">{inp('contacto_nombre', 'Nombre', 120)}{inp('contacto_telefono', 'Teléfono', 30, { inputMode: 'tel' })}{inp('contacto_parentesco', 'Parentesco', 40, { list: 'hcParList' })}{inp('acompanante', 'Acompañante / responsable', 150)}</div>
        </section>
        <section className="hc-box">
          <h4><Icono n="sticky-note" /> Observaciones</h4>
          <textarea className="ck-textarea" rows={4} maxLength={5000} aria-label="Observaciones" {...p('observaciones')} />
        </section>
      </div>
    </>
  );
}
