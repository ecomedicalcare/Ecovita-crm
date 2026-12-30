import type { EnVivo } from '@ecovita/shared';
import { BotonEnlace, CabeceraPagina, Cargando, Pagina, TarjetasCifra, Vacio, money, nf } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_EN_VIVO, leerEnVivo } from './api';
import { Asistencia, Caja, Cobros, Excepciones, METODO } from './Bloques';

/**
 * «En vivo» (av-2, plan docs/plan-avisos-tiempo-real.md §4.7): lo que pasa hoy en la clínica, pensado primero para el
 * celular. Se actualiza solo cada 30 s mientras la pestaña está a la vista. Es lo que abre cada notificación.
 */
export function PaginaEnVivo() {
  const { datos: d, error } = useConsulta<EnVivo>(CLAVE_EN_VIVO, (s) => leerEnVivo(s), { cadaMs: 30_000, frescoMs: 15_000 });
  const hora = d ? new Date(d.actualizado).toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' }) : '';
  return (
    <Pagina>
      <CabeceraPagina icono="activity" titulo="En vivo" sub={d ? `Hoy en la clínica · actualizado a las ${hora}` : 'Hoy en la clínica'}
        acciones={<BotonEnlace variante="ghost" icono="bell-ring" href="/perfil?tab=avisos">Mis avisos</BotonEnlace>} />
      {error && !d ? <Vacio icono="activity" titulo="No se pudo cargar lo de hoy" detalle={error} error />
        : !d ? <Cargando />
          : <>
            {d.cobros && <TarjetasCifra etiqueta="Cobrado hoy" cifras={[
              { icono: 'banknote', etiqueta: 'Cobrado hoy', valor: money(d.cobros.total) },
              { icono: 'receipt', etiqueta: 'Cobros', valor: nf(d.cobros.cantidad) },
              ...d.cobros.metodos.slice(0, 4).map((m) => ({ icono: m.metodo === 'seguro' ? 'shield-check' : 'wallet', etiqueta: METODO[m.metodo] ?? m.metodo, valor: money(m.total) })),
            ]} />}
            {d.excepciones && <Excepciones e={d.excepciones} />}
            {d.cobros && <Cobros c={d.cobros} />}
            {d.caja && <Caja t={d.caja} />}
            {d.asistencia && <Asistencia a={d.asistencia} />}
          </>}
    </Pagina>
  );
}
