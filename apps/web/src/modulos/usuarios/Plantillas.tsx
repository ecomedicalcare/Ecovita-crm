import { useEffect, useState } from 'react';
import type { PlantillasRoles } from '@ecovita/shared';
import { ROLES_INFO } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { Apilado, Boton, Cargando, Icono, Interruptor, Tarjeta, Vacio, confirmar, toast } from '@/kit';
import { invalidar, ponerConsulta, useConsulta, useVista } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import * as api from './api';
import { EditorPermisos } from './permisos/EditorPermisos';
import { AREAS, clavesDe, diferencias, encendidos, type Valores } from './permisos/catalogo';

/**
 * Pestaña «Permisos por defecto» (GU.tpl): la plantilla de cada rol (Administrador, Personal, Solo lectura) que recibe
 * cada cuenta nueva. Guardar (opcional: aplicarla también a las cuentas que ya tienen ese rol) o restaurar la de fábrica.
 */
/** Tarjeta de cada rol: se elige una. */
const ROL = 'flex min-w-0 cursor-pointer items-center gap-2 rounded-lg border p-4 text-left text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none [&_svg]:size-5';
const ROLES = ['admin', 'editor', 'visor'] as const;
const TODAS = clavesDe(AREAS.flatMap((a) => a.mods));

export function Plantillas({ porRol }: { porRol: Record<string, number> }) {
  const { datos: d, error } = useConsulta<PlantillasRoles>(api.CLAVE_PLANTILLAS, api.leerPlantillas);
  const [rol, setRol] = useVista<string>('usuarios/plantilla', 'editor');
  const [v, setV] = useState<Valores>({});
  const [aTodos, setATodos] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const guardada = d?.plantillas[rol];
  useEffect(() => {
    if (guardada) setV(guardada);
    setATodos(false);
  }, [guardada]);
  const cambios = guardada ? diferencias(v, guardada) : 0;
  const nombre = ROLES_INFO[rol]?.[0] ?? rol;

  const elegir = async (r: string) => {
    if (r === rol) return;
    if (cambios && !(await confirmar({ title: '¿Descartar los cambios?', text: 'Hay cambios sin guardar en esta plantilla.', icon: 'warning', confirmButtonText: 'Descartar' })).isConfirmed) return;
    setRol(r);
  };
  const guardar = async (fabrica: boolean) => {
    const r = await confirmar({
      title: fabrica ? `¿Restaurar «${nombre}» de fábrica?` : `¿Guardar la plantilla «${nombre}»?`,
      text: aTodos && !fabrica ? 'También se reemplazarán los permisos de todas las cuentas que ya tienen este rol (se pierden sus ajustes individuales).' : 'Se aplicará a las cuentas nuevas con este rol.',
      icon: aTodos && !fabrica ? 'warning' : 'question',
      confirmButtonText: fabrica ? 'Restaurar' : 'Guardar',
    });
    if (!r.isConfirmed || !d) return;
    setOcupado(true);
    try {
      const x = fabrica ? await api.restaurarPlantilla(rol) : await api.guardarPlantilla(rol, v, aTodos);
      if (!x.success) return toast('error', x.error);
      ponerConsulta(api.CLAVE_PLANTILLAS, { ...d, plantillas: { ...d.plantillas, [rol]: x.plantilla } });
      if (x.aplicados) invalidar('/api/usuarios/');
      toast('ok', x.mensaje);
    } catch {
      toast('error', 'No se pudo conectar con el servidor.');
    } finally {
      setOcupado(false);
    }
  };

  if (error && !d) return <Vacio icono="shield-alert" titulo="No se pudieron cargar las plantillas" detalle={error} error />;
  return (
    <Apilado>
      <Aviso icono="sparkles">
        Cada cuenta nueva recibe la plantilla de su rol. Después puedes ajustar a cada persona con <b>Permisos</b> en su fila. El superadministrador siempre tiene todo y es el único que gestiona usuarios.
      </Aviso>
      <div className="grid gap-2 md:grid-cols-3" role="tablist" aria-label="Rol">
        {ROLES.map((k) => {
          const [n, i, , desc] = ROLES_INFO[k]!, pl = d?.plantillas[k], si = rol === k;
          return (
            <button key={k} type="button" role="tab" aria-selected={si} className={cn(ROL, si ? 'border-acento bg-card ring-2 ring-acento/25' : 'border-border bg-card hover:bg-muted')} onClick={() => void elegir(k)}>
              <span className="grid size-10 flex-none place-items-center rounded-md bg-acento/12 text-foreground"><Icono n={i} /></span>
              <span className="grid min-w-0 flex-1"><b className="text-sm">{n}</b><small className="text-xs text-muted-foreground">{desc}</small></span>
              <em className="flex-none text-xs font-bold text-muted-foreground not-italic tabular-nums">{pl ? `${encendidos(pl, TODAS)}/${TODAS.length}` : ''}</em>
            </button>
          );
        })}
      </div>
      {d && guardada ? <EditorPermisos v={v} ini={guardada} onCambiar={setV} /> : <Cargando />}
      <Tarjeta libre como="div" clase="sticky bottom-4 z-10 max-md:bottom-28 flex flex-wrap items-center justify-between gap-4 p-4">
          <Interruptor checked={aTodos} onChange={(e) => setATodos(e.target.checked)}
            etiqueta={<>Aplicar también a las <b>{porRol[rol] ?? 0}</b> cuenta(s) que ya tienen este rol</>} />
          <div className="flex flex-wrap gap-2">
            <Boton icono="rotate-ccw" disabled={ocupado || !d} onClick={() => void guardar(true)}>Restaurar de fábrica</Boton>
            <Boton variante="primary" icono="save" ocupado={ocupado} disabled={!d || (!cambios && !aTodos)} onClick={() => void guardar(false)}>
              Guardar plantilla
            </Boton>
          </div>
      </Tarjeta>
    </Apilado>
  );
}
