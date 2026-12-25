import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { precioPorVolumen, type TarifaFila } from '@ecovita/shared';
import { Boton, Modal, money, toast } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';
import { cotizar } from './api-finanzas';
import { ERROR } from '../clases';

interface Opcion { clave: string; item_id: number; tipo: string; nombre: string; catalogo: number; filas: TarifaFila[]; generales: TarifaFila[] }

/** Servicios cotizables: cada servicio · tipo de examen del tarifario, con sus precios por volumen. */
function opcionesDe(tarifas: TarifaFila[]): Opcion[] {
  const m = new Map<string, Opcion>();
  for (const t of tarifas) {
    const k = `${t.item_id}|${t.tipo_examen}`;
    if (!m.has(k)) m.set(k, { clave: k, item_id: t.item_id, tipo: t.tipo_examen, nombre: `${t.servicio}${t.tipo_nombre ? ` · ${t.tipo_nombre}` : ''}`, catalogo: t.precio_catalogo, filas: [], generales: [] });
    m.get(k)!.filas.push(t);
  }
  for (const o of m.values()) o.generales = tarifas.filter((t) => t.item_id === o.item_id && !t.tipo_examen);
  return [...m.values()];
}

/**
 * Nueva cotización para la empresa (empresas-5): se eligen servicios del tarifario y para cuántos empleados (por defecto,
 * los activos); el precio por volumen se ve al instante y el servidor lo vuelve a calcular. Queda en Ventas, lista para
 * el PDF, el envío por correo con su enlace de aceptación y, después, la factura.
 */
export function ModalCotizar({ empresa, tarifas, empleados, abierto, onCerrar }: {
  empresa: number; tarifas: TarifaFila[]; empleados: number; abierto: boolean; onCerrar: () => void;
}) {
  const nav = useNavigate();
  const opciones = useMemo(() => opcionesDe(tarifas), [tarifas]);
  const [sel, setSel] = useState<Record<string, number>>({});
  const [notas, setNotas] = useState('');
  const [error, setError] = useState(''), [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (abierto) { setSel({}); setNotas(''); setError(''); } }, [abierto]);
  const precio = (o: Opcion, n: number) => precioPorVolumen(o.filas, n) ?? precioPorVolumen(o.generales, n) ?? o.catalogo;
  const total = opciones.reduce((a, o) => a + (sel[o.clave] ? precio(o, sel[o.clave]!) * sel[o.clave]! : 0), 0);
  const elegidas = opciones.filter((o) => sel[o.clave]);

  const crear = async () => {
    setError('');
    if (!elegidas.length) return setError('Elige al menos un servicio.');
    setOcupado(true);
    try {
      const r = await cotizar(empresa, { lineas: elegidas.map((o) => ({ item_id: o.item_id, tipo_examen: o.tipo, cantidad: sel[o.clave]! })), notas });
      toast('ok', r.msg); onCerrar(); nav(`/ventas/${r.id}`);
    } catch (x) { setError((x as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} icono="file-pen-line" titulo="Nueva cotización" tamano="lg" subtitulo="Con los precios pactados en el tarifario de la empresa."
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="file-plus" ocupado={ocupado} disabled={!elegidas.length} onClick={() => void crear()}>Crear cotización</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(x) => { x.preventDefault(); void crear(); }}>
        <ul className="m-0 grid list-none gap-1.5 p-0" aria-label="Servicios del tarifario">
          {opciones.map((o) => { const n = sel[o.clave] ?? 0;
            return (
              <li key={o.clave} className="flex min-w-0 flex-wrap items-center gap-3 rounded-lg border border-solid border-border px-3 py-2.5">
                <Casilla className="min-w-0 flex-1 basis-52" checked={!!n} onCheckedChange={(v) => setSel({ ...sel, [o.clave]: v === true ? Math.max(1, empleados) : 0 })}
                  etiqueta={o.nombre} ayuda={o.filas.length > 1 ? `Precio por volumen: ${o.filas.map((f) => `desde ${f.desde}, ${money(f.precio)}`).join(' · ')}` : undefined} />
                {n > 0 && <label className="flex items-center gap-2 text-sm"><span className="text-muted-foreground">Empleados</span>
                  <input type="number" inputMode="numeric" min={1} className="ck-input w-24" aria-label={`Empleados para ${o.nombre}`} value={n}
                    onChange={(x) => setSel({ ...sel, [o.clave]: Math.max(1, Number(x.target.value) || 1) })} /></label>}
                {n > 0 && <span className="ml-auto text-right text-sm tabular-nums"><b>{money(precio(o, n) * n)}</b><small className="block text-muted-foreground">{money(precio(o, n))} c/u</small></span>}
              </li>); })}
        </ul>
        <label className="ck-field m-0"><span className="ck-label">Notas para el cliente</span>
          <textarea className="ck-textarea w-full" rows={2} maxLength={1000} value={notas} onChange={(x) => setNotas(x.target.value)} placeholder="Condiciones, forma de pago, lugar de la jornada…" /></label>
        <p className="m-0 flex flex-wrap items-baseline justify-between gap-2 text-sm text-muted-foreground"><span>Antes de impuestos. La validez sale de Configuraciones.</span>
          <span>Subtotal <b className="text-lg text-foreground tabular-nums">{money(total)}</b></span></p>
        {error && <p className={ERROR} role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
