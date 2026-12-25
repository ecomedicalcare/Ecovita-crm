import type { ReactNode } from 'react';
import { ESTADOS_CIVILES, NACIONALIDADES, TIPOS_SANGRE, cedulaValida, type CampoLeido, type LecturaDoc } from '@ecovita/shared';
import { Campo, Icono, Seleccion } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { cn } from '@/lib/utils';
import { mascaraCedula, mascaraTel, type Form } from '../util';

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
/** Campo leído con duda: borde y fondo ámbar hasta que la persona lo toca. */
const DUDOSO = 'border-aviso bg-aviso/10';
const Verifica = () => <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-aviso/15 px-1.5 text-2xs font-extrabold text-aviso-texto"><Icono n="triangle-alert" /> Verifica</span>;
const hoy = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export function PasoDatos({ f, poner, lectura, dudosos, conEmpresa, aviso }: Props) {
  const duda = (k: CampoLeido) => dudosos.includes(k);
  const etq = (label: string, d: boolean) => <>{label}{d && <Verifica />}</>;
  const campo = (k: keyof Form & string, label: string, o: { tipo?: string; max?: number; ph?: string; masc?: (v: string) => string; req?: boolean; ancho?: boolean; lista?: string; ayuda?: ReactNode; maxF?: string; modo?: 'numeric' | 'email' | 'tel' } = {}) => {
    const d = duda(k as CampoLeido);
    return (
      <Campo key={k} etiqueta={etq(label, d)} obligatorio={o.req} ayuda={o.ayuda} type={o.tipo ?? 'text'} maxLength={o.max} placeholder={o.ph} value={String(f[k] ?? '')} list={o.lista}
        max={o.maxF} inputMode={o.modo} aria-invalid={d || undefined} className={o.ancho ? 'col-span-full' : undefined} claseEntrada={d ? DUDOSO : undefined}
        onChange={(e) => poner(k, (o.masc ? o.masc(e.target.value) : e.target.value) as never)} />
    );
  };
  const ok = f.docTipo === 'cedula' ? cedulaValida(f.cedula) : null;
  const lista = (k: 'tipoSangre' | 'estadoCivil' | 'sexo', label: string, ops: [string, string][]) => (
    <Seleccion etiqueta={etq(label, duda(k))} valor={f[k]} onCambiar={(v) => poner(k, v as never)} opciones={ops.map(([v, t]) => ({ valor: v, etiqueta: t }))} />
  );
  return (
    <div className="flex flex-col gap-4 animable:animate-pac-sube">
      {lectura ? (
        <Aviso tono={lectura.dudosos.length || lectura.avisos.length ? 'aviso' : 'ok'} icono={lectura.dudosos.length ? 'triangle-alert' : 'badge-check'}
          titulo={`Datos leídos ${FUENTE[lectura.fuente]}.`}>
          {lectura.dudosos.length ? 'Revisa lo marcado con «Verifica» antes de registrar.' : 'Compáralos con el documento antes de registrar.'}
          {!!lectura.avisos.length && <ul className="m-0 mt-1 pl-4">{lectura.avisos.map((a) => <li key={a}>{a}</li>)}</ul>}
        </Aviso>
      ) : (
        <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground"><Icono n="keyboard" /> Escribe los datos tal como aparecen en el documento. Solo el nombre y el apellido son obligatorios.</p>
      )}
      <div className="grid grid-cols-2 gap-4 max-sm:grid-cols-1">
        {f.docTipo === 'pasaporte'
          ? campo('pasaporte', 'Pasaporte', { max: 20, ph: 'Número del pasaporte' })
          : campo('cedula', 'Cédula', { max: 20, ph: '000-0000000-0', masc: mascaraCedula, modo: 'numeric',
              ayuda: ok !== null && <span className={cn('font-bold', ok ? 'text-ok-texto' : 'text-aviso-texto')}>{ok ? '✓ Cédula válida' : 'El dígito final no cuadra: revisa los números'}</span> })}
        {f.docTipo === 'pasaporte' && !!lectura?.datos.cedula && campo('cedula', 'Cédula (del pasaporte)', { max: 20, ph: '000-0000000-0', masc: mascaraCedula, modo: 'numeric' })}
        {lista('sexo', 'Sexo', [['F', 'Femenino'], ['M', 'Masculino'], ['Otro', 'Otro']])}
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
