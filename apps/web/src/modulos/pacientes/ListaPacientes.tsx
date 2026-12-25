import { useEffect, useState } from 'react';
import type { FiltrosPacientes, ListaPacientes as Datos, PedidoHcMasivo } from '@ecovita/shared';
import { Alternar, BarraHerramientas, Boton, BotonEnlace, Cargando, ConteoElegidos, Icono, Lista, Paginacion, Tabla, Vacio, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { ENLACE } from './clases';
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

/** Columnas de la tabla (la casilla la pone la Tabla del kit). */
const COLS = 'minmax(15rem, 1.7fr) minmax(8rem, .8fr) minmax(0, 1fr) minmax(0, 1.2fr) minmax(8rem, .8fr) 7.4rem';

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

  const cargandoTarjetas = <div className="grid grid-cols-auto-tarjeta gap-3.5 p-3.5" aria-busy="true">{[0, 1, 2, 3].map((i) => <div key={i} className="pac-cargando min-h-82 rounded-3xl border border-border animable:animate-pac-brilla" />)}</div>;
  const reintentar = <Boton tamano="sm" variante="soft" icono="refresh-cw" onClick={() => void recargar()}>Reintentar</Boton>;

  return (
    <Lista etiqueta="Pacientes">
      <BarraHerramientas clase="flex-wrap justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          {/* en la lista, la casilla va en su cabecera; en tarjetas, aquí */}
          {modo === 'tarjetas' && <label className="inline-flex min-h-12 items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-primary" checked={todosPag} onChange={alternarPag} disabled={!idsPag.length} /> <span>Seleccionar página</span>
          </label>}
          {sel.size > 0 && (
            <div className="flex flex-wrap items-center gap-2" role="region" aria-label="Acciones con los seleccionados">
              <ConteoElegidos n={sel.size} texto="seleccionado(s)" />
              {puede.hc && <Boton tamano="sm" variante="soft" icono="download" onClick={() => setZip({ ids: [...sel] })}>Exportar HC</Boton>}
              <BotonEnlace variante="ghost" tamano="sm" icono="id-card" href={rutaCarnet([...sel])} target="_blank" rel="noopener" title="Imprimir el carnet con QR de los seleccionados">Carnets</BotonEnlace>
              {puede.eliminar && <Boton tamano="sm" variante="danger" icono="trash-2" onClick={() => void papeleraVarios([...sel]).then((ok) => ok && setSel(new Set()))}>A la papelera</Boton>}
              <button type="button" className={cn(ENLACE, 'min-h-12')} onClick={() => setSel(new Set())}><Icono n="x" /> Quitar selección</button>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Alternar etiqueta="Vista" valor={modo} onCambiar={(v) => setModo(v as 'tabla' | 'tarjetas')}
            opciones={[{ valor: 'tabla', etiqueta: 'Tabla', icono: 'table-2' }, { valor: 'tarjetas', etiqueta: 'Tarjetas', icono: 'layout-grid' }]} />
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground" title="La lista muestra siempre 10 pacientes por página"><Icono n="list-checks" /> 10 por página</span>
          <Boton tamano="sm" icono="file-down" ocupado={bajando} disabled={!d?.total} onClick={() => void csv()} title="Exportar el filtro actual a CSV (Excel)">Exportar CSV</Boton>
          {puede.hc && (
            <Boton tamano="sm" icono="package" disabled={!d?.total} onClick={() => setZip({ filtros: f })} title="ZIP con las historias clínicas del filtro actual (hasta 100)">Descargar historias (ZIP)</Boton>
          )}
        </div>
      </BarraHerramientas>

      {error && !d ? <Vacio error icono="wifi-off" titulo={error} extra={reintentar} />
        : !d ? (modo === 'tabla' ? <Cargando clase="p-4" /> : cargandoTarjetas)
          : !lista.length ? <Vacio icono="users-round" {...vacio} />
            : modo === 'tabla' ? (
              <Tabla etiqueta="Pacientes" cols={COLS} cabeceras={['Paciente', 'Identificación', 'Contacto', 'Seguimiento', 'Expediente']}
                seleccion={{ todos: todosPag, parcial: !todosPag && idsPag.some((id) => sel.has(id)), alternar: alternarPag }}>
                {lista.map((p, i) => <FilaPaciente key={p.id} p={p} sel={sel.has(p.id)} {...props(i)} />)}
              </Tabla>
            ) : <div className="grid grid-cols-auto-tarjeta gap-3.5 p-3.5 max-sm:p-2.5">{lista.map((p, i) => <TarjetaPaciente key={p.id} p={p} sel={sel.has(p.id)} {...props(i)} />)}</div>}

      {d && !!d.total && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde} hasta={d.hasta} onIr={irPagina} saltar />}
      <ModalHcZip pedido={zip} onCerrar={() => setZip(null)} />
    </Lista>
  );
}
