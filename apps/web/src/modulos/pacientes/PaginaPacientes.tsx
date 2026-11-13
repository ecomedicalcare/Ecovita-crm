import { useEffect, useState } from 'react';
import { useConsulta, useVista } from '@/lib/consulta';
import { listarPacientes } from './api';

const POR_PAGINA = 25;

/** Módulo piloto: muestra el patrón web → API → Sequelize → tabla existente `pacientes`. */
export function PaginaPacientes() {
  // La búsqueda y la página se conservan al salir del módulo y volver
  const [vista, setVista] = useVista('pacientes', { busqueda: '', pagina: 1 });
  const { busqueda, pagina } = vista;
  const setPagina = (fn: (p: number) => number) => setVista((v) => ({ ...v, pagina: fn(v.pagina) }));
  const [q, setQ] = useState(busqueda);

  // Espera a que el usuario deje de escribir antes de buscar.
  useEffect(() => {
    if (q === busqueda) return;
    const id = window.setTimeout(() => setVista({ busqueda: q, pagina: 1 }), 300);
    return () => window.clearTimeout(id);
  }, [q, busqueda, setVista]);

  // Lo ya visto aparece al instante y se actualiza por detrás (lib/consulta.ts)
  const { datos, error } = useConsulta(`/api/pacientes?q=${busqueda}&p=${pagina}`, () => listarPacientes({ q: busqueda || undefined, pagina, porPagina: POR_PAGINA }), { mantener: true });

  const totalPaginas = datos ? Math.max(1, Math.ceil(datos.total / POR_PAGINA)) : 1;

  return (
    <section className="min-w-0">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Pacientes</h1>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar por nombre, cédula, código o teléfono"
          className="w-full rounded-xl border border-borde bg-superficie px-3 py-2 outline-none focus:border-marca focus:ring-2 focus:ring-marca/30 sm:w-80"
        />
      </div>

      {error && <p className="mb-4 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-600">{error}</p>}

      <div className="scroll-sutil overflow-x-auto rounded-2xl border border-borde bg-superficie">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-borde text-texto-suave">
            <tr>
              <th className="px-4 py-3 font-medium">Código</th>
              <th className="px-4 py-3 font-medium">Nombre</th>
              <th className="px-4 py-3 font-medium">Cédula</th>
              <th className="px-4 py-3 font-medium">Teléfono</th>
              <th className="px-4 py-3 font-medium">Correo</th>
            </tr>
          </thead>
          <tbody>
            {datos?.datos.map((p) => (
              <tr key={p.id} className="border-b border-borde last:border-0 hover:bg-marca-suave/40">
                <td className="px-4 py-3 font-mono text-xs">{p.codigo ?? '—'}</td>
                <td className="px-4 py-3 font-medium">
                  {p.nombre} {p.apellido}
                </td>
                <td className="px-4 py-3">{p.cedula ?? '—'}</td>
                <td className="px-4 py-3">{p.telefono ?? '—'}</td>
                <td className="px-4 py-3">{p.email ?? '—'}</td>
              </tr>
            ))}
            {datos && datos.datos.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-texto-suave">
                  No hay pacientes que coincidan.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between text-sm text-texto-suave">
        <span>{datos ? `${datos.total} pacientes` : 'Cargando…'}</span>
        <div className="flex items-center gap-2">
          <button className="ck-btn ck-btn--ghost ck-btn--sm" disabled={pagina <= 1} onClick={() => setPagina((p) => p - 1)}>
            Anterior
          </button>
          <span>
            {pagina} / {totalPaginas}
          </span>
          <button
            className="ck-btn ck-btn--ghost ck-btn--sm"
            disabled={pagina >= totalPaginas}
            onClick={() => setPagina((p) => p + 1)}
          >
            Siguiente
          </button>
        </div>
      </div>
    </section>
  );
}
