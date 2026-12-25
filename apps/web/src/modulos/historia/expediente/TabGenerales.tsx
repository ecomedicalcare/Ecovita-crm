import { useEffect, useState } from 'react';
import { ESTADOS_CIVILES, type ExpedienteHc, type OpcionesHc } from '@ecovita/shared';
import { Boton, BotonEnlace, Icono, fecha, toast } from '@/kit';
import { Campo, CampoArea, Seleccion } from '@/components/ecognia/Campos';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { CAJA, REJILLA, ROTULO, TITULO_CAJA } from '../clases';
import { enviar } from '../api';
import { CabezaPane, errorDe, nombreDe, sexoTxt } from '../util';

/** Datos generales del expediente: identificación (se edita en Pacientes), datos clínicos y seguro, emergencia y observaciones. */
const CAMPOS = ['tipo_sangre', 'estado_civil', 'ocupacion', 'nivel_educativo', 'religion', 'medico_ref_id', 'seguro_medico', 'numero_poliza', 'contacto_nombre',
  'contacto_telefono', 'contacto_parentesco', 'acompanante', 'observaciones'] as const;
type K = (typeof CAMPOS)[number];

export function TabGenerales({ d, op, onSucio }: { d: ExpedienteHc; op: OpcionesHc | undefined; onSucio?: (s: boolean) => void }) {
  const ed = d.puede.editar, hc = d.hc, pac = d.paciente;
  const ini = () => Object.fromEntries(CAMPOS.map((k) => [k, hc[k] == null ? '' : String(hc[k])])) as Record<K, string>;
  const [v, setV] = useState(ini);
  const [sucio, setSucio] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  // El expediente pregunta antes de salir con cambios sin guardar (un solo aviso para todas las pestañas)
  useEffect(() => onSucio?.(sucio), [sucio, onSucio]);
  useEffect(() => { setV(ini()); setSucio(false); }, [d]); // eslint-disable-line react-hooks/exhaustive-deps
  const cambiar = (k: K, x: string) => { setV((o) => ({ ...o, [k]: x })); setSucio(true); };
  const p = (k: K) => ({ value: v[k], disabled: !ed, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => cambiar(k, e.target.value) });
  const lista = (k: K) => ({ valor: v[k], deshabilitada: !ed, onCambiar: (x: string) => cambiar(k, x) });
  const inp = (k: K, l: string, max: number, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => <Campo etiqueta={l} maxLength={max} {...extra} {...p(k)} />;
  const guardar = async () => {
    setOcupado(true);
    try { const r = await enviar('guardar_generales', { hc_id: hc.id, ...v }); toast('ok', r.msg ?? 'Datos generales guardados.'); setSucio(false); }
    catch (e) { toast('error', errorDe(e)); } finally { setOcupado(false); }
  };
  const kv = (l: string, x: React.ReactNode, ancho = false) => <div className={cn('flex min-w-0 flex-col gap-0.5', ancho && 'col-span-full')}><dt className={ROTULO}>{l}</dt><dd className="m-0 text-sm font-bold wrap-anywhere">{x || '—'}</dd></div>;
  return (
    <>
      <CabezaPane ico="id-card" titulo="Datos generales" sub="Datos clínicos y administrativos del expediente. Los datos personales se editan en Pacientes."
        cta={ed && <>{sucio && <Insignia tono="aviso" icono="circle-dot">Sin guardar</Insignia>}<Boton variante={sucio ? 'primary' : 'soft'} tamano="sm" icono="save" ocupado={ocupado} disabled={!sucio} onClick={() => void guardar()}>Guardar</Boton></>} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className={CAJA}>
          <h4 className={TITULO_CAJA}><Icono n="user-round" /> Identificación <BotonEnlace variante="ghost" tamano="sm" icono="pencil" className="ml-auto tracking-normal normal-case" href={`/pacientes/${pac.id}/editar`}>Editar en Pacientes</BotonEnlace></h4>
          <dl className="m-0 grid grid-cols-2 gap-4 xl:grid-cols-3 xxs:grid-cols-1">
            {kv('Nombre', nombreDe(pac))}{kv('Código', pac.codigo)}{kv('Documento', pac.cedula || pac.pasaporte)}
            {kv('Nacimiento', pac.fecha_nacimiento ? `${fecha(pac.fecha_nacimiento)} · ${pac.edad}` : '')}{kv('Sexo', sexoTxt(pac.sexo))}{kv('Nacionalidad', pac.nacionalidad)}
            {kv('Teléfono', [pac.telefono, pac.telefono2].filter(Boolean).join(' · '))}{kv('Correo', pac.email)}{kv('Dirección', pac.direccion, true)}
          </dl>
        </section>
        <section className={CAJA}>
          <h4 className={TITULO_CAJA}><Icono n="stethoscope" /> Datos clínicos y seguro</h4>
          <div className={REJILLA}>
            <Seleccion etiqueta="Grupo sanguíneo" {...lista('tipo_sangre')} opciones={(op?.sangre ?? ['Desconocido']).map((t) => ({ valor: t, etiqueta: t === 'Desconocido' ? 'No sabe o sin dato' : t }))} />
            <Seleccion etiqueta="Estado civil" {...lista('estado_civil')} opciones={[{ valor: '', etiqueta: 'Sin indicar' }, ...Object.entries(ESTADOS_CIVILES).map(([k, l]) => ({ valor: k, etiqueta: l }))]} />
            {inp('ocupacion', 'Ocupación', 100)}{inp('nivel_educativo', 'Nivel educativo', 60)}{inp('religion', 'Religión', 60)}
            <Seleccion etiqueta="Médico de cabecera" {...lista('medico_ref_id')} opciones={[{ valor: '', etiqueta: 'Sin asignar' }, ...(op?.medicos ?? []).map((m) => ({ valor: String(m.id), etiqueta: nombreDe(m) }))]} />
            {inp('seguro_medico', 'Aseguradora (ARS)', 100, { list: 'hcArsList' })}{inp('numero_poliza', 'N.º de afiliado o póliza', 60)}
          </div>
        </section>
        <section className={CAJA}>
          <h4 className={TITULO_CAJA}><Icono n="siren" /> Contacto de emergencia y acompañante</h4>
          <div className={REJILLA}>{inp('contacto_nombre', 'Nombre', 120)}{inp('contacto_telefono', 'Teléfono', 30, { inputMode: 'tel' })}{inp('contacto_parentesco', 'Parentesco', 40, { list: 'hcParList' })}{inp('acompanante', 'Acompañante o responsable', 150)}</div>
        </section>
        <section className={CAJA}>
          <h4 className={TITULO_CAJA}><Icono n="sticky-note" /> Observaciones</h4>
          <CampoArea aria-label="Observaciones" rows={4} maxLength={5000} contador="cerca" {...p('observaciones')} />
        </section>
      </div>
    </>
  );
}
