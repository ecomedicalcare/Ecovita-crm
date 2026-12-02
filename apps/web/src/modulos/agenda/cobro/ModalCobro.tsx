import { COBRO } from '../clasesPaneles';
import { cn } from '@/lib/utils';
import { FORM, horario } from '../cita/clases';
import { useEffect, useMemo, useState } from 'react';
import type { CitaAgenda } from '@ecovita/shared';
import { useNavigate } from 'react-router-dom';
import { Boton, Icono, Interruptor, Modal, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_METODOS, enviar, metodosPago, recibo, type RespCobro } from '../api';
import { imprimirRecibo } from '../imprimir';
import { preguntarDuplicado } from './duplicado';
import { diaCorto, dinero, h12 } from '../util';
import '@/kit/estilos/modulos/agenda.css';
import '@/kit/estilos/modulos/historia.css';
import { CamposVendedor, useOpcionesVenta, type ValVendedor } from '../../ventas/doc/Vendedor';

/**
 * Cobrar una cita (cobrar al llegar o al completar) y corregir un cobro (solo administradores), como el CRM: método de
 * pago y la cuenta donde entra el dinero (Efectivo → caja, Transferencia/Tarjeta → banco). Al cobrar se crea el asiento;
 * si falta configuración contable, el cobro queda y se dice exactamente qué falta. Protegido contra doble envío.
 */
/** ag-3: «Ana Ficticia Seguro» → «Ana F.» para el título del modal. */
const corto = (n: string) => { const [a = '', b = ''] = n.trim().split(/\s+/); return b ? `${a} ${b[0]}.` : a; };

export interface PedidoCobro { cita: CitaAgenda; modo: 'cobrar' | 'corregir'; completar?: boolean }
interface Props { pedido: PedidoCobro | null; onCerrar: () => void }
const hoyRd = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);

export async function verRecibo(id: number) {
  try { imprimirRecibo(await recibo(id)); } catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo abrir el recibo.'); }
}

export function ModalCobro({ pedido, onCerrar }: Props) {
  const { datos, error } = useConsulta(CLAVE_METODOS, metodosPago, { activa: !!pedido, frescoMs: 60_000 });
  const [metodo, setMetodo] = useState(0);
  const [cuenta, setCuenta] = useState('');
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('');
  const [motivo, setMotivo] = useState('');
  const [ocupado, setOcupado] = useState(false), [facturar, setFacturar] = useState(true);
  const { puede } = useAuth(), ir = useNavigate(), conFactura = puede('puede_crear_facturas');
  useEffect(() => { if (datos) setFacturar(datos.facturar !== false); }, [datos, pedido]);
  const c = pedido?.cita;
  // fac-1: vendedor y sucursal de la factura (por defecto quien cobra y su sucursal)
  const [vend, setVend] = useState<ValVendedor>({ vendedor_id: 0, sucursal_id: 0 }), opc = useOpcionesVenta(conFactura && pedido?.modo !== 'corregir');
  const corregir = pedido?.modo === 'corregir';

  useEffect(() => {
    if (!c) return;
    setMetodo(corregir ? c.metodo_pago_id ?? 0 : 0);
    setCuenta(corregir && c.cuenta_destino_tipo ? `${c.cuenta_destino_tipo}:${c.cuenta_destino_tipo === 'caja' ? c.caja_destino_id : c.banco_destino_id}` : '');
    setFecha(corregir ? (c.pagado_at ?? c.fecha).slice(0, 10) : '');
    setHora(corregir ? (c.pagado_at ?? c.fecha).slice(11, 16) : '');
    setMotivo('');
  }, [c, corregir]);

  const tipo = datos?.tipos.find((t) => t.id === metodo);
  const cuentas = useMemo(() => (datos?.cuentas ?? []).filter((x) => !tipo || tipo.restringe === 'cualquiera' || tipo.restringe === x.tipo), [datos, tipo]);
  // Al elegir el método, si la cuenta ya no sirve se elige la primera que sí (Efectivo → la caja)
  useEffect(() => { if (tipo && !cuentas.some((x) => `${x.tipo}:${x.id}` === cuenta)) setCuenta(cuentas[0] ? `${cuentas[0].tipo}:${cuentas[0].id}` : ''); }, [tipo, cuentas, cuenta]);

  const guardar = async () => {
    if (!c || ocupado) return;
    const [t, id] = cuenta.split(':');
    if (!metodo || !t || !id) return toast('warn', 'Elige el método de pago y la cuenta donde entra el dinero.');
    if (corregir && motivo.trim().length < 4) return toast('warn', 'Escribe el motivo de la corrección (mínimo 4 caracteres).');
    setOcupado(true);
    try {
      const datosPago = { id: c.id, metodo_pago_id: metodo, cuenta_destino_tipo: t, cuenta_destino_id: Number(id) };
      const cobro = (extra = {}) => enviar<RespCobro>('cobrar', { ...datosPago, completar: !!pedido?.completar, facturar: conFactura && facturar, vendedor_id: vend.vendedor_id || null, sucursal_id: vend.sucursal_id || null, ...extra });
      let r = corregir ? await enviar<RespCobro>('corregir_cobro', { ...datosPago, fecha, hora, motivo: motivo.trim() }) : await cobro();
      if (!r.ok && r.duplicado) { // ag-1b: la ficha nace al cobrar; antes, ¿ya está registrado?
        const x = await preguntarDuplicado(r.duplicado);
        if (!x) return;
        r = await cobro(x);
      }
      onCerrar();
      const f = r.factura;
      toast('ok', r.msg, corregir ? {} : f ? { accion: { txt: 'Ver factura', fn: () => ir(`/ventas/${f.id}`) }, ms: 10_000 } : { accion: { txt: 'Imprimir recibo', fn: () => void verRecibo(c.id) }, ms: 10_000 });
      if (r.factura_error) toast('warn', `El cobro quedó, pero la factura no: ${r.factura_error}`, { ms: 12_000 });
      if (r.asiento?.motivo) toast('warn', `Sin asiento contable: ${r.asiento.motivo}.`, { ms: 12_000 });
      else if (r.asiento?.periodo_ajustado) toast('info', 'El período de la cita está cerrado: el asiento se registró con fecha de hoy (con una nota).', { ms: 9000 });
    } catch (e) {
      toast('error', e instanceof Error ? e.message : 'No se pudo registrar el cobro.');
    } finally { setOcupado(false); }
  };

  return (
    <Modal abierto={!!pedido} onCerrar={onCerrar} tamano="sm" icono={corregir ? 'receipt-text' : 'banknote'} acento="var(--ck-ok, #16a34a)"
      titulo={`${corregir ? 'Corregir el cobro' : pedido?.completar ? 'Cobrar y completar la cita' : 'Cobrar la cita'}${c ? ` de ${corto(c.nombre)}` : ''}`}
      subtitulo={c ? `${diaCorto(c.fecha)}${c.hora ? `, ${h12(c.hora)}` : ''}${c.cobertura > 0 ? ` · paga el paciente ${dinero(c.costo_final)} (${c.ars_nombre ?? 'ARS'} cubre ${dinero(c.cobertura)})` : ''}` : undefined}
      onSubmit={(e) => { e.preventDefault(); void guardar(); }}
      pie={<div className="ck-modal__foot-r">
        <Boton onClick={onCerrar}>Cancelar</Boton>
        <Boton variante="primary" icono="check" ocupado={ocupado} disabled={!datos} onClick={() => void guardar()}>{corregir ? 'Guardar corrección' : `Cobrar ${dinero(c?.costo_final ?? 0)}`}</Boton>
      </div>}>
      {c && (
        <div className={COBRO.raiz}>
          <p className={COBRO.monto}><small>{corregir ? 'Monto cobrado' : 'Total a cobrar'}</small><b>{dinero(corregir ? c.monto_pagado ?? c.costo_final ?? 0 : c.costo_final ?? 0)}</b>
            <span>{c.estudios.map((x) => x.estudio).join(' · ') || c.estudio}</span></p>
          {error && !datos ? <p className="hc-err" role="alert">{error}</p> : !datos ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : (<>
            <fieldset className={COBRO.seccion}>
              <legend>Método de pago</legend>
              <div className={COBRO.metodos} role="radiogroup" aria-label="Método de pago">
                {datos.tipos.map((t) => (
                  <button key={t.id} type="button" role="radio" aria-checked={metodo === t.id} className={horario(metodo === t.id, true)} onClick={() => setMetodo(t.id)}>{t.nombre}</button>
                ))}
              </div>
              {!datos.tipos.length && <p className="ck-hint">No hay métodos de pago: créalos en Contabilidad → Tipos de pago.</p>}
            </fieldset>
            <label className="ck-field"><span className="ck-label">Entra a</span>
              <select className="ck-select" value={cuenta} onChange={(e) => setCuenta(e.target.value)} disabled={!metodo}>
                {!cuentas.length && <option value="">{metodo ? 'No hay cuentas para este método' : 'Primero elige el método'}</option>}
                {cuentas.map((x) => <option key={`${x.tipo}:${x.id}`} value={`${x.tipo}:${x.id}`}>{x.nombre} · {x.detalle}</option>)}
              </select>
            </label>
            {corregir && (<>
              <div className={cn('ck-grid', FORM.campos)}>
                <label className="ck-field"><span className="ck-label">Fecha del cobro</span><input type="date" className="ck-input" max={hoyRd()} value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
                <label className="ck-field"><span className="ck-label">Hora</span><input type="time" className="ck-input" value={hora} onChange={(e) => setHora(e.target.value)} /></label>
              </div>
              <label className="ck-field"><span className="ck-label">Motivo <span className="req">*</span></span>
                <input className="ck-input" maxLength={150} placeholder="Ej.: se cobró por transferencia, no en efectivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} /></label>
              <p className="ck-hint"><Icono n="info" /> Si cambia la cuenta, el asiento anterior se cancela y se crea uno nuevo; con la misma cuenta, el asiento no cambia.</p>
            </>)}
            {!corregir && conFactura && <Interruptor etiqueta="Emitir la factura con su NCF (y el cobro en mi turno de caja)" checked={facturar} onChange={(e) => setFacturar(e.target.checked)} />}
            {!corregir && conFactura && facturar && <div className={cn('ck-grid', FORM.campos)}><CamposVendedor o={opc} ids="ag-cobro" valor={vend} onCambiar={setVend} /></div>}
            {!corregir && <p className="ck-hint"><Icono n="book-open" /> Se registra el asiento contable y el ingreso en la caja o el banco.</p>}
          </>)}
        </div>
      )}
    </Modal>
  );
}
