import { useEffect, useState } from 'react';
import type { FiltrosPacientes, ListaPacientes as Datos } from '@ecovita/shared';
import { Boton, FilaError, FilasCargando, FilaVacia, Icono, Paginacion, Vacio, nf, toast } from '@/kit';
import { useVista } from '@/lib/consulta';
import { enCrm, exportarCsv } from './api';
import { FilaPaciente, type AccionesFila } from './FilaPaciente';

/**
 * Lista (pacientes.php › tabla): vista en tabla o tarjetas (se recuerda), selección por fila o de toda la página,
 * barra de acciones masivas (exportar HC en ZIP de los seleccionados, mover a la papelera), exportar el filtro actual a
 * CSV o a HC (ZIP), y la paginación de 10 en 10. El indicador «Actualizando…» aparece mientras llegan datos nuevos.
 */
interface Props extends AccionesFila {
  d: Datos | undefined;
  error: string | null;
  actualizando: boolean;
  recargar: () => Promise<void>;
  f: FiltrosPacientes;
  irPagina: (n: number) => void;
  papeleraVarios: (ids: number[]) => Promise<boolean>;
  puede: { editar: boolean; eliminar: boolean; hc: boolean; crearHc: boolean; citas: boolean };
}
const COLS = 7;

export function ListaPacientes({ d, error, actualizando, recargar, f, irPagina, papeleraVarios, puede, ...acc }: Props) {
  const [modo, setModo] = useVista<'tabla' | 'tarjetas'>('pacientes:modo', 'tabla');
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [bajando, setBajando] = useState(false);
  // Al cambiar de filtro se limpia la selección (como el CRM: la selección es de lo que se ve)
  const firma = JSON.stringify({ ...f, page: 0 });
  useEffect(() => setSel(new Set()), [firma]);

  const lista = d?.pacientes ?? [];
  const idsPag = lista.map((p) => p.id);
  const todosPag = idsPag.length > 0 && idsPag.every((id) => sel.has(id));
  const alternar = (id: number) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const alternarPag = () => setSel((s) => { const n = new Set(s); idsPag.forEach((id) => (todosPag ? n.delete(id) : n.add(id))); return n; });
  const csv = async () => {
    setBajando(true);
    try {
      await exportarCsv(f);
      toast('ok', 'Se descargó el CSV con los pacientes del filtro actual.');
    } catch {
      toast('error', 'No se pudo exportar. Intenta de nuevo.');
    }
    setBajando(false);
  };
  const aPapelera = async () => {
    if (await papeleraVarios([...sel])) setSel(new Set());
  };
  const filas = lista.map((p, i) => (
    <FilaPaciente key={p.id} p={p} i={i} sel={sel.has(p.id)} alternar={alternar} puede={puede} tarjeta={modo === 'tarjetas'} {...acc} />
  ));

  return (
    <section className="ck-card ck-tablecard eco-pac-lista" aria-busy={!d}>
      <div className="ck-tools">
        <div className="ck-tools__left">
          <label className="ck-check-all">
            <input type="checkbox" checked={todosPag} onChange={alternarPag} disabled={!idsPag.length} /> Seleccionar página
          </label>
          {sel.size > 0 ? (
            <div className="ck-bulk" role="region" aria-label="Acciones con los seleccionados">
              <span className="ck-bulk__count">{nf(sel.size)} seleccionado{sel.size === 1 ? '' : 's'}</span>
              {puede.hc && <a className="ck-btn ck-btn--soft ck-btn--sm" href={enCrm.hcMasivo([...sel])} target="_blank" rel="noopener"><Icono n="file-archive" /> Exportar HC</a>}
              {puede.eliminar && <Boton tamano="sm" variante="danger-ghost" icono="trash-2" onClick={() => void aPapelera()}>A la papelera</Boton>}
              <Boton tamano="sm" icono="x" onClick={() => setSel(new Set())}>Quitar</Boton>
            </div>
          ) : (
            <span className="ck-mini-note">{d ? `${nf(d.total)} resultado${d.total === 1 ? '' : 's'}` : 'Cargando…'}{actualizando && <em className="eco-pac-act"><i /> Actualizando…</em>}</span>
          )}
        </div>
        <div className="ck-tools__right">
          <div className="ck-chips eco-pac-modo" role="radiogroup" aria-label="Vista">
            <button type="button" role="radio" aria-checked={modo === 'tabla'} className={`ck-chip${modo === 'tabla' ? ' is-active' : ''}`} onClick={() => setModo('tabla')} title="Tabla"><Icono n="rows-3" /></button>
            <button type="button" role="radio" aria-checked={modo === 'tarjetas'} className={`ck-chip${modo === 'tarjetas' ? ' is-active' : ''}`} onClick={() => setModo('tarjetas')} title="Tarjetas"><Icono n="layout-grid" /></button>
          </div>
          <Boton tamano="sm" icono="file-spreadsheet" ocupado={bajando} disabled={!d?.total} onClick={() => void csv()}>CSV</Boton>
          {puede.hc && (
            <a className="ck-btn ck-btn--ghost ck-btn--sm" href={enCrm.hcMasivo({ q: f.q, chip: f.chip })} target="_blank" rel="noopener">
              <Icono n="file-archive" /> HC (ZIP)
            </a>
          )}
        </div>
      </div>

      {modo === 'tabla' ? (
        <div className="ck-tablewrap">
          <table className="ck-table eco-pac-tabla">
            <thead>
              <tr><th className="c-chk"><span className="sr-only">Seleccionar</span></th><th>Paciente</th><th>Identificación</th><th>Contacto</th><th>Seguimiento</th><th>Expediente</th><th className="c-act"><span className="sr-only">Acciones</span></th></tr>
            </thead>
            <tbody>
              {error && !d ? <FilaError columnas={COLS} mensaje={error} onReintentar={() => void recargar()} />
                : !d ? <FilasCargando columnas={COLS} />
                  : lista.length ? filas
                    : <FilaVacia columnas={COLS} icono="user-search" titulo="No hay pacientes que coincidan" detalle="Prueba con otra búsqueda o quita algún filtro." />}
            </tbody>
          </table>
        </div>
      ) : error && !d ? <Vacio error icono="wifi-off" titulo={error} />
        : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>
          : lista.length ? <div className="eco-pac-cards">{filas}</div>
            : <Vacio icono="user-search" titulo="No hay pacientes que coincidan" detalle="Prueba con otra búsqueda o quita algún filtro." />}

      {d && d.pages > 1 && (
        <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde} hasta={d.hasta} onIr={irPagina} />
      )}
    </section>
  );
}
