import { useMemo, useState } from 'react';
import { calcularLinea, METODOS_COBRO, redondear2, type DocVenta, type LineaAcreditable, type MetodoCobro } from '@ecovita/shared';
import { Alternar, Boton, Interruptor, Modal, toast } from '@/kit';
import * as api from '../api';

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
      <div className="ck-apilado">
        <div className="ck-field">
          <span className="ck-lbl vt-nc__cab">Qué se acredita <Boton variante="ghost" tamano="sm" onClick={todo}>Todo lo que queda</Boton></span>
          <ul className="vt-nc">{vivas.map((l) => {
            const f = filas[l.id]!;
            return <li key={l.id} className={mal(l) ? 'is-mal' : ''}>
              <div className="vt-nc__t"><b>{l.descripcion}</b><small>{l.queda > 0 ? `Quedan ${l.queda} de ${l.cantidad}` : 'Unidades ya acreditadas'} · {api.dinero(l.queda_monto, d.moneda)} por acreditar</small></div>
              <div className="vt-nc__c">
                <Alternar etiqueta={`Cómo se acredita ${l.descripcion}`} valor={f.modo} onCambiar={(v) => poner(l.id, { modo: v as Modo, valor: '' })}
                  opciones={[...(l.queda > 0 ? [{ valor: 'unidades', etiqueta: 'Unidades' }] : []), { valor: 'monto', etiqueta: 'Monto' }]} />
                <input className="ck-input vt-num" type="number" min="0" step={f.modo === 'monto' ? '0.01' : '1'} max={f.modo === 'monto' ? l.queda_monto : l.queda} value={f.valor}
                  aria-label={f.modo === 'monto' ? `Monto a acreditar de ${l.descripcion}` : `Unidades a acreditar de ${l.descripcion}`} placeholder="0" onChange={(e) => poner(l.id, { valor: e.target.value })} />
              </div>
              {l.insumos && f.modo === 'unidades' && <Interruptor etiqueta="Devolver al inventario" checked={f.devolver} onChange={(e) => poner(l.id, { devolver: e.target.checked })} />}
            </li>;
          })}</ul>
        </div>
        {devuelve > 0 && <div className="ck-field"><span className="ck-lbl">Se le devuelven {api.dinero(devuelve, d.moneda)}{total > devuelve ? ` (el resto, ${api.dinero(redondear2(total - devuelve), d.moneda)}, rebaja el saldo)` : ''}</span>
          <Alternar etiqueta="Cómo se devuelve" valor={metodo} onCambiar={(v) => setMetodo(v as MetodoCobro)} className="vt-metodos"
            opciones={METODOS_COBRO.filter(([v]) => v !== 'seguro').map(([v, e, i]) => ({ valor: v, etiqueta: e, icono: i }))} />
          {metodo === 'efectivo' && <span className="ck-hint">Sale de tu turno de caja abierto.</span>}</div>}
        {dias > 30 && d.totales.impuestos > 0 && <p className="ck-hint vt-nc__cita">La factura tiene {dias} días: el ITBIS de esta nota <b>no rebaja</b> el ITBIS por
          pagar a la DGII (va como gasto y al IT-1, casilla 43).</p>}
        {d.cita_id && total > 0 && total >= redondear2(d.total - d.acreditado) - 0.005 && <p className="ck-hint vt-nc__cita">Es la nota total de una cita: la cita vuelve
          a <b>pendiente</b> sin cobro, se cancela su estudio en PACS y vuelven sus insumos al inventario.</p>}
        {total > 0 && devuelve === 0 && <p className="ck-hint">No se devuelve dinero: la nota rebaja el saldo pendiente de la factura.</p>}
        <label className="ck-field"><span className="ck-lbl">Motivo</span><input className="ck-input" maxLength={200} value={motivo} placeholder="Por ejemplo: el estudio no se realizó"
          onChange={(e) => setMotivo(e.target.value)} /></label>
      </div>
    </Modal>
  );
}
