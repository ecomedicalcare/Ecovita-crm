import { useEffect, useState } from 'react';
import type { Paginado, PacienteResumen } from '@ecomedicc/shared';
import { api, ErrorApi } from '@/lib/api';

const POR_PAGINA = 25;

/** Módulo piloto: muestra el patrón web → API → Sequelize → tabla existente `pacientes`. */
export function Pacientes() {
  const [q, setQ] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState<Paginado<PacienteResumen> | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Espera a que el usuario deje de escribir antes de buscar.
  useEffect(() => {
    const id = window.setTimeout(() => {
      setBusqueda(q);
      setPagina(1);
    }, 300);
    return () => window.clearTimeout(id);
  }, [q]);

  useEffect(() => {
    const ctrl = new AbortController();
    const params = new URLSearchParams({ pagina: String(pagina), porPagina: String(POR_PAGINA) });
    if (busqueda) params.set('q', busqueda);
    api<Paginado<PacienteResumen>>(`/api/pacientes?${params}`, { signal: ctrl.signal })
      .then((r) => {
        setDatos(r);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!ctrl.signal.aborted) setError(e instanceof ErrorApi ? e.message : 'No se pudo cargar la lista');
      });
    return () => ctrl.abort();
  }, [busqueda, pagina]);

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
          <button className="ck-btn border border-borde" disabled={pagina <= 1} onClick={() => setPagina((p) => p - 1)}>
            Anterior
          </button>
          <span>
            {pagina} / {totalPaginas}
          </span>
          <button
            className="ck-btn border border-borde"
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
