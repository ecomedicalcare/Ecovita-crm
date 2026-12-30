import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { IconoLucide, Modal } from '@/kit';
import { AREAS_CREAR, accionesCrear, ejecutarCrear, fijarUsuarioCrear, masUsadas, type AccionCrear } from '../crear';
import { IconoApp } from './IconoApp';

/**
 * Hoja «Crear» (app-3, Carlos 12-dic-2026): solo acciones de crear. Arriba, las 4 más usadas en tarjetas; debajo, todo
 * lo que el permiso deja, por grupo, en lista con flecha. En el celular sale como hoja desde abajo (Modal del kit); en
 * escritorio, como ventana. Se abre con el evento `eco:crear` (botón + de la barra y «Crear» del encabezado).
 */
const FILA =
  'group/app flex min-h-12 w-full cursor-pointer items-center gap-4 rounded-md border-0 bg-transparent px-2 py-2 text-left text-sm font-medium text-foreground outline-none transition-colors dur-control hover:bg-muted focus-visible:bg-muted';
const TARJETA =
  'group/app flex min-h-24 cursor-pointer flex-col items-start gap-2 rounded-lg border border-border bg-card p-4 text-left text-sm leading-tight font-semibold text-foreground outline-none transition-colors dur-control hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring';

export function HojaCrear({ abrirAlMontar = false }: { abrirAlMontar?: boolean }) {
  const [abierto, setAbierto] = useState(abrirAlMontar);
  const { usuario } = useAuth();
  const navegar = useNavigate();
  useEffect(() => fijarUsuarioCrear(usuario?.id ?? 0), [usuario?.id]);
  const lista = useMemo(() => accionesCrear({ permisos: usuario?.permisos ?? [], rol: usuario?.rol }), [usuario]);
  // Se recalcula al abrir: el uso cambia con cada acción
  const arriba = useMemo(
    () => (abierto && lista.length > 4 ? masUsadas(lista, 4, usuario?.rol) : []),
    [abierto, lista, usuario?.rol],
  );

  useEffect(() => {
    const al = () => setAbierto(true);
    window.addEventListener('eco:crear', al);
    return () => window.removeEventListener('eco:crear', al);
  }, []);

  const ir = (x: AccionCrear) => {
    setAbierto(false);
    // La cita abre otro modal: se espera a que la hoja termine de cerrarse (260 ms del kit) para que la hoja no le
    // quite el foco al devolverlo al botón +
    if (x.ruta) ejecutarCrear(x, navegar);
    else window.setTimeout(() => ejecutarCrear(x, navegar), 300);
  };

  return (
    <Modal abierto={abierto} onCerrar={() => setAbierto(false)} titulo="Crear" icono="plus">
      {!lista.length ? (
        <p className="m-0 text-sm text-muted-foreground">Tu usuario no tiene permiso para crear registros.</p>
      ) : (
        <div className="flex flex-col gap-6">
          {arriba.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              {arriba.map((x) => (
                <button key={x.k} type="button" className={TARJETA} onClick={() => ir(x)}>
                  <IconoApp clave={x.app} icono={x.i} chico />
                  <span>{x.l}</span>
                </button>
              ))}
            </div>
          )}
          {AREAS_CREAR.map((area) => {
            const del = lista.filter((x) => x.area === area);
            if (!del.length) return null;
            return (
              <section key={area} aria-label={area} className="flex flex-col gap-2">
                <h3 className="m-0 px-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{area}</h3>
                <ul className="m-0 flex list-none flex-col p-0">
                  {del.map((x) => (
                    <li key={x.k}>
                      <button type="button" className={FILA} onClick={() => ir(x)}>
                        <IconoApp clave={x.app} icono={x.i} chico />
                        <span className="min-w-0 flex-1">{x.l}</span>
                        <IconoLucide n="chevron-right" className="size-4 text-muted-foreground" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
