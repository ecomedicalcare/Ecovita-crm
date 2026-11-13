import { useEffect, useState } from 'react';
import type { PlantillasRoles } from '@ecovita/shared';
import { ROLES_INFO } from '@ecovita/shared';
import { Boton, Icono, Interruptor, Vacio, confirmar, toast } from '@/kit';
import { invalidar, ponerConsulta, useConsulta, useVista } from '@/lib/consulta';
import * as api from './api';
import { EditorPermisos } from './permisos/EditorPermisos';
import { AREAS, clavesDe, diferencias, encendidos, type Valores } from './permisos/catalogo';

/**
 * Pestaña «Permisos por defecto» (GU.tpl): la plantilla de cada rol (Administrador, Personal, Solo lectura) que recibe
 * cada cuenta nueva. Guardar (opcional: aplicarla también a las cuentas que ya tienen ese rol) o restaurar la de fábrica.
 */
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
    <div className="eco-pf-pila">
      <p className="eco-pf-aviso">
        <Icono n="sparkles" />
        <span>Cada cuenta nueva recibe la plantilla de su rol. Después puedes ajustar a cada persona con <b>Permisos</b> en su fila. El superadministrador siempre tiene todo y es el único que gestiona usuarios.</span>
      </p>
      <section className="ck-card eco-gu-tpl">
        <div className="eco-gu-roles" role="tablist" aria-label="Rol">
          {ROLES.map((k) => {
            const [n, i, c, desc] = ROLES_INFO[k]!;
            const pl = d?.plantillas[k];
            return (
              <button key={k} type="button" role="tab" aria-selected={rol === k} className={`eco-gu-roles__btn${rol === k ? ' is-active' : ''}`} style={{ ['--rc' as string]: c }} onClick={() => void elegir(k)}>
                <span className="eco-gu-roles__ico"><Icono n={i} /></span>
                <span className="eco-gu-roles__t"><b>{n}</b><small>{desc}</small></span>
                <em>{pl ? `${encendidos(pl, TODAS)}/${TODAS.length}` : ''}</em>
              </button>
            );
          })}
        </div>
        {d && guardada ? <EditorPermisos v={v} ini={guardada} onCambiar={setV} /> : <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>}
        <div className="eco-gu-tpl__foot">
          <Interruptor checked={aTodos} onChange={(e) => setATodos(e.target.checked)}
            etiqueta={<>Aplicar también a las <b>{porRol[rol] ?? 0}</b> cuenta(s) que ya tienen este rol</>} />
          <div className="eco-gu-tpl__btns">
            <Boton icono="rotate-ccw" disabled={ocupado || !d} onClick={() => void guardar(true)}>Restaurar de fábrica</Boton>
            <Boton variante="primary" icono="save" ocupado={ocupado} disabled={!d || (!cambios && !aTodos)} className={cambios ? 'is-pulse' : ''} onClick={() => void guardar(false)}>
              Guardar plantilla
            </Boton>
          </div>
        </div>
      </section>
    </div>
  );
}
