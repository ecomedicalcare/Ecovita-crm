import type { EnVivo } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { BotonEnlace, CabeceraPagina, Cargando, Pagina, TarjetasCifra, Vacio } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import { CLAVE_EN_VIVO, leerEnVivo } from './api';
import { Asistencia, Caja, Cobros, Excepciones } from './Bloques';
import { cifrasEnVivo } from './cifras';
import { FILA2, FILA3 } from './clases';
import { CobrosHora } from './CobrosHora';
import { CitasPorHora, ComoVaElDia } from './Dia';
import { useEntradaVivo } from './useEntradaVivo';

/**
 * «En vivo» (av-2, plan docs/plan-avisos-tiempo-real.md §4.7; rehecha el 1-ene-2027 a pedido de Carlos: «no me arroja
 * datos relevantes para el equipo administrativo»). Lo que pasa hoy en la clínica, en el orden en que se mira:
 * 1. cuatro cifras (cobrado frente a la semana pasada a esta hora, atendidos, sala de espera, por cobrar);
 * 2. cómo va el día (cada paciente en su paso y la espera) junto a los cobros por hora;
 * 3. las citas de cada hora junto a la caja y las excepciones;
 * 4. los últimos cobros (el nuevo destella al llegar) junto a la asistencia.
 * Se actualiza sola cada 30 s mientras la pestaña está a la vista y entra en orden la primera vez. Es lo que abre cada
 * notificación; cada bloque sale solo con su permiso.
 */
export function PaginaEnVivo() {
  const { usuario } = useAuth(), uid = usuario?.id ?? 0;
  const { datos: d, error } = useConsulta<EnVivo>(CLAVE_EN_VIVO, (s) => leerEnVivo(s), { cadaMs: 30_000, frescoMs: 15_000 });
  const fase = useEntradaVivo(!!d);
  const hora = d ? new Date(d.actualizado).toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' }) : '';
  const nada = d && !d.cobros && !d.dia && !d.excepciones && !d.caja && !d.asistencia;
  return (
    <Pagina>
      <CabeceraPagina icono="activity" titulo="En vivo" sub={d ? `Hoy en la clínica · actualizado a las ${hora}` : 'Hoy en la clínica'}
        acciones={<BotonEnlace variante="ghost" icono="bell-ring" href="/perfil?tab=avisos">Mis avisos</BotonEnlace>} />
      {error && !d ? <Vacio icono="activity" titulo="No se pudo cargar lo de hoy" detalle={error} error />
        : !d ? <Cargando />
          : nada ? <Vacio icono="lock" titulo="No tienes bloques de En vivo" detalle="Pide a un administrador el permiso de ver citas o un tema de avisos (cobros, caja, asistencia)." />
            : (
              <div className="entrada-dash grid min-w-0 gap-6" data-entrada={fase}>
                <TarjetasCifra etiqueta="Hoy de un vistazo" cifras={cifrasEnVivo(d)} />
                {(d.dia || d.cobros) && <div className={cn(FILA2, !(d.dia && d.cobros) && 'lg:grid-cols-1')}>
                  {d.dia && <ComoVaElDia d={d.dia} />}
                  {d.cobros && <CobrosHora c={d.cobros} uid={uid} />}
                </div>}
                {(d.dia || d.caja || d.excepciones) && <div className={FILA3}>
                  {d.dia && <div className="min-w-0 xl:col-span-2"><CitasPorHora d={d.dia} uid={uid} /></div>}
                  <div className={cn('grid min-w-0 content-start gap-6', !d.dia && 'xl:col-span-3')}>
                    {d.caja && <Caja t={d.caja} />}
                    {d.excepciones && <Excepciones e={d.excepciones} />}
                  </div>
                </div>}
                {(d.cobros || d.asistencia) && <div className={FILA3}>
                  {d.cobros && <div className={cn('min-w-0', d.asistencia ? 'xl:col-span-2' : 'xl:col-span-3')}><Cobros c={d.cobros} /></div>}
                  {d.asistencia && <div className={cn('min-w-0', !d.cobros && 'xl:col-span-3')}><Asistencia a={d.asistencia} /></div>}
                </div>}
              </div>)}
    </Pagina>
  );
}
