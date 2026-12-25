import { useEffect, useState } from 'react';
import { PERFILES_DASH, tarjetasDe, type PanelesPorRol, type PerfilDash, type TarjetaPanel } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { Apilado, Boton, Cargando, EstadoCarga, Rotulo, Seleccion, Tarjeta, toast, useCambios } from '@/kit';
import { ErrorApi } from '@/lib/api';
import { invalidar, ponerConsulta, useConsulta, useVista } from '@/lib/consulta';
import * as api from './api';
import { ListaTarjetas } from './ListaTarjetas';
import { QUIEN_LO_USA } from './paneles';

/**
 * Pestaña «Paneles por perfil» (con-6, docs/plan-consultorio.md §4.1): el superadmin define una vez las tarjetas de cada
 * perfil y cada usuario las hereda. Lo que se marca en un usuario («Panel principal» de su fila) pisa lo de aquí.
 */
const todas = (p: PerfilDash) => tarjetasDe(p).map((t) => t.id);

export function PanelesPerfil() {
  const q = useConsulta<PanelesPorRol>(api.CLAVE_PANELES, api.leerPaneles), d = q.datos;
  const [perfil, setPerfil] = useVista<PerfilDash>('usuarios/panel-perfil', 'general');
  const [elegidas, setElegidas] = useState<TarjetaPanel[]>([]), [ocupado, setOcupado] = useState(false);
  const guardada = d ? d[perfil] ?? todas(perfil) : null, huella = guardada?.join();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (guardada) setElegidas(guardada); }, [huella, perfil]);
  const total = todas(perfil), orden = total.filter((t) => elegidas.includes(t));
  const cambio = !!guardada && orden.join() !== huella;
  const { preguntar } = useCambios(orden, !!d, `${perfil}:${huella}`, 'Hay tarjetas marcadas sin guardar en este perfil.');

  const elegir = async (p: PerfilDash) => { if (p !== perfil && (!cambio || (await preguntar()))) setPerfil(p); };
  const guardar = async () => {
    setOcupado(true);
    try {
      ponerConsulta(api.CLAVE_PANELES, await api.guardarPaneles(perfil, orden.length === total.length ? null : orden));
      invalidar('/api/dashboard/');
      toast('ok', `Panel «${PERFILES_DASH[perfil].nombre}» guardado.`);
    } catch (e) { toast('error', e instanceof ErrorApi ? e.message : 'No se pudo guardar. Revisa la conexión e inténtalo de nuevo.'); } finally { setOcupado(false); }
  };

  return (
    <EstadoCarga q={{ ...q, error: d ? null : q.error }} titulo="No se pudieron cargar los paneles" cargando={<Cargando />}>
      {d && (
        <Tarjeta libre como="section" clase="p-6 max-sm:p-4">
          <Apilado>
            <Seleccion className="max-w-sm" etiqueta="Perfil" ayuda={QUIEN_LO_USA[perfil]} valor={perfil} onCambiar={(p) => void elegir(p as PerfilDash)}
              opciones={(Object.keys(PERFILES_DASH) as PerfilDash[]).map((p) => ({ valor: p, etiqueta: PERFILES_DASH[p].nombre }))} />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Rotulo>Tarjetas del panel · {orden.length} de {total.length}</Rotulo>
              <Boton variante="ghost" tamano="sm" icono="check-check" disabled={orden.length === total.length} onClick={() => setElegidas(total)}>Marcar todas</Boton>
            </div>
            <ListaTarjetas perfil={perfil} elegidas={elegidas} quieta={ocupado} onCambiar={setElegidas} />
            {!orden.length && <Aviso tono="aviso">Marca al menos una tarjeta para poder guardar.</Aviso>}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <small className="min-w-0 flex-1 basis-56 text-xs text-muted-foreground">Cada usuario ve estas tarjetas dentro de sus permisos. Las que le marques a una persona en su «Panel principal» pisan las de aquí.</small>
              <Boton variante="primary" icono="save" ocupado={ocupado} disabled={!cambio || !orden.length || ocupado} onClick={() => void guardar()}>Guardar el panel</Boton>
            </div>
          </Apilado>
        </Tarjeta>
      )}
    </EstadoCarga>
  );
}
