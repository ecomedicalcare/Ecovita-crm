import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { MODULOS } from '@/modulos/registro';

/** Menú lateral: sale de src/modulos/registro.ts y muestra solo lo que el usuario puede ver. */
const MENU = MODULOS.map((m) => ({ to: m.ruta, etiqueta: m.etiqueta, permiso: m.permiso, soloSuperadmin: m.soloSuperadmin }));

export function Layout() {
  const { usuario, salir, puede } = useAuth();
  const [abierto, setAbierto] = useState(false);

  return (
    <div className="flex min-h-dvh">
      {abierto && (
        <button
          aria-label="Cerrar menú"
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={() => setAbierto(false)}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-borde bg-superficie transition-transform md:static md:translate-x-0 ${
          abierto ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-5 text-lg font-bold text-marca">Ecovita CRM</div>
        <nav className="scroll-sutil flex-1 overflow-y-auto px-3">
          {MENU.filter((i) => (!i.permiso || puede(i.permiso)) && (!i.soloSuperadmin || usuario?.rol === 'superadmin')).map((i) => (
            <NavLink
              key={i.to}
              to={i.to}
              end={i.to === '/'}
              onClick={() => setAbierto(false)}
              className={({ isActive }) =>
                `mb-1 block rounded-xl px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-marca ${
                  isActive ? 'bg-marca-suave text-marca' : 'text-texto-suave hover:bg-marca-suave/60'
                }`
              }
            >
              {i.etiqueta}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-borde p-4 text-sm">
          <div className="truncate font-semibold">{usuario?.nombreCompleto}</div>
          <div className="truncate text-texto-suave">{usuario?.rol}</div>
          <button className="ck-btn ck-btn--ghost mt-3 w-full" onClick={() => void salir()}>
            Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-borde bg-superficie px-4 py-3 md:hidden">
          <button className="ck-iconbtn" aria-label="Abrir menú" onClick={() => setAbierto(true)}>
            ☰
          </button>
          <span className="font-bold text-marca">Ecovita CRM</span>
        </header>
        <main className="min-w-0 flex-1 p-4 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
