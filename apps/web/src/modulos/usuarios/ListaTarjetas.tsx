import { nombrePermiso, type PanelElegido } from './paneles';
import { gruposTarjetas, type PerfilDash, type TarjetaPanel } from '@ecovita/shared';
import { Casilla } from '@/components/ecognia/Chips';
import { Icono, Rotulo } from '@/kit';
import { filaPanel, LISTA_PANEL } from '../inicio/clases';

/**
 * Tarjetas del panel de un perfil (con-6), la misma pieza en «Panel principal» de un usuario y en «Paneles por perfil».
 * Con `onCambiar` se marcan; sin él solo se leen. `falta` bloquea la que sus permisos no dejan ver y dice cuál le falta.
 */
export function ListaTarjetas({ perfil, elegidas, onCambiar, quieta, falta = () => null }: {
  perfil: PerfilDash; elegidas: readonly TarjetaPanel[]; onCambiar?: (t: TarjetaPanel[]) => void; falta?: PanelElegido['falta'];
  /** Mientras se guarda: no se marca nada que la respuesta vaya a pisar. */ quieta?: boolean;
}) {
  const grupos = gruposTarjetas(perfil);
  return (
    <div className="grid gap-6">
      {grupos.map((g) => (
        <section key={g.titulo} className="@container grid min-w-0 gap-2" aria-label={g.titulo}>
          <Rotulo>{g.titulo}</Rotulo>
          {onCambiar ? (
            <div className="grid gap-2 @md:grid-cols-2 @4xl:grid-cols-3">
              {g.tarjetas.map((t) => {
                const p = falta(t);
                return (
                  <Casilla key={t.id} amplia className="min-w-0 py-1 pointer-coarse:min-h-12 pointer-coarse:items-center" etiqueta={t.nombre} disabled={!!p || quieta} checked={!p && elegidas.includes(t.id)}
                    ayuda={p ? `Le falta el permiso «${nombrePermiso(p)}».` : undefined}
                    onCheckedChange={(si) => onCambiar(si === true ? [...elegidas, t.id] : elegidas.filter((x) => x !== t.id))} />
                );
              })}
            </div>
          ) : (
            <ul className={LISTA_PANEL}>
              {g.tarjetas.map((t) => {
                const p = falta(t), dada = elegidas.includes(t.id);
                return (
                  <li key={t.id} className={filaPanel(!p && dada)}>
                    <Icono n={t.icono} /><span>{t.nombre}</span>
                    {!dada ? <em><Icono n="minus" />No otorgada</em> : p ? <em><Icono n="lock" />Falta «{nombrePermiso(p)}»</em> : <em><Icono n="check" />La ve</em>}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
