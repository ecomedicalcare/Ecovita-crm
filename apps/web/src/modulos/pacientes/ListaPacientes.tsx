import { useEffect, useState } from 'react';
import type { FiltrosPacientes, ListaPacientes as Datos, PedidoHcMasivo } from '@ecovita/shared';
import { Boton, Icono, Paginacion, Vacio, nf, toast } from '@/kit';
import { useVista } from '@/lib/consulta';
import { exportarCsv, rutaCarnet } from './api';
import { ModalHcZip } from './hc-zip/ModalHcZip';
import { FilaPaciente, TarjetaPaciente } from './FilaPaciente';
import type { AccionesFila, Permisos } from './piezas';

/**
 * Expedientes (pacientes.php › 4 · pm-tablecard): barra (seleccionar página / acciones masivas · vista tabla o tarjetas
 * que se recuerda, «10 por página», CSV y HC en ZIP del filtro), la tabla o las tarjetas y la paginación con «Ir a».
 */
interface Props extends AccionesFila {
  d: Datos | undefined;
  error: string | null;
  recargar: () => Promise<void>;
  f: FiltrosPacientes;
  irPagina: (n: number) => void;
  limpiar: () => void;
  papeleraVarios: (ids: number[]) => Promise<boolean>;
  puede: Permisos;
}

export function ListaPacientes({ d, error, recargar, f, irPagina, limpiar, papeleraVarios, puede, ...acc }: Props) {
  const [modo, setModo] = useVista<'tabla' | 'tarjetas'>('pacientes:modo', 'tabla');
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [bajando, setBajando] = useState(false);
  const [zip, setZip] = useState<PedidoHcMasivo | null>(null);
  // Al cambiar de filtro se limpia la selección (la selección es de lo que se ve)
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
  const filtrando = !!(f.q || f.chip || f.sexo || f.edad || f.seguro || f.empresa || f.desde || f.hasta);
  const vacio = filtrando
    ? { titulo: 'Ningún paciente coincide con los filtros', extra: <Boton tamano="sm" variante="soft" icono="rotate-ccw" onClick={limpiar}>Limpiar filtros</Boton> }
    : { titulo: 'Aún no hay pacientes registrados' };
  const props = (i: number) => ({ i, alternar, puede, ...acc });

  return (
    <div className="ck-card ck-lista eco-pac-lista" aria-busy={!d}>
      <div className="ck-tools">
        <div className="ck-tools__left">
          {/* en la lista, la casilla va en su cabecera; en tarjetas, aquí */}
          {modo === 'tarjetas' && <label className="ck-check-all">
            <input type="checkbox" checked={todosPag} onChange={alternarPag} disabled={!idsPag.length} /> <span>Seleccionar página</span>
          </label>}
          {sel.size > 0 && (
            <div className="ck-bulk" role="region" aria-label="Acciones con los seleccionados">
              <span className="ck-bulk__count"><b>{nf(sel.size)}</b> seleccionado(s)</span>
              {puede.hc && <Boton tamano="sm" variante="soft" icono="download" onClick={() => setZip({ ids: [...sel] })}>Exportar HC</Boton>}
              <a className="ck-btn ck-btn--ghost ck-btn--sm" href={rutaCarnet([...sel])} target="_blank" rel="noopener" title="Imprimir el carnet con QR de los seleccionados"><Icono n="id-card" /> Carnets</a>
              {puede.eliminar && <Boton tamano="sm" variante="danger" icono="trash-2" onClick={() => void papeleraVarios([...sel]).then((ok) => ok && setSel(new Set()))}>A la papelera</Boton>}
              <button type="button" className="eco-pac-link" onClick={() => setSel(new Set())}><Icono n="x" /> Quitar selección</button>
            </div>
          )}
        </div>
        <div className="ck-tools__right">
          <div className="eco-pac-vista" role="radiogroup" aria-label="Vista">
            <button type="button" role="radio" aria-checked={modo === 'tabla'} className={modo === 'tabla' ? 'is-on' : ''} onClick={() => setModo('tabla')} title="Tabla"><Icono n="table-2" /></button>
            <button type="button" role="radio" aria-checked={modo === 'tarjetas'} className={modo === 'tarjetas' ? 'is-on' : ''} onClick={() => setModo('tarjetas')} title="Tarjetas"><Icono n="layout-grid" /></button>
          </div>
          <span className="ck-mini-note" title="La lista muestra siempre 10 pacientes por página"><Icono n="list-checks" /> 10 por página</span>
          <Boton tamano="sm" icono="file-down" ocupado={bajando} disabled={!d?.total} onClick={() => void csv()} title="Exportar el filtro actual a CSV (Excel)">Exportar CSV</Boton>
          {puede.hc && (
            <Boton tamano="sm" icono="package" disabled={!d?.total} onClick={() => setZip({ filtros: f })} title="ZIP con las historias clínicas del filtro actual (hasta 100)">Descargar historias (ZIP)</Boton>
          )}
        </div>
      </div>

      {modo === 'tabla' ? (
        error && !d ? <Vacio error icono="wifi-off" titulo={error} extra={<Boton tamano="sm" variante="soft" icono="refresh-cw" onClick={() => void recargar()}>Reintentar</Boton>} />
          : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
            : !lista.length ? <Vacio icono="users-round" {...vacio} />
              : (
                <div className="ck-filas-cont"><div className="ck-filas eco-pac-filas" role="table" aria-label="Pacientes">
                  <div className="ck-fila is-cab" role="row">
                    <label className="ck-fila__chk"><input type="checkbox" className="ck-chk" checked={todosPag} onChange={alternarPag} aria-label="Seleccionar página" /></label>
                    <span className="ck-fila__cab-tarj">Seleccionar página</span>
                    <span role="columnheader">Paciente</span><span role="columnheader">Identificación</span><span role="columnheader">Contacto</span>
                    <span role="columnheader">Seguimiento</span><span role="columnheader">Expediente</span><span role="columnheader" className="ck-fila__acts">Acciones</span>
                  </div>
                  {lista.map((p, i) => <FilaPaciente key={p.id} p={p} sel={sel.has(p.id)} {...props(i)} />)}
                </div></div>
              )
      ) : error && !d ? <Vacio error icono="wifi-off" titulo={error} />
        : !d ? <div className="eco-pac-cards" aria-busy="true">{[0, 1, 2, 3].map((i) => <div key={i} className="eco-pac-card is-cargando" />)}</div>
          : lista.length ? <div className="eco-pac-cards">{lista.map((p, i) => <TarjetaPaciente key={p.id} p={p} sel={sel.has(p.id)} {...props(i)} />)}</div>
            : <Vacio icono="users-round" {...vacio} />}

      {d && !!d.total && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde} hasta={d.hasta} onIr={irPagina} saltar />}
      <ModalHcZip pedido={zip} onCerrar={() => setZip(null)} />
    </div>
  );
}
