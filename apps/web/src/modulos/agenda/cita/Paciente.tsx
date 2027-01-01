import { CajaBusqueda } from '@/kit';
import { lazy, Suspense, useState } from 'react';
import { NACIONALIDADES, mascaraDocumento, mascaraTel, nacionalidadSegunSexo, sexoPorNombre, type LecturaDoc } from '@ecovita/shared';
import { Autocompletar, Boton, BotonIcono, useAngosto } from '@/kit';
import { Seleccion, Campo } from '@/components/ecognia/Campos';
import { Fecha } from '@/components/ecognia/CamposTiempo';
import { NotaCampo, SeccionPanel } from '@/components/ecognia/Bloques';
import { pacientes, type PacienteCita } from '../api';
import { AvisoDup } from './AvisoDup';
import { cedulaValida } from '@ecovita/shared';
import type { ErrorCampo, FormCita, Poner } from './estado';
import { cn } from '@/lib/utils';

// ag-1b: el lector de Pacientes (cámara + OCR) solo se descarga al abrirlo
const ModalLector = lazy(() => import('../../pacientes/lector/ModalLector').then((m) => ({ default: m.ModalLector })));

/**
 * Paciente de la cita: buscarlo en Pacientes o escribir uno nuevo (su ficha nace al cobrar la cita), leer la cédula con la
 * cámara y aviso de duplicados. Campos del kit (Carlos, 2-dic-2026).
 * Carlos, 30-dic-2026: la cédula y el teléfono llevan sus guiones mientras se escriben; el sexo se sugiere por el nombre
 * (solo si estaba vacío, y se dice para revisarlo); la nacionalidad sigue al sexo (Dominicana ↔ Dominicano). Sexo,
 * nacionalidad y dirección ya no van plegados: plegados nadie veía que se habían llenado solos.
 */
const pintarPac = (p: PacienteCita) => (
  <>
    <span className="avatar-pac" data-sexo={p.sexo ?? ''}>
      {`${p.nombre[0] ?? ''}${p.apellido[0] ?? ''}`.toUpperCase()}
    </span>
    <div className="min-w-0 flex-1">
      <b>
        {p.nombre} {p.apellido}
      </b>
      <small>
        {[p.codigo, p.documento, p.telefono].filter(Boolean).join(' · ')}
        {p.total_citas ? ` · ${p.total_citas} cita${p.total_citas === 1 ? '' : 's'}` : ''}
      </small>
    </div>
  </>
);

/** ag-1b: cédula con su dígito verificador (cedulaValida de shared, la misma regla de la API) o pasaporte; y la edad. */
function ChipDoc({ v }: { v: string }) {
  const d = v.replace(/[\s.-]/g, '');
  if (!d) return null;
  if (/^\d{11}$/.test(d))
    return cedulaValida(d) ? (
      <NotaCampo tono="ok">Cédula válida</NotaCampo>
    ) : (
      <NotaCampo tono="peligro">El dígito verificador no coincide: revisa la cédula</NotaCampo>
    );
  return /^[A-Za-z0-9]{5,20}$/.test(d) ? <NotaCampo tono="info">Pasaporte</NotaCampo> : null;
}
export const edad = (fn: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fn)) return '';
  const n = new Date(`${fn}T00:00:00`);
  const h = new Date();
  let y = h.getFullYear() - n.getFullYear();
  if (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())) y--;
  return y >= 0 && y < 130 ? `${y} año${y === 1 ? '' : 's'}` : '';
};
const SEXOS = [
  { valor: 'nd', etiqueta: 'Sin indicar' },
  { valor: 'F', etiqueta: 'Femenino' },
  { valor: 'M', etiqueta: 'Masculino' },
  { valor: 'Otro', etiqueta: 'Otro' },
];
type CampoPac = 'nombre' | 'apellido' | 'telefono' | 'email' | 'cedula_pasaporte' | 'direccion' | 'nacionalidad';

export function Paciente({
  f,
  poner,
  elegir,
  para,
  lateral,
}: {
  /** En el panel de al lado: dos columnas, que tres no caben */
  lateral?: boolean;
  f: FormCita;
  poner: Poner;
  elegir: (p: PacienteCita | null) => void;
  para?: ErrorCampo;
}) {
  const [lector, setLector] = useState(false);
  const [sugerido, setSugerido] = useState(false);
  const angosto = useAngosto();
  const leido = (l: LecturaDoc) => {
    const d = l.datos;
    (['nombre', 'apellido', 'direccion'] as const).forEach((k) => d[k] && poner(k, d[k]!));
    if (d.cedula || d.pasaporte) poner('cedula_pasaporte', mascaraDocumento((d.cedula || d.pasaporte)!));
    if (d.fechaNacimiento) poner('fecha_nacimiento', d.fechaNacimiento);
    if (d.sexo) (poner('sexo', d.sexo), setSugerido(false));
    if (d.nacionalidad) poner('nacionalidad', nacionalidadSegunSexo(d.nacionalidad, d.sexo || f.sexo));
  };
  // El sexo manda en la nacionalidad escrita: «Dominicana» pasa a «Dominicano» y al revés
  const ponerSexo = (x: string, porNombre = false) => {
    poner('sexo', x);
    setSugerido(porNombre);
    if (f.nacionalidad) poner('nacionalidad', nacionalidadSegunSexo(f.nacionalidad, x));
  };
  // Al salir del nombre, si el sexo está vacío: el que sugiere el nombre (María → Femenino), marcado para revisarlo
  const alSalirNombre = () => {
    if (f.paciente_id || (f.sexo && !sugerido)) return;
    const s = sexoPorNombre(f.nombre);
    if (s) ponerSexo(s, true);
  };
  // Cédula válida y sin nacionalidad: se sugiere «Dominicana» (se puede cambiar)
  const alSalirDoc = () => {
    const d = f.cedula_pasaporte.replace(/[\s.-]/g, '');
    // Un pasaporte de solo números (EE. UU., 9 dígitos) no lleva los guiones que la máscara le puso al escribir
    if (!/^\d{11}$/.test(d)) return void (/^[\d-]+$/.test(f.cedula_pasaporte) && d !== f.cedula_pasaporte && poner('cedula_pasaporte', d));
    poner('cedula_pasaporte', mascaraDocumento(d));
    if (!f.nacionalidad) poner('nacionalidad', nacionalidadSegunSexo('Dominicana', f.sexo));
  };
  const v = (k: CampoPac, mascara: (s: string) => string = (s) => s) => {
    const e = para?.(k);
    return {
      value: f[k],
      onChange: (x: { target: { value: string } }) => {
        poner(k, mascara(x.target.value));
        e?.onCambio();
      },
      error: e?.error,
      onBlur: e?.onSalir,
    };
  };
  const años = edad(f.fecha_nacimiento);
  return (
    <SeccionPanel
      titulo="Paciente"
      icono="user-round"
      extra={
        !f.paciente_id && (
          <Boton variante="ghost" tamano="sm" icono="scan-text" onClick={() => setLector(true)}>
            Leer cédula
          </Boton>
        )
      }
    >
      {f.paciente_id ? (
        <div className="flex min-w-0 items-center gap-3 rounded-lg border border-border bg-muted/50 px-3 py-2">
          <span className="grid size-9 flex-none place-items-center rounded-full bg-card text-sm font-semibold text-foreground shadow-xs">
            {`${f.nombre[0] ?? ''}${f.apellido[0] ?? ''}`.toUpperCase()}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <b className="truncate text-sm font-semibold">
              {f.nombre} {f.apellido}
            </b>
            <small className="truncate text-xs text-muted-foreground">
              {[f.cedula_pasaporte, f.telefono].filter(Boolean).join(' · ') || 'Ficha de paciente vinculada'}
            </small>
          </span>
          <BotonIcono icono="x" etiqueta="Quitar el paciente vinculado" onClick={() => elegir(null)} />
        </div>
      ) : (
        <CajaBusqueda>
          <Autocompletar<PacienteCita>
            type="search"
            placeholder={angosto ? 'Buscar paciente…' : 'Buscar paciente por nombre, cédula, código o teléfono…'}
            aria-label="Buscar paciente por nombre, cédula, código o teléfono"
            buscar={pacientes}
            pintar={pintarPac}
            elegir={elegir}
            vacio={() => 'No está registrado: escribe sus datos abajo (su ficha se crea al cobrar la cita).'}
          />
        </CajaBusqueda>
      )}
      <div className={cn('grid gap-4 sm:grid-cols-2', !lateral && 'md:grid-cols-3')}>
        <Campo
          etiqueta="Nombre"
          obligatorio
          maxLength={100}
          readOnly={!!f.paciente_id}
          autoComplete="off"
          {...v('nombre')}
          onBlur={() => {
            alSalirNombre();
            para?.('nombre').onSalir();
          }}
        />
        <Campo
          etiqueta="Apellido"
          obligatorio
          maxLength={150}
          readOnly={!!f.paciente_id}
          autoComplete="off"
          {...v('apellido')}
        />
        <Campo
          etiqueta="Teléfono"
          obligatorio
          maxLength={20}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="809-000-0000"
          {...v('telefono', mascaraTel)}
        />
        <div className="flex min-w-0 flex-col gap-1.5">
          <Campo
            etiqueta="Cédula o pasaporte"
            maxLength={20}
            placeholder="000-0000000-0 o pasaporte"
            autoComplete="off"
            {...v('cedula_pasaporte', mascaraDocumento)}
            onBlur={() => {
              alSalirDoc();
              para?.('cedula_pasaporte').onSalir();
            }}
          />
          {!para?.('cedula_pasaporte').error && <ChipDoc v={f.cedula_pasaporte} />}
        </div>
        <Campo etiqueta="Correo" type="email" maxLength={160} placeholder="Opcional" {...v('email')} />
        <Fecha
          etiqueta={<>Nacimiento {años && <span className="font-medium text-muted-foreground">· {años}</span>}</>}
          nacimiento
          placeholder="Opcional"
          valor={f.fecha_nacimiento}
          onCambiar={(x) => poner('fecha_nacimiento', x)}
        />
        <div className="flex min-w-0 flex-col gap-1.5">
          <Seleccion etiqueta="Sexo" opciones={SEXOS} valor={f.sexo || 'nd'} onCambiar={(x) => ponerSexo(x === 'nd' ? '' : x)} />
          {sugerido && !f.paciente_id && <NotaCampo tono="info">Según el nombre: revísalo</NotaCampo>}
        </div>
        <Campo
          etiqueta="Nacionalidad"
          maxLength={60}
          list="agC-nacs"
          placeholder={nacionalidadSegunSexo('Dominicana', f.sexo)}
          {...v('nacionalidad')}
          onBlur={() => f.nacionalidad && poner('nacionalidad', nacionalidadSegunSexo(f.nacionalidad, f.sexo))}
        />
        <Campo etiqueta="Dirección" maxLength={255} placeholder="Opcional" {...v('direccion')} />
        <datalist id="agC-nacs">
          {NACIONALIDADES.map((n) => nacionalidadSegunSexo(n, f.sexo)).map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
      </div>
      <AvisoDup f={f} elegir={elegir} />
      {lector && (
        <Suspense fallback={null}>
          <ModalLector abierto tipoInicial="cedula" onCerrar={() => setLector(false)} onLeido={leido} />
        </Suspense>
      )}
    </SeccionPanel>
  );
}
