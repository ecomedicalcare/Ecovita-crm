import { useEffect, useState } from 'react';
import type { FiltrosPacientes, ListaPacientes as Datos, PedidoHcMasivo } from '@ecovita/shared';
import { Alternar, BarraHerramientas, Boton, BotonEnlace, Cargando, ConteoElegidos, Lista, Paginacion, Tabla, Vacio, toast } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';
import { useVista } from '@/lib/consulta';
import { exportarCsv, rutaCarnet } from './api';
import { ModalHcZip } from './hc-zip/ModalHcZip';
import { FilaPaciente, TarjetaPaciente } from './FilaPaciente';
import type { AccionesFila, Permisos } from './piezas';

/**
 * Lista de expedientes: barra (lo elegido y sus acciones en lote · vista en tabla o tarjetas, que se recuerda · CSV e
 * historias en ZIP de lo filtrado), la tabla o las tarjetas y la paginación con «Ir a».
 */
const COLS = 'minmax(15rem, 1.7fr) minmax(8rem, .8fr) minmax(0, 1fr) minmax(0, 1.2fr) minmax(8rem, .8fr) 7.5rem';
const VISTAS = [{ valor: 'tabla', etiqueta: 'Tabla', icono: 'table-2' }, { valor: 'tarjetas', etiqueta: 'Tarjetas', icono: 'layout-grid' }];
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
    ? { titulo: 'Ningún paciente coincide con los filtros', extra: <Boton tamano="sm" icono="rotate-ccw" onClick={limpiar}>Limpiar filtros</Boton> }
    : { titulo: 'Aún no hay pacientes registrados' };
  const props = (i: number) => ({ i, alternar, puede, ...acc });
  const paginacion = !!d?.total && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde} hasta={d.hasta} onIr={irPagina} saltar />;

  return (
    <Lista etiqueta="Lista de pacientes">
      <BarraHerramientas clase="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Alternar etiqueta="Vista de la lista" valor={modo} onCambiar={(v) => setModo(v as typeof modo)} opciones={VISTAS} />
          {/* en la tabla, la casilla va en su cabecera; en tarjetas, aquí */}
          {modo === 'tarjetas' && !!idsPag.length && <Casilla etiqueta="Elegir toda la página" className="items-center pointer-coarse:min-h-12" checked={todosPag ? true : idsPag.some((id) => sel.has(id)) ? 'indeterminate' : false} onCheckedChange={alternarPag} />}
        </div>
        {sel.size > 0 ? (
          <div className="flex min-w-0 flex-wrap items-center gap-2" role="region" aria-label="Acciones con los elegidos">
            <ConteoElegidos n={sel.size} texto={sel.size === 1 ? 'elegido' : 'elegidos'} />
            {puede.hc && <Boton tamano="sm" icono="package" onClick={() => setZip({ ids: [...sel] })}>Descargar historias (ZIP)</Boton>}
            <BotonEnlace tamano="sm" icono="id-card" href={rutaCarnet([...sel])} target="_blank" rel="noopener">Imprimir carnets</BotonEnlace>
            {puede.eliminar && <Boton tamano="sm" variante="danger-ghost" icono="trash-2" onClick={() => void papeleraVarios([...sel]).then((ok) => ok && setSel(new Set()))}>Mover a la papelera</Boton>}
            <Boton tamano="sm" icono="x" onClick={() => setSel(new Set())}>Quitar selección</Boton>
          </div>
        ) : (
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Boton tamano="sm" icono="file-down" ocupado={bajando} disabled={!d?.total} onClick={() => void csv()} title="Todos los pacientes del filtro actual, para abrir en Excel">Exportar CSV</Boton>
            {puede.hc && <Boton tamano="sm" icono="package" disabled={!d?.total} onClick={() => setZip({ filtros: f })} title="Las historias clínicas del filtro actual, hasta 100">Descargar historias (ZIP)</Boton>}
          </div>
        )}
      </BarraHerramientas>

      {error && !d ? <Vacio error icono="wifi-off" titulo="No se pudo cargar la lista de pacientes" detalle={error} extra={<Boton tamano="sm" icono="refresh-cw" onClick={() => void recargar()}>Reintentar</Boton>} />
        : !d ? <Cargando clase="p-4" />
          : !lista.length ? <Vacio icono="users-round" {...vacio} />
            : modo === 'tabla' ? (
              <Tabla etiqueta="Pacientes" cols={COLS} cabeceras={['Paciente', 'Identificación', 'Contacto', 'Seguimiento', 'Expediente']} paginacion={paginacion}
                seleccion={{ todos: todosPag, parcial: !todosPag && idsPag.some((id) => sel.has(id)), alternar: alternarPag }}>
                {lista.map((p, i) => <FilaPaciente key={p.id} p={p} sel={sel.has(p.id)} {...props(i)} />)}
              </Tabla>
            ) : <>
              <div className="grid grid-cols-tarjetas-pac gap-4 p-4">{lista.map((p, i) => <TarjetaPaciente key={p.id} p={p} sel={sel.has(p.id)} {...props(i)} />)}</div>
              {paginacion}
            </>}
      <ModalHcZip pedido={zip} onCerrar={() => setZip(null)} />
    </Lista>
  );
}
