import { useEffect, useState } from 'react';
import type { TarifaFila } from '@ecovita/shared';
import { Boton, Modal, money, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { catalogo } from '../../ventas/api';
import { guardarTarifa } from './api-finanzas';
import { CAMPOS, ERROR } from '../clases';

const VACIA = { item_id: 0, servicio: '', precio_catalogo: 0, tipo_examen: '', desde: 1, precio: 0, notas: '' };

/**
 * Un precio del tarifario de la empresa (empresas-5): el servicio del catálogo, el tipo de examen (o todos), desde cuántos
 * empleados aplica (precio por volumen) y el precio pactado, con el del catálogo al lado para ver el descuento.
 */
export function ModalTarifa({ empresa, tarifa, tipos, abierto, onCerrar }: {
  empresa: number; tarifa: TarifaFila | null; tipos: { clave: string; nombre: string }[]; abierto: boolean; onCerrar: () => void;
}) {
  const [f, setF] = useState(VACIA);
  const [buscar, setBuscar] = useState('');
  const [error, setError] = useState(''), [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    if (!abierto) return;
    setError(''); setBuscar('');
    setF(tarifa ? { item_id: tarifa.item_id, servicio: tarifa.servicio, precio_catalogo: tarifa.precio_catalogo, tipo_examen: tarifa.tipo_examen, desde: tarifa.desde, precio: tarifa.precio, notas: tarifa.notas } : VACIA);
  }, [abierto, tarifa]);
  const { datos: cat } = useConsulta(`/api/ventas/catalogo?q=${encodeURIComponent(buscar)}`, () => catalogo(buscar), { activa: abierto && !f.item_id });
  const descuento = f.precio_catalogo > 0 && f.precio < f.precio_catalogo ? Math.round((1 - f.precio / f.precio_catalogo) * 100) : 0;

  const guardar = async () => {
    setError('');
    if (!f.item_id) return setError('Elige el servicio del catálogo.');
    setOcupado(true);
    try { toast('ok', (await guardarTarifa(empresa, tarifa?.id ?? 0, { item_id: f.item_id, tipo_examen: f.tipo_examen, desde: Number(f.desde), precio: Number(f.precio), notas: f.notas })).msg); onCerrar(); }
    catch (x) { setError((x as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} icono="tags" titulo={tarifa ? 'Cambiar precio' : 'Agregar precio'} subtitulo="Precio pactado con la empresa para un servicio del catálogo."
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(x) => { x.preventDefault(); void guardar(); }}>
        {f.item_id ? <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-solid border-border px-3 py-2.5">
            <span className="min-w-0"><b className="block truncate">{f.servicio}</b><small className="text-muted-foreground">Catálogo: {money(f.precio_catalogo)}</small></span>
            {!tarifa && <Boton variante="ghost" tamano="sm" icono="repeat" onClick={() => setF({ ...f, item_id: 0, servicio: '' })}>Cambiar</Boton>}
          </div>
          : <div className="ck-apilado">
            <label className="ck-field m-0"><span className="ck-label">Servicio del catálogo</span>
              <input type="search" className="ck-input w-full" placeholder="Busca por nombre o código…" value={buscar} onChange={(x) => setBuscar(x.target.value)} /></label>
            <ul className="m-0 grid max-h-56 list-none gap-0.5 overflow-auto p-0" aria-label="Servicios">
              {cat?.items.map((it) => <li key={it.id}><button type="button" className="flex w-full min-w-0 items-center justify-between gap-2 rounded-lg border-0 bg-transparent px-2.5 py-2 text-left text-sm text-foreground hover:bg-marca/8"
                onClick={() => setF({ ...f, item_id: it.id, servicio: it.nombre, precio_catalogo: it.precio, precio: f.precio || it.precio })}>
                <span className="min-w-0 truncate">{it.nombre}</span><span className="flex-none tabular-nums text-muted-foreground">{money(it.precio)}</span></button></li>)}
            </ul>
          </div>}
        <div className={CAMPOS}>
          <label className="ck-field"><span className="ck-label">Tipo de examen</span>
            <select className="ck-select w-full" value={f.tipo_examen} onChange={(x) => setF({ ...f, tipo_examen: x.target.value })}>
              <option value="">Todos</option>{tipos.map((t) => <option key={t.clave} value={t.clave}>{t.nombre}</option>)}</select></label>
          <label className="ck-field"><span className="ck-label">Desde (empleados)</span>
            <input type="number" inputMode="numeric" min={1} className="ck-input" value={f.desde} onChange={(x) => setF({ ...f, desde: Number(x.target.value) })} /></label>
          <label className="ck-field"><span className="ck-label">Precio pactado (RD$)</span>
            <input type="number" inputMode="decimal" min={0} step="0.01" className="ck-input" value={f.precio} onChange={(x) => setF({ ...f, precio: Number(x.target.value) })} /></label>
          <label className="ck-field"><span className="ck-label">Notas</span><input className="ck-input" maxLength={300} value={f.notas} onChange={(x) => setF({ ...f, notas: x.target.value })} /></label>
        </div>
        <p className="m-0 text-sm text-muted-foreground">{f.desde > 1 ? `Aplica cuando se cotizan ${f.desde} empleados o más.` : 'Aplica desde el primer empleado.'}{descuento ? ` ${descuento} % menos que el catálogo.` : ''}</p>
        {error && <p className={ERROR} role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
