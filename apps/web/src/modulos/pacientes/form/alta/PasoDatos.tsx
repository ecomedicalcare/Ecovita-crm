import type { ReactNode } from 'react';
import { ESTADOS_CIVILES, NACIONALIDADES, TIPOS_SANGRE, cedulaValida, type CampoLeido, type LecturaDoc } from '@ecovita/shared';
import { Icono } from '@/kit';
import { mascaraCedula, mascaraTel, type Form } from '../util';
import '@/kit/estilos/modulos/pacientes-lector.css';

/**
 * Paso «Datos» (verificar): lo leído del documento llega prellenado y lo dudoso se resalta hasta que la persona lo toca.
 * Cédula, sexo, nombre, apellido, nacimiento, nacionalidad, teléfono, correo, cargo y área (si viene por una empresa),
 * dirección, tipo de sangre, estado civil y ocupación (estos tres se guardan en su historia clínica, que se crea al
 * registrar si se llena alguno). Siempre lo confirma una persona.
 */
interface Props {
  f: Form;
  poner: <K extends keyof Form>(k: K, v: Form[K]) => void;
  lectura: LecturaDoc | null;
  dudosos: CampoLeido[];
  conEmpresa: boolean;
  aviso: ReactNode;
}
const FUENTE: Record<LecturaDoc['fuente'], string> = { mrz: 'de la zona MRZ del pasaporte', barras: 'del código de barras', ocr: 'del texto del documento' };
const hoy = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export function PasoDatos({ f, poner, lectura, dudosos, conEmpresa, aviso }: Props) {
  const duda = (k: CampoLeido) => dudosos.includes(k);
  const campo = (k: keyof Form & string, label: string, o: { tipo?: string; max?: number; ph?: string; masc?: (v: string) => string; req?: boolean; ancho?: boolean; lista?: string; ayuda?: ReactNode; min?: string; maxF?: string; modo?: 'numeric' | 'email' | 'tel' } = {}) => {
    const d = duda(k as CampoLeido);
    return (
      <label className={`ck-field${o.ancho ? ' alta-datos__ancho' : ''}${d ? ' is-dudoso' : ''}`}>
        <span className="ck-label">{label}{o.req && <em className="eco-pac-req"> *</em>}{d && <span className="alta-dudoso"><Icono n="triangle-alert" /> Verifica</span>}</span>
        <input className="ck-input" type={o.tipo ?? 'text'} maxLength={o.max} placeholder={o.ph} value={String(f[k] ?? '')} list={o.lista}
          max={o.maxF} inputMode={o.modo} aria-invalid={d || undefined}
          onChange={(e) => poner(k, (o.masc ? o.masc(e.target.value) : e.target.value) as never)} />
        {o.ayuda}
      </label>
    );
  };
  const ok = f.docTipo === 'cedula' ? cedulaValida(f.cedula) : null;
  const lista = (k: 'tipoSangre' | 'estadoCivil', label: string, ops: [string, string][]) => (
    <label className={`ck-field${duda(k) ? ' is-dudoso' : ''}`}>
      <span className="ck-label">{label}{duda(k) && <span className="alta-dudoso"><Icono n="triangle-alert" /> Verifica</span>}</span>
      <select className="ck-select" value={f[k]} onChange={(e) => poner(k, e.target.value as never)}>{ops.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
    </label>
  );
  return (
    <div className={`alta-datos ck-apilado${lectura ? ' is-llega' : ''}`}>
      {lectura ? (
        <div className={`alta-leido${lectura.dudosos.length || lectura.avisos.length ? ' is-revisar' : ''}`} role="status">
          <Icono n={lectura.dudosos.length ? 'triangle-alert' : 'badge-check'} />
          <div>
            <b>Datos leídos {FUENTE[lectura.fuente]}.</b> {lectura.dudosos.length ? 'Revisa lo marcado con «Verifica» antes de registrar.' : 'Compáralos con el documento antes de registrar.'}
            {!!lectura.avisos.length && <ul>{lectura.avisos.map((a) => <li key={a}>{a}</li>)}</ul>}
          </div>
        </div>
      ) : (
        <p className="alta-nota"><Icono n="keyboard" /> Escribe los datos tal como aparecen en el documento. Solo el nombre y el apellido son obligatorios.</p>
      )}
      <div className="eco-pac-rap-grid">
        {f.docTipo === 'pasaporte'
          ? campo('pasaporte', 'Pasaporte', { max: 20, ph: 'Número del pasaporte' })
          : campo('cedula', 'Cédula', { max: 20, ph: '000-0000000-0', masc: mascaraCedula, modo: 'numeric',
              ayuda: ok !== null && <small className={`alta-hint${ok ? ' is-ok' : ' is-warn'}`}>{ok ? '✓ Cédula válida' : 'El dígito final no cuadra: revisa los números'}</small> })}
        {f.docTipo === 'pasaporte' && !!lectura?.datos.cedula && campo('cedula', 'Cédula (del pasaporte)', { max: 20, ph: '000-0000000-0', masc: mascaraCedula, modo: 'numeric' })}
        <label className={`ck-field${duda('sexo') ? ' is-dudoso' : ''}`}>
          <span className="ck-label">Sexo{duda('sexo') && <span className="alta-dudoso"><Icono n="triangle-alert" /> Verifica</span>}</span>
          <select className="ck-select" value={f.sexo} onChange={(e) => poner('sexo', e.target.value as Form['sexo'])}>
            <option value="F">Femenino</option><option value="M">Masculino</option><option value="Otro">Otro</option>
          </select>
        </label>
        {campo('nombre', 'Nombre', { max: 80, req: true })}
        {campo('apellido', 'Apellido', { max: 80, req: true })}
        {campo('fechaNacimiento', 'Fecha de nacimiento', { tipo: 'date', maxF: hoy() })}
        {campo('nacionalidad', 'Nacionalidad', { max: 60, lista: 'altaNacList', ph: 'Ej: Dominicana' })}
        {campo('telefono', 'Teléfono', { tipo: 'tel', max: 20, masc: mascaraTel, modo: 'tel', ph: 'Opcional' })}
        {campo('email', 'Correo electrónico', { tipo: 'email', max: 120, modo: 'email', ph: 'Opcional' })}
        {conEmpresa && campo('cargo', 'Cargo', { max: 100, ph: 'Ej: Operador de montacargas' })}
        {conEmpresa && campo('area', 'Área', { max: 100, ph: 'Ej: Almacén' })}
        {campo('direccion', 'Dirección', { max: 500, ph: 'Calle, sector, ciudad', ancho: true })}
        {lista('tipoSangre', 'Tipo de sangre', TIPOS_SANGRE.map((t) => [t, t === 'Desconocido' ? 'No sé' : t]))}
        {lista('estadoCivil', 'Estado civil', Object.entries(ESTADOS_CIVILES))}
        {campo('ocupacion', 'Ocupación', { max: 80, ph: 'Opcional' })}
      </div>
      <datalist id="altaNacList">{NACIONALIDADES.map((n) => <option key={n} value={n} />)}</datalist>
      {aviso}
    </div>
  );
}
