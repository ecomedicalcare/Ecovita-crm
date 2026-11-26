import { useEffect, useState } from 'react';
import { empresaSchema, type EntradaEmpresa } from '@ecovita/shared';
import { Boton, Modal, toast } from '@/kit';
import * as api from './api';
import '@/kit/estilos/modulos/empresas.css';

/**
 * «Nueva empresa» / «Editar empresa» (modal del CRM, RONDA 12 y 29): datos generales, contacto de la empresa y de Recursos
 * Humanos, dirección y notas. Valida los correos (varios separados por coma) y el RNC; el aviso de RNC repetido llega del
 * servidor. Ctrl + Enter guarda.
 */
const VACIO: EntradaEmpresa = { nombre: '', nombre_comercial: '', rnc: '', sector: '', cantidad_empleados: '', telefono: '', email: '', contacto_nombre: '',
  contacto_cargo: '', contacto_email: '', contacto_telefono: '', direccion: '', notas: '' };

export function FormEmpresa({ abierto, id, sectores, onCerrar, onGuardado }: {
  abierto: boolean; id: number; sectores: string[]; onCerrar: () => void; onGuardado: (id: number) => void;
}) {
  const [f, setF] = useState<EntradaEmpresa>(VACIO);
  const [cargando, setCargando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!abierto) return;
    setError('');
    if (!id) return setF(VACIO);
    setCargando(true);
    api.datos(id).then((d) => setF({ ...VACIO, ...d, cantidad_empleados: d.cantidad_empleados ?? '' }))
      .catch((e: Error) => { toast('error', e.message); onCerrar(); }).finally(() => setCargando(false));
  }, [abierto, id]); // eslint-disable-line react-hooks/exhaustive-deps
  const poner = (k: keyof EntradaEmpresa, v: string) => setF((a) => ({ ...a, [k]: v }));
  const guardar = async () => {
    const r = empresaSchema.safeParse(f);
    if (!r.success) return setError(r.error.issues[0]?.message ?? 'Revisa los datos.');
    setOcupado(true); setError('');
    try {
      const x = id ? await api.editar(id, f) : await api.crear(f);
      toast('ok', x.mensaje); api.refrescar(); onGuardado(x.id);
    } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  };
  const campo = (k: keyof EntradaEmpresa, label: string, o: { ph?: string; max?: number; tipo?: string; ancho?: boolean; lista?: string; req?: boolean; modo?: 'numeric' | 'email' | 'tel' } = {}) => (
    <label className={`ck-field${o.ancho ? ' ck-span-all' : ''}`}>
      <span className="ck-label">{label}{o.req && <em className="eco-pac-req"> *</em>}</span>
      <input className="ck-input" type={o.tipo ?? 'text'} value={String(f[k] ?? '')} maxLength={o.max} placeholder={o.ph} list={o.lista} inputMode={o.modo}
        min={o.tipo === 'number' ? 0 : undefined} onChange={(e) => poner(k, e.target.value)} />
    </label>
  );
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} tamano="lg" icono={id ? 'pencil' : 'building-2'} titulo={id ? 'Editar empresa' : 'Nueva empresa'}
      subtitulo="Los correos reciben los reportes y evaluaciones; el de RR. HH. también llena la sección Empresa de la evaluación."
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} disabled={cargando} onClick={() => void guardar()}>{id ? 'Guardar cambios' : 'Registrar empresa'}</Boton></>}>
      <form className="emp-form ck-apilado" aria-busy={cargando} noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}
        onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') (e.preventDefault(), void guardar()); }}>
        <fieldset className="emp-form__grupo"><legend>Datos generales</legend>
          <div className="emp-form__grid">
            {campo('nombre', 'Nombre / razón social', { max: 150, req: true, ancho: true })}
            {campo('rnc', 'RNC', { max: 20, ph: '9 u 11 dígitos', modo: 'numeric' })}
            {campo('nombre_comercial', 'Nombre comercial', { max: 150, ph: 'Opcional' })}
            {campo('sector', 'Sector / rubro', { max: 100, lista: 'empSectores', ph: 'Construcción, salud…' })}
            {campo('cantidad_empleados', 'Cantidad de empleados', { tipo: 'number', ph: 'Para calcular la cobertura', modo: 'numeric' })}
          </div>
          <datalist id="empSectores">{sectores.map((s) => <option key={s} value={s} />)}</datalist>
        </fieldset>
        <fieldset className="emp-form__grupo"><legend>Contacto de la empresa</legend>
          <div className="emp-form__grid">
            {campo('telefono', 'Teléfono de la empresa', { tipo: 'tel', max: 30, ph: '809-000-0000', modo: 'tel' })}
            {campo('email', 'Correo de la empresa', { max: 250, ph: 'correo@empresa.com (varios: separa con coma)', modo: 'email' })}
          </div>
        </fieldset>
        <fieldset className="emp-form__grupo"><legend>Recursos Humanos</legend>
          <div className="emp-form__grid">
            {campo('contacto_nombre', 'Persona de contacto', { max: 150 })}
            {campo('contacto_cargo', 'Cargo', { max: 100, ph: 'Encargada de RR. HH.…' })}
            {campo('contacto_email', 'Correo de RR. HH.', { max: 250, ph: 'rrhh@empresa.com', modo: 'email' })}
            {campo('contacto_telefono', 'Teléfono del contacto', { tipo: 'tel', max: 40, modo: 'tel' })}
          </div>
        </fieldset>
        <div className="emp-form__grid">
          {campo('direccion', 'Dirección', { max: 255, ancho: true })}
          <label className="ck-field ck-span-all"><span className="ck-label">Notas</span>
            <textarea className="ck-textarea" rows={3} maxLength={2000} value={f.notas ?? ''} placeholder="Acuerdos, jornadas, lo que el equipo deba saber…" onChange={(e) => poner('notas', e.target.value)} /></label>
        </div>
        {error && <p className="emp-err" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
