import type { EmpleadoNomFila } from '@ecovita/shared';
import { Autocompletar, BotonIcono } from '@/kit';
import { empleados } from '../api';

/** Elige un empleado activo por nombre, cédula o código (nom-2). Elegido, se ve su nombre con la opción de cambiarlo. */
export function ElegirEmpleado({ id, nombre, elegir, fijo, invalido, sinPropio, 'aria-invalid': ariaInvalido, 'aria-describedby': describe }: {
  id?: string; nombre: string; elegir: (e: { id: number; nombre: string } | null) => void; fijo?: boolean; invalido?: boolean;
  /** Los pone CampoControl cuando el campo tiene error (M3). */
  'aria-invalid'?: boolean; 'aria-describedby'?: string;
  /** hon-4c2b (BTN-006): no ofrece la ficha propia donde la API no la acepta (ausencias) */
  sinPropio?: boolean;
}) {
  if (nombre) return (
    <div className="flex min-h-12 min-w-0 items-center gap-2 rounded-md border border-border px-4">
      <b className="min-w-0 flex-1 break-words">{nombre}</b>
      {!fijo && <BotonIcono icono="x" etiqueta="Cambiar el empleado" onClick={() => elegir(null)} />}
    </div>
  );
  return (
    <Autocompletar<EmpleadoNomFila> id={id} placeholder="Nombre, cédula o código…" aria-invalid={invalido || ariaInvalido || undefined} aria-describedby={describe}
      buscar={async (q) => (await empleados({ q, estado: 'activo', tipo: '', dep: '', p: 1 })).filas.filter((e) => !sinPropio || !e.propio)}
      pintar={(e) => <span className="flex min-w-0 flex-col"><b>{e.nombre}</b><small className="text-muted-foreground">{e.codigo} · {e.cargo || 'Sin cargo'}</small></span>}
      elegir={(e) => elegir({ id: e.id, nombre: e.nombre })} vacio={() => (sinPropio ? 'Nadie activo con ese nombre (sus propias ausencias las registra otra persona).' : 'Nadie activo con ese nombre.')} />
  );
}
