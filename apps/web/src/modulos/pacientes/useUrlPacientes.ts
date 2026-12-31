import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CHIPS_PACIENTES, type FiltrosPacientes } from '@ecovita/shared';

/**
 * Lista elegida (?chip=) y «Nuevo paciente» (?nuevo=1) en la dirección (map-4, 31-dic-2026): el menú propio de la vista
 * aplicaciones enlaza Incompletos, Con saldo y las demás listas. La dirección manda al llegar (también sin salir de la
 * página: por eso mira `key`) y un chip elegido en los filtros se escribe en ella, para que el menú marque el que se ve.
 */
export function useUrlPacientes(chip: FiltrosPacientes['chip'], poner: (c: Partial<FiltrosPacientes>) => void, abrirNuevo: (() => void) | null) {
  const { pathname, search, key } = useLocation();
  const navegar = useNavigate();
  const sp = new URLSearchParams(search);
  const deUrl = sp.get('chip') ?? '';
  const valido = deUrl === '' || (CHIPS_PACIENTES as readonly string[]).includes(deUrl);
  // La dirección → la lista (al abrir un enlace del menú)
  useEffect(() => {
    if (sp.has('nuevo')) {
      if (abrirNuevo) abrirNuevo();
      sp.delete('nuevo');
      navegar({ pathname, search: sp.toString() }, { replace: true });
      return;
    }
    if (sp.has('chip') && valido && deUrl !== chip) poner({ chip: deUrl as FiltrosPacientes['chip'] });
  }, [search, key]); // eslint-disable-line react-hooks/exhaustive-deps
  // La lista → la dirección (al tocar un chip en los filtros)
  useEffect(() => {
    if (sp.has('nuevo') || (sp.has('chip') ? deUrl : '') === chip) return;
    const n = new URLSearchParams(search);
    if (chip) n.set('chip', chip);
    else n.delete('chip');
    navegar({ pathname, search: n.toString() }, { replace: true });
  }, [chip]); // eslint-disable-line react-hooks/exhaustive-deps
}
