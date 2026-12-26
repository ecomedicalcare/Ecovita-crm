import { useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { useSalirSinGuardar } from '@/components/ecognia/Formulario';
import { useNavigate } from 'react-router-dom';
import { calcularTotales, type ClienteVenta, type DocVenta, type LineaVenta } from '@ecovita/shared';
import { Boton, CampoArea, Fecha, Icono, Seleccion, Tarjeta, confirmar, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { Cliente, type Atendido } from './Cliente';
import { nuevoUuid } from '../../pos/api';
import { Lineas, lineaDeItem, lineaVacia } from './Lineas';
import { Resumen } from './Resumen';
import { VistaVivo } from './VistaVivo';
import { CamposVendedor, nombresVendedor, useOpcionesVenta, type ValVendedor } from './Vendedor';
import { Rejilla } from './Rejilla';
import { SUB, TITULO } from '../clases';

/**
 * Editor de una factura en borrador o de una cotización: cliente, líneas, fecha, tipo de comprobante y notas, con el
 * resumen en vivo. «Guardar» deja el borrador; «Emitir» guarda y luego toma el número y el NCF (no se puede deshacer:
 * después solo se anula). Una cotización se guarda ya numerada y se convierte en factura desde su vista.
 */
const hoy = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
interface F { tipo: 'factura' | 'cotizacion'; cliente: ClienteVenta | null; fecha: string; vence: string; ncf_tipo_id: number; moneda: string; notas: string; lineas: LineaVenta[]; atendido: Atendido; vend: ValVendedor }

export function Editor({ doc, tipo, paciente = 0, item }: { doc?: DocVenta; tipo: 'factura' | 'cotizacion'; paciente?: number; item?: { id: number; q: string } }) {
  const ir = useNavigate(), cat = useConsulta('/api/ventas/catalogo', () => api.catalogo(''));
  const imps = cat.datos?.impuestos ?? [];
  const [f, setF] = useState<F>(() => doc ? {
    tipo: doc.tipo === 'cotizacion' ? 'cotizacion' : 'factura', fecha: doc.fecha, vence: doc.vence ?? '', ncf_tipo_id: doc.ncf_tipo_id ?? 0, moneda: doc.moneda, notas: doc.notas,
    cliente: { tipo: doc.contacto_id ? 'contacto' : doc.paciente_id ? 'paciente' : 'final', id: doc.contacto_id ?? doc.paciente_id, nombre: doc.cliente_nombre, rnc: doc.cliente_rnc,
      correo: doc.cliente_correo, telefono: doc.cliente_telefono, tipo_ncf: '', dias_credito: 0 },
    lineas: doc.lineas.map(({ item_id, descripcion, cantidad, precio, descuento_pct, impuesto_id, impuesto_tasa, medico_id, cita }) => ({ item_id, descripcion, cantidad, precio, descuento_pct,
      impuesto_id, impuesto_tasa, medico_id: medico_id ?? null, cita: !!cita })),
    atendido: doc.paciente_atendido_id ? { id: doc.paciente_atendido_id, nombre: doc.paciente_atendido ?? '' } : null,
    vend: { vendedor_id: doc.vendedor_id ?? 0, sucursal_id: doc.sucursal_id ?? 0 },
  } : { tipo, cliente: null, fecha: hoy(), vence: '', ncf_tipo_id: 0, moneda: 'DOP', notas: '', lineas: [], atendido: null, vend: { vendedor_id: 0, sucursal_id: 0 } });
  const opc = useOpcionesVenta();
  // ag-4 / H9: un documento nuevo lleva su UUID: si la red corta la respuesta y se reintenta, no se crea otro borrador
  const [uuid] = useState(() => (doc ? '' : nuevoUuid()));
  const [ocupado, setOcupado] = useState<'' | 'guardar' | 'emitir'>(''), [sucio, setSucio] = useState(false);
  const tc = useConsulta(`/api/ventas/tasa?moneda=${f.moneda}&fecha=${f.fecha}`, () => api.tasa(f.moneda, f.fecha), { activa: f.moneda !== 'DOP' });
  useEffect(() => { if (cat.datos && !f.lineas.length) setF((x) => ({ ...x, lineas: [lineaVacia(cat.datos!.impuestos)] })); }, [cat.datos]); // eslint-disable-line react-hooks/exhaustive-deps
  // Desde la ficha del paciente (/ventas/nueva?paciente=ID): el cliente ya elegido
  // map-2b: desde Caja › Por facturar (…&item=ID&q=nombre): la línea del mapeo ya puesta
  useEffect(() => {
    if (!item || doc || !cat.datos) return;
    void api.catalogo(item.q).then((r) => { const it = r.items.find((x) => x.id === item.id); if (it) setF((x) => ({ ...x, lineas: [{ ...lineaVacia(cat.datos!.impuestos), ...lineaDeItem(it, cat.datos!.impuestos) }] })); });
  }, [cat.datos]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (paciente && !doc) void api.clientePaciente(paciente).then((c) => c && setF((x) => (x.cliente ? x : { ...x, cliente: c }))); }, [paciente]); // eslint-disable-line react-hooks/exhaustive-deps
  // Cambios sin guardar: pregunta al recargar, al cerrar y al ir a otra pantalla del CRM (BTN-002)
  useSalirSinGuardar(sucio);
  const poner = <K extends keyof F>(k: K, v: F[K]) => { setF((x) => ({ ...x, [k]: v })); setSucio(true); };
  const { totales, lineas: calc } = useMemo(() => calcularTotales(f.lineas), [f.lineas]);
  const cot = f.tipo === 'cotizacion';
  // Lo que se va escribiendo, como documento, para la vista previa en vivo (el número y el NCF llegan al emitir)
  const vivo: DocVenta = useMemo(() => ({ id: doc?.id ?? 0, tipo: f.tipo, estado: 'borrador', numero: doc?.numero || (cot ? 'Cotización (al guardar)' : 'Se asigna al emitir'), ncf: '',
    cliente_nombre: f.cliente?.nombre || 'Cliente por elegir', cliente_rnc: f.cliente?.rnc ?? '', fecha: f.fecha, vence: f.vence || null, total: totales.total, pagado: 0, saldo: totales.total,
    moneda: f.moneda, items: calc.length, contacto_id: null, paciente_id: null, cliente_correo: f.cliente?.correo ?? '', cliente_telefono: f.cliente?.telefono ?? '', ncf_tipo_id: f.ncf_tipo_id || null,
    ncf_tipo: cat.datos?.tipos.find((t) => t.id === f.ncf_tipo_id)?.nombre ?? '', notas: f.notas, lineas: calc.filter((l) => l.descripcion.trim() || l.precio), totales, cobros: [], envios: [],
    token: '', emitida_en: null, por: '', motivo_anulacion: '', documento_origen: '', acreditado: 0, notas_credito: [], acreditables: [], documento_origen_id: null, codigo_modificacion: null, cita_id: null, ...nombresVendedor(opc, f.vend) }), [f, calc, totales, cot, doc, cat.datos, opc]);

  const guardar = async (emitir: boolean) => {
    if (!f.cliente) { toast('error', 'Elige el cliente (o consumidor final).'); return; }
    if (emitir && !(await confirmar({ title: '¿Emitir la factura?', html: `Se le asigna su número y su comprobante fiscal (NCF) por <b>${api.dinero(totales.total, f.moneda)}</b>. Después ya no se edita: solo se anula.`, confirmButtonText: 'Emitir', icon: 'question' })).isConfirmed) return;
    setOcupado(emitir ? 'emitir' : 'guardar');
    try {
      const r = await api.guardar({ id: doc?.id ?? 0, uuid, tipo: f.tipo, cliente: f.cliente, fecha: f.fecha, vence: f.vence, ncf_tipo_id: f.ncf_tipo_id || null, moneda: f.moneda, notas: f.notas,
        paciente_atendido_id: f.atendido?.id ?? null, vendedor_id: f.vend.vendedor_id || null, sucursal_id: f.vend.sucursal_id || null,
        lineas: f.lineas.filter((l) => l.descripcion.trim() || l.precio) });
      flushSync(() => setSucio(false)); // ya guardado: la navegación de abajo no pregunta
      if (emitir) { const e = await api.emitir(r.id); toast('ok', e.cita ? `${e.mensaje} Su cita quedó en la Agenda.` : e.mensaje); } else toast('ok', r.mensaje);
      ir(`/ventas/${r.id}`, { replace: true });
    } catch (e) { toast('error', e instanceof Error ? e.message : String(e)); } finally { setOcupado(''); }
  };

  /** BTN-003: un borrador sin número ni NCF se descarta (la API lo borra con deleted_at). */
  const descartar = async () => {
    if (!doc || !(await confirmar({ title: '¿Descartar el borrador?', text: 'Se quita de Ventas. No tiene número ni comprobante fiscal.', confirmButtonText: 'Descartar', icon: 'warning' })).isConfirmed) return;
    try { toast('ok', (await api.descartarBorrador(doc.id)).mensaje); flushSync(() => setSucio(false)); ir('/ventas?vista=borradores', { replace: true }); } catch (e) { toast('error', e instanceof Error ? e.message : String(e)); }
  };

  return (
    <Rejilla lateral={<>
      <Resumen t={totales} moneda={f.moneda} titulo={cot ? 'Cotización' : 'Factura'}>
        {cot ? <Boton variante="primary" icono="save" ocupado={ocupado === 'guardar'} disabled={!!ocupado} onClick={() => guardar(false)}>Guardar cotización</Boton> : <>
          <Boton variante="primary" icono="send" ocupado={ocupado === 'emitir'} disabled={!!ocupado || !(totales.total > 0)} onClick={() => guardar(true)}>Emitir factura</Boton>
          <Boton variante="ghost" icono="save" ocupado={ocupado === 'guardar'} disabled={!!ocupado} onClick={() => guardar(false)}>Guardar borrador</Boton>
          {doc?.estado === 'borrador' && <Boton variante="danger-ghost" icono="trash-2" disabled={!!ocupado} onClick={() => void descartar()}>Descartar borrador</Boton>}</>}
        {sucio && <p className={cn(SUB, 'm-0 flex items-center justify-center gap-1 [&>svg]:size-3 [&>svg]:text-aviso-texto')}><Icono n="circle-dot" /> Cambios sin guardar</p>}
      </Resumen>
      <VistaVivo doc={vivo} /></>}>
      <Cliente valor={f.cliente} onCambiar={(c) => { poner('cliente', c); poner('atendido', null); }} atendido={f.atendido} onAtendido={cot ? undefined : (a) => poner('atendido', a)} />
      <Tarjeta aria-label="Datos del documento" clase="gap-4">
        <h2 className={TITULO}><Icono n="calendar" /> Datos {cot ? 'de la cotización' : 'de la factura'}</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Fecha etiqueta="Fecha" valor={f.fecha} onCambiar={(v) => poner('fecha', v)} />
          <Fecha etiqueta={cot ? 'Válida hasta' : 'Vence'} valor={f.vence} min={f.fecha} placeholder="Sin vencimiento" onCambiar={(v) => poner('vence', v)} />
          {!cot && <Seleccion etiqueta="Comprobante" valor={String(f.ncf_tipo_id)} onCambiar={(v) => poner('ncf_tipo_id', Number(v))}
            opciones={[{ valor: '0', etiqueta: 'Automático (según el cliente)' }, ...(cat.datos?.tipos ?? []).map((t) => ({ valor: String(t.id), etiqueta: `${t.codigo} · ${t.nombre}` }))]} />}
          <Seleccion etiqueta="Moneda" valor={f.moneda} onCambiar={(v) => poner('moneda', v)}
            opciones={[{ valor: 'DOP', etiqueta: 'Peso dominicano (RD$)' }, { valor: 'USD', etiqueta: 'Dólar (USD)' }, { valor: 'EUR', etiqueta: 'Euro (EUR)' }]} />
          <CamposVendedor o={opc} valor={f.vend} onCambiar={(v) => setF((x) => ({ ...x, vend: v }))} />
        </div>
        {f.moneda !== 'DOP' && <p className={cn('m-0 flex items-center gap-1 text-xs', tc.datos && !tc.datos.tasa ? 'text-destructive-texto' : 'text-muted-foreground')}><Icono n="trending-up" /> {!tc.datos ? 'Buscando la tasa…' : tc.datos.tasa
          ? `Tasa ${f.moneda} ${tc.datos.tasa.venta.toLocaleString('es-DO', { maximumFractionDigits: 4 })} (del ${tc.datos.tasa.fecha}): el total equivale a ${api.dinero(totales.total * tc.datos.tasa.venta)}.`
          : `No hay tasa del ${f.moneda} para esa fecha: regístrala en Tesorería › Tasas de cambio antes de guardar.`}</p>}
        {!cot && !f.vence && <p className={cn(SUB, 'm-0')}>Si no pones vencimiento, se calcula al emitir con los días de crédito del cliente (de contado si no tiene).</p>}
      </Tarjeta>
      <Lineas lineas={f.lineas} impuestos={imps} moneda={f.moneda} onCambiar={(l) => poner('lineas', l)} medicos={cat.datos?.medicos} conPaciente={f.cliente?.tipo === 'paciente' || !!f.cliente?.paciente_id || !!f.atendido} />
      <Tarjeta aria-label="Notas" clase="gap-4">
        <h2 className={TITULO}><Icono n="sticky-note" /> Notas para el cliente</h2>
        <CampoArea rows={3} maxLength={1000} value={f.notas} placeholder="Condiciones de pago, cuenta para transferencia, aclaraciones… (salen en el documento)" aria-label="Notas para el cliente" onChange={(e) => poner('notas', e.target.value)} />
      </Tarjeta>
    </Rejilla>
  );
}
