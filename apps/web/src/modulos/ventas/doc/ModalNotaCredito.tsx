import { useMemo, useState } from 'react';
import { calcularLinea, METODOS_COBRO, redondear2, type DocVenta, type LineaAcreditable, type MetodoCobro } from '@ecovita/shared';
import { Alternar, Apilado, Boton, Campo, Interruptor, Modal, Rotulo, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import * as api from '../api';
import { SUB } from '../clases';

/**
 * Nota de crédito (flu-2 / H3, decisiones de Carlos 27-nov): parcial o total, por unidades o por monto en cada línea de la
 * factura; lo acreditado rebaja primero el saldo y lo que sobra se le devuelve al cliente (método y turno de caja). En las
 * líneas con insumos, la casilla «Devolver al inventario» (marcada en productos, desmarcada en servicios). NCF B04 o E34.
 */
type Modo = 'unidades' | 'monto';
type Fila = { modo: Modo; valor: string; devolver: boolean };

export function ModalNotaCredito({ d, onCerrar }: { d: DocVenta; onCerrar: (ok: boolean) => void }) {
  const dias = Math.floor((Date.now() - Date.parse(`${d.fecha}T12:00:00-04:00`)) / 864e5);
  const vivas = d.acreditables.filter((l) => l.queda_monto > 0.004);
  const [filas, setFilas] = useState<Record<number, Fila>>(() => Object.fromEntries(vivas.map((l) => [l.id, { modo: 'unidades', valor: '', devolver: l.producto }])));
  const [motivo, setMotivo] = useState(''), [metodo, setMetodo] = useState<MetodoCobro>('efectivo'), [oc, setOc] = useState(false);
  const poner = (id: number, p: Partial<Fila>) => setFilas((f) => ({ ...f, [id]: { ...f[id]!, ...p } }));
  const todo = () => setFilas(Object.fromEntries(vivas.map((l) => [l.id, { ...filas[l.id]!, modo: l.queda > 0 ? 'unidades' : 'monto', valor: String(l.queda > 0 ? l.queda : l.queda_monto) }])));
  // Lo que suma cada línea, con el mismo cálculo que la API (packages/shared)
  const monto = (l: LineaAcreditable) => {
    const f = filas[l.id]!, v = redondear2(Number(f.valor) || 0);
    if (!(v > 0)) return 0;
    return f.modo === 'monto' ? v : calcularLinea({ item_id: null, descripcion: '', cantidad: v, precio: l.precio, descuento_pct: l.descuento_pct, impuesto_id: null, impuesto_tasa: l.impuesto_tasa }).total;
  };
  const mal = (l: LineaAcreditable) => { const f = filas[l.id]!, v = Number(f.valor) || 0; return v < 0 || (f.modo === 'unidades' ? v > l.queda : v > l.queda_monto + 0.005); };
  const total = useMemo(() => redondear2(vivas.reduce((a, l) => a + monto(l), 0)), [filas]); // eslint-disable-line react-hooks/exhaustive-deps
  const devuelve = redondear2(Math.max(0, total - Math.max(0, d.saldo)));
  const listo = total > 0 && !vivas.some(mal) && motivo.trim().length >= 5;
  const enviar = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!listo) return;
    setOc(true);
    try {
      const lineas = vivas.filter((l) => monto(l) > 0).map((l) => {
        const f = filas[l.id]!, v = redondear2(Number(f.valor));
        return { linea_id: l.id, ...(f.modo === 'monto' ? { monto: v } : { cantidad: v }), devolver_inventario: f.modo === 'unidades' && l.insumos && f.devolver };
      });
      const r = await api.notaCredito({ factura_id: d.id, motivo, metodo, lineas });
      toast('ok', r.mensaje); onCerrar(true);
    } catch (er) { toast('error', er instanceof Error ? er.message : String(er)); } finally { setOc(false); }
  };
  return (
    <Modal abierto onCerrar={() => onCerrar(false)} titulo={`Nota de crédito a ${d.numero}`} icono="undo-2" onSubmit={enviar}
      subtitulo={`Con su NCF de nota de crédito (${d.ncf.startsWith('E') ? 'E34' : 'B04, o E34 con la facturación electrónica activa'}), que modifica el ${d.ncf}. Queda por acreditar ${api.dinero(redondear2(d.total - d.acreditado), d.moneda)}.`}
      pie={<><Boton variante="ghost" onClick={() => onCerrar(false)}>Cancelar</Boton><Boton variante="primary" onClick={() => enviar()} icono="check" ocupado={oc} disabled={!listo || oc}>
        Emitir nota {total > 0 ? api.dinero(total, d.moneda) : ''}</Boton></>}>
      <Apilado>
        <div className="grid gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2"><Rotulo>Qué se acredita</Rotulo><Boton variante="ghost" tamano="sm" onClick={todo}>Todo lo que queda</Boton></div>
          <ul className="m-0 grid list-none p-0">{vivas.map((l) => {
            const f = filas[l.id]!, err = mal(l);
            return <li key={l.id} className="grid min-w-0 gap-2 border-b border-border py-4 last:border-b-0">
              <div className="grid min-w-0 gap-1"><b className="wrap-anywhere">{l.descripcion}</b><small className={SUB}>{l.queda > 0 ? `Quedan ${l.queda} de ${l.cantidad}` : 'Unidades ya acreditadas'} · {api.dinero(l.queda_monto, d.moneda)} por acreditar</small></div>
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <Alternar etiqueta={`Cómo se acredita ${l.descripcion}`} valor={f.modo} onCambiar={(v) => poner(l.id, { modo: v as Modo, valor: '' })}
                  opciones={[...(l.queda > 0 ? [{ valor: 'unidades', etiqueta: 'Unidades' }] : []), { valor: 'monto', etiqueta: 'Monto' }]} />
                <Input className={cn('w-34 max-w-full flex-none text-right tabular-nums', err && 'border-destructive')} aria-invalid={err || undefined} type="number" min="0" step={f.modo === 'monto' ? '0.01' : '1'} max={f.modo === 'monto' ? l.queda_monto : l.queda} value={f.valor}
                  aria-label={f.modo === 'monto' ? `Monto a acreditar de ${l.descripcion}` : `Unidades a acreditar de ${l.descripcion}`} placeholder="0" onChange={(e) => poner(l.id, { valor: e.target.value })} />
              </div>
              {err && <small className="text-xs text-destructive-texto" role="alert">{f.modo === 'monto' ? `No puede pasar de ${api.dinero(l.queda_monto, d.moneda)}.` : `No puede pasar de ${l.queda} unidades.`}</small>}
              {l.insumos && f.modo === 'unidades' && <Interruptor etiqueta="Devolver al inventario" checked={f.devolver} onChange={(e) => poner(l.id, { devolver: e.target.checked })} />}
            </li>;
          })}</ul>
        </div>
        {devuelve > 0 && <div className="grid gap-2"><Rotulo>Se le devuelven {api.dinero(devuelve, d.moneda)}{total > devuelve ? ` (el resto, ${api.dinero(redondear2(total - devuelve), d.moneda)}, rebaja el saldo)` : ''}</Rotulo>
          <Alternar etiqueta="Cómo se devuelve" valor={metodo} onCambiar={(v) => setMetodo(v as MetodoCobro)} className="flex-wrap"
            opciones={METODOS_COBRO.filter(([v]) => v !== 'seguro').map(([v, e, i]) => ({ valor: v, etiqueta: e, icono: i }))} />
          {metodo === 'efectivo' && <span className={SUB}>Sale de tu turno de caja abierto.</span>}</div>}
        {dias > 30 && d.totales.impuestos > 0 && <Aviso tono="info">La factura tiene {dias} días: el ITBIS de esta nota <b>no rebaja</b> el ITBIS por
          pagar a la DGII (va como gasto y al IT-1, casilla 43).</Aviso>}
        {d.cita_id && total > 0 && total >= redondear2(d.total - d.acreditado) - 0.005 && <Aviso tono="info">Es la nota total de una cita: la cita vuelve
          a <b>pendiente</b> sin cobro, se cancela su estudio en PACS y vuelven sus insumos al inventario.</Aviso>}
        {total > 0 && devuelve === 0 && <p className={`${SUB} m-0`}>No se devuelve dinero: la nota rebaja el saldo pendiente de la factura.</p>}
        <Campo etiqueta="Motivo" obligatorio maxLength={200} value={motivo} placeholder="Por ejemplo: el estudio no se realizó" onChange={(e) => setMotivo(e.target.value)} />
      </Apilado>
    </Modal>
  );
}
