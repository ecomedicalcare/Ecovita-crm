import { CajaBusqueda } from '@/kit';
import { lazy, Suspense, useState } from 'react';
import { NACIONALIDADES, type LecturaDoc } from '@ecovita/shared';
import { Autocompletar, Boton, BotonIcono, Icono, useAngosto } from '@/kit';
import { Seleccion, Campo } from '@/components/ecognia/Campos';
import { Fecha } from '@/components/ecognia/CamposTiempo';
import { NotaCampo, SeccionPanel } from '@/components/ecognia/Bloques';
import { pacientes, type PacienteCita } from '../api';
import { AvisoDup } from './AvisoDup';
import { cedulaValida } from '@ecovita/shared';
import type { ErrorCampo, FormCita, Poner } from './estado';

// ag-1b: el lector de Pacientes (cámara + OCR) solo se descarga al abrirlo
const ModalLector = lazy(() => import('../../pacientes/lector/ModalLector').then((m) => ({ default: m.ModalLector })));

/**
 * Paciente de la cita: buscarlo en Pacientes o escribir uno nuevo (su ficha nace al cobrar la cita), leer la cédula con la
 * cámara, aviso de duplicados y «Más datos» plegados. Campos del kit (Carlos, 2-dic-2026).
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
}: {
  f: FormCita;
  poner: Poner;
  elegir: (p: PacienteCita | null) => void;
  para?: ErrorCampo;
}) {
  const [lector, setLector] = useState(false);
  const [mas, setMas] = useState(false);
  const angosto = useAngosto();
  const leido = (l: LecturaDoc) => {
    const d = l.datos;
    (['nombre', 'apellido', 'nacionalidad', 'direccion'] as const).forEach((k) => d[k] && poner(k, d[k]!));
    if (d.cedula || d.pasaporte) poner('cedula_pasaporte', (d.cedula || d.pasaporte)!);
    if (d.fechaNacimiento) poner('fecha_nacimiento', d.fechaNacimiento);
    if (d.sexo) poner('sexo', d.sexo);
  };
  // Cédula válida y sin nacionalidad: se sugiere «Dominicana» (se puede cambiar)
  const alSalirDoc = () => {
    const d = f.cedula_pasaporte.replace(/[\s.-]/g, '');
    if (!/^\d{11}$/.test(d)) return;
    poner('cedula_pasaporte', `${d.slice(0, 3)}-${d.slice(3, 10)}-${d.slice(10)}`);
    if (!f.nacionalidad) poner('nacionalidad', 'Dominicana');
  };
  const v = (k: CampoPac) => {
    const e = para?.(k);
    return {
      value: f[k],
      onChange: (x: { target: { value: string } }) => {
        poner(k, x.target.value);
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
      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
        <Campo
          etiqueta="Nombre"
          obligatorio
          maxLength={100}
          readOnly={!!f.paciente_id}
          autoComplete="off"
          {...v('nombre')}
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
          {...v('telefono')}
        />
        <div className="flex min-w-0 flex-col gap-1.5">
          <Campo
            etiqueta="Cédula o pasaporte"
            maxLength={20}
            {...v('cedula_pasaporte')}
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
      </div>
      <AvisoDup f={f} elegir={elegir} />
      <button
        type="button"
        aria-expanded={mas}
        onClick={() => setMas((x) => !x)}
        className="inline-flex cursor-pointer items-center gap-1 self-start rounded-md text-xs font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary pointer-coarse:min-h-10"
      >
        <Icono n={mas ? 'minus' : 'plus'} className="size-3.5" />
        {mas ? 'Menos datos' : 'Sexo, nacionalidad y dirección'}
      </button>
      {mas && (
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
          <Seleccion
            etiqueta="Sexo"
            opciones={SEXOS}
            valor={f.sexo || 'nd'}
            onCambiar={(x) => poner('sexo', x === 'nd' ? '' : x)}
          />
          <Campo etiqueta="Nacionalidad" maxLength={60} list="agC-nacs" {...v('nacionalidad')} />
          <Campo etiqueta="Dirección" maxLength={255} {...v('direccion')} />
          <datalist id="agC-nacs">
            {NACIONALIDADES.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </div>
      )}
      {lector && (
        <Suspense fallback={null}>
          <ModalLector abierto tipoInicial="cedula" onCerrar={() => setLector(false)} onLeido={leido} />
        </Suspense>
      )}
    </SeccionPanel>
  );
}
