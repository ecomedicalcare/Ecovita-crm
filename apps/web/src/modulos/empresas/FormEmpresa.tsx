import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react';
import { empresaSchema, type EntradaEmpresa } from '@ecovita/shared';
import { Apilado, Boton, Campo, CampoArea, Modal, toast } from '@/kit';
import * as api from './api';
import { CAMPOS, ERROR, GRUPO } from './clases';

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
  const [errs, setErrs] = useState<Partial<Record<keyof EntradaEmpresa, string>>>({});
  useEffect(() => {
    if (!abierto) return;
    setError(''); setErrs({});
    if (!id) return setF(VACIO);
    setCargando(true);
    api.datos(id).then((d) => setF({ ...VACIO, ...d, cantidad_empleados: d.cantidad_empleados ?? '' }))
      .catch((e: Error) => { toast('error', e.message); onCerrar(); }).finally(() => setCargando(false));
  }, [abierto, id]); // eslint-disable-line react-hooks/exhaustive-deps
  const poner = (k: keyof EntradaEmpresa, v: string) => { setF((a) => ({ ...a, [k]: v })); if (errs[k]) setErrs((e) => ({ ...e, [k]: '' })); };
  /** Errores de cada campo según el esquema compartido (los mismos que revisa la API). */
  const errores = (x: EntradaEmpresa) => {
    const r = empresaSchema.safeParse(x), m: Partial<Record<keyof EntradaEmpresa, string>> = {};
    if (!r.success) for (const i of r.error.issues) { const k = i.path[0] as keyof EntradaEmpresa; if (k && !m[k]) m[k] = i.message; }
    return m;
  };
  // M3: el error de un campo sale al salir de él, no mientras se escribe
  const revisar = (k: keyof EntradaEmpresa) => setErrs((e) => ({ ...e, [k]: errores(f)[k] ?? '' }));
  const guardar = async () => {
    const m = errores(f);
    if (Object.values(m).some(Boolean)) {
      setErrs(m); setError('Revisa los campos marcados.');
      document.querySelector<HTMLElement>('#formEmpresa [aria-invalid="true"]')?.focus();
      return;
    }
    setOcupado(true); setError('');
    try {
      const x = id ? await api.editar(id, f) : await api.crear(f);
      toast('ok', x.mensaje); api.refrescar(); onGuardado(x.id);
    } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  };
  const campo = (k: keyof EntradaEmpresa, label: string, o: { ph?: string; max?: number; tipo?: string; ancho?: boolean; lista?: string; req?: boolean; modo?: 'numeric' | 'email' | 'tel'; auto?: string } = {}) => (
    <Campo className={o.ancho ? 'sm:col-span-2' : undefined} etiqueta={label} obligatorio={o.req} error={errs[k] || undefined} type={o.tipo ?? 'text'} value={String(f[k] ?? '')}
      maxLength={o.max} placeholder={o.ph} list={o.lista} inputMode={o.modo} autoComplete={o.auto ?? 'off'} min={o.tipo === 'number' ? 0 : undefined}
      onChange={(e) => poner(k, e.target.value)} onBlur={() => revisar(k)} />
  );
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} tamano="lg" icono={id ? 'pencil' : 'building-2'} titulo={id ? 'Editar empresa' : 'Nueva empresa'}
      subtitulo="Los correos reciben los reportes y evaluaciones; el de RR. HH. también llena la sección Empresa de la evaluación."
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} disabled={cargando} onClick={() => void guardar()}>{id ? 'Guardar cambios' : 'Registrar empresa'}</Boton></>}>
      <Apilado como="form" id="formEmpresa" aria-busy={cargando} noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); void guardar(); }}
        onKeyDown={(e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') (e.preventDefault(), void guardar()); }}>
        <fieldset className={GRUPO}><legend>Datos generales</legend>
          <div className={CAMPOS}>
            {campo('nombre', 'Nombre o razón social', { max: 150, req: true, ancho: true, auto: 'organization' })}
            {campo('rnc', 'RNC', { max: 20, ph: '9 u 11 dígitos', modo: 'numeric' })}
            {campo('nombre_comercial', 'Nombre comercial', { max: 150, ph: 'Opcional' })}
            {campo('sector', 'Sector o rubro', { max: 100, lista: 'empSectores', ph: 'Construcción, salud…' })}
            {campo('cantidad_empleados', 'Cantidad de empleados', { tipo: 'number', ph: 'Para calcular la cobertura', modo: 'numeric' })}
          </div>
          <datalist id="empSectores">{sectores.map((s) => <option key={s} value={s} />)}</datalist>
        </fieldset>
        <fieldset className={GRUPO}><legend>Contacto de la empresa</legend>
          <div className={CAMPOS}>
            {campo('telefono', 'Teléfono de la empresa', { tipo: 'tel', max: 30, ph: '809-000-0000', modo: 'tel', auto: 'tel' })}
            {campo('email', 'Correo de la empresa', { max: 250, ph: 'correo@empresa.com (varios: separa con coma)', modo: 'email', auto: 'email' })}
          </div>
        </fieldset>
        <fieldset className={GRUPO}><legend>Recursos Humanos</legend>
          <div className={CAMPOS}>
            {campo('contacto_nombre', 'Persona de contacto', { max: 150, auto: 'name' })}
            {campo('contacto_cargo', 'Cargo', { max: 100, ph: 'Encargada de RR. HH.…', auto: 'organization-title' })}
            {campo('contacto_email', 'Correo de RR. HH.', { max: 250, ph: 'rrhh@empresa.com', modo: 'email', auto: 'email' })}
            {campo('contacto_telefono', 'Teléfono del contacto', { tipo: 'tel', max: 40, modo: 'tel', auto: 'tel' })}
          </div>
        </fieldset>
        <div className={CAMPOS}>
          {campo('direccion', 'Dirección', { max: 255, ancho: true, auto: 'street-address' })}
          <CampoArea className="sm:col-span-2" etiqueta="Notas" rows={3} maxLength={2000} contador="cerca" value={f.notas ?? ''} placeholder="Acuerdos, jornadas, lo que el equipo deba saber…" onChange={(e) => poner('notas', e.target.value)} />
        </div>
        {error && <p className={ERROR} role="alert">{error}</p>}
      </Apilado>
    </Modal>
  );
}
