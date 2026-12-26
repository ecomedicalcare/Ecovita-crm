import type { DatosPerfil } from '@ecovita/shared';
import { Apilado, Boton, TarjetaCifra, nf } from '@/kit';
import { Caja } from './piezas';
import { etiquetaRol } from '@/marco/catalogo';
import { fecha, fechaHora } from './formato';
import { TarjetaMedico } from './TarjetaMedico';

/** Pestaña Resumen (tab-summary): totales de actividad y los datos de la cuenta. */
export function Resumen({ d, irA, deOtro }: { d: DatosPerfil; irA: (tab: string) => void; deOtro?: boolean }) {
  const u = d.usuario;
  const s = d.seguridad;
  const tarjetas: [string, string, number, string][] = [
    ['activity', 'Acciones registradas', d.stats.acciones, 'En todo el historial'],
    ['calendar-check', 'Acciones hoy', d.stats.hoy, 'Desde las 12:00 a. m.'],
    ['monitor-smartphone', 'Sesiones abiertas', d.stats.sesiones, 'En este y otros dispositivos'],
  ];
  const datos: [string, string][] = [
    ['Usuario', `@${u.username}`],
    ['Correo', u.email],
    ['Teléfono', u.telefono || '—'],
    ['Rol', etiquetaRol(u.rol)],
    ['Miembro desde', fecha(u.creado)],
    ['Último acceso', fechaHora(u.ultimoAcceso)],
    ['Verificación en dos pasos', s.dosPasos ? 'Activa' : 'Inactiva'],
    ['Cuenta de Google', u.google ? 'Vinculada' : 'No vinculada'],
  ];
  return (
    <Apilado>
      <section className="grid gap-4 sm:grid-cols-3" aria-label="Tu actividad">
        {tarjetas.map(([ico, titulo, n, nota]) => <TarjetaCifra key={titulo} c={{ icono: ico, etiqueta: titulo, valor: nf(n), nota }} />)}
      </section>
      <Caja titulo="Datos de la cuenta" extra={<Boton variante="soft" tamano="sm" icono="pencil" onClick={() => irA('datos')}>Editar</Boton>}>
        <dl className="m-0 grid gap-x-6 gap-y-0.5 md:grid-cols-2">
          {datos.map(([k, v]) => (
            <div key={k} className="flex min-w-0 justify-between gap-4 border-b border-dashed border-border py-2">
              <dt className="text-xs font-bold tracking-wide text-muted-foreground uppercase">{k}</dt>
              <dd className="m-0 text-right text-sm font-semibold text-foreground wrap-anywhere">{v}</dd>
            </div>
          ))}
        </dl>
      </Caja>
      {d.medico !== undefined && <TarjetaMedico d={d} deOtro={deOtro} />}
    </Apilado>
  );
}
