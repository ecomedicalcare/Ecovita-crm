import type { EmpleadoNomFila } from '@ecovita/shared';
import { Autocompletar, BotonIcono } from '@/kit';
import { empleados } from '../api';

/** Elige un empleado activo por nombre, cédula o código (nom-2). Elegido, se ve su nombre con la opción de cambiarlo. */
export function ElegirEmpleado({ id, nombre, elegir, fijo, invalido }: {
  id?: string; nombre: string; elegir: (e: { id: number; nombre: string } | null) => void; fijo?: boolean; invalido?: boolean;
}) {
  if (nombre) return (
    <div className="flex min-h-12 min-w-0 items-center gap-2 rounded-lg border border-border px-3">
      <b className="min-w-0 flex-1 break-words">{nombre}</b>
      {!fijo && <BotonIcono icono="x" etiqueta="Cambiar el empleado" onClick={() => elegir(null)} />}
    </div>
  );
  return (
    <Autocompletar<EmpleadoNomFila> id={id} className="ck-input" placeholder="Nombre, cédula o código…" aria-invalid={invalido || undefined}
      buscar={async (q) => (await empleados({ q, estado: 'activo', tipo: '', dep: '', p: 1 })).filas}
      pintar={(e) => <span className="flex min-w-0 flex-col"><b>{e.nombre}</b><small className="text-muted-foreground">{e.codigo} · {e.cargo || 'Sin cargo'}</small></span>}
      elegir={(e) => elegir({ id: e.id, nombre: e.nombre })} vacio={() => 'Nadie activo con ese nombre.'} />
  );
}
