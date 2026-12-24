import { Cargando, FalloLinea } from '@/kit';
import { useEffect, useMemo, useState } from 'react';
import type { CitaAgenda } from '@ecovita/shared';
import { useNavigate } from 'react-router-dom';
import { Boton, Icono, Modal, toast } from '@/kit';
import { Seleccion, Campo } from '@/components/ecognia/Campos';
import { Fecha, Hora } from '@/components/ecognia/CamposTiempo';
import { Aviso, NotaCampo, SeccionPanel } from '@/components/ecognia/Bloques';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { Opcional } from '../cita/Opcional';
import { VendedorCobro } from './Vendedor';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_METODOS, enviar, metodosPago, recibo, type RespCobro } from '../api';
import { imprimirRecibo } from '../imprimir';
import { preguntarDuplicado } from './duplicado';
import { diaCorto, dinero, h12 } from '../util';
import { useOpcionesVenta, type ValVendedor } from '../../ventas/doc/Vendedor';

/**
 * Cobrar una cita (cobrar al llegar o al completar) y corregir un cobro (solo administradores), como el CRM: método de
 * pago y la cuenta donde entra el dinero (Efectivo → caja, Transferencia/Tarjeta → banco). Al cobrar se crea el asiento;
 * si falta configuración contable, el cobro queda y se dice exactamente qué falta. Protegido contra doble envío.
 */
/** ag-3: «Ana Ficticia Seguro» → «Ana F.» para el título del modal. */
const corto = (n: string) => {
  const [a = '', b = ''] = n.trim().split(/\s+/);
  return b ? `${a} ${b[0]}.` : a;
};

export interface PedidoCobro {
  cita: CitaAgenda;
  modo: 'cobrar' | 'corregir';
  completar?: boolean;
}
interface Props {
  pedido: PedidoCobro | null;
  onCerrar: () => void;
}
const hoyRd = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);

export async function verRecibo(id: number) {
  try {
    imprimirRecibo(await recibo(id));
  } catch (e) {
    toast('error', e instanceof Error ? e.message : 'No se pudo abrir el recibo.');
  }
}

export function ModalCobro({ pedido, onCerrar }: Props) {
  const { datos, error } = useConsulta(CLAVE_METODOS, metodosPago, { activa: !!pedido, frescoMs: 60_000 });
  const [metodo, setMetodo] = useState(0);
  const [cuenta, setCuenta] = useState('');
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('');
  const [motivo, setMotivo] = useState('');
  const [errMotivo, setErrMotivo] = useState<string | null>(null); // FRM-010: el error va bajo el campo, no en un aviso que se va
  const [ocupado, setOcupado] = useState(false),
    [facturar, setFacturar] = useState(true);
  const { puede } = useAuth(),
    ir = useNavigate(),
    conFactura = puede('puede_crear_facturas');
  useEffect(() => {
    if (datos) setFacturar(datos.facturar !== false);
  }, [datos, pedido]);
  const c = pedido?.cita;
  // fac-1: vendedor y sucursal de la factura (por defecto quien cobra y su sucursal)
  const [vend, setVend] = useState<ValVendedor>({ vendedor_id: 0, sucursal_id: 0 }),
    opc = useOpcionesVenta(conFactura && pedido?.modo !== 'corregir');
  const corregir = pedido?.modo === 'corregir';

  useEffect(() => {
    if (!c) return;
    setMetodo(corregir ? (c.metodo_pago_id ?? 0) : 0);
    setCuenta(
      corregir && c.cuenta_destino_tipo
        ? `${c.cuenta_destino_tipo}:${c.cuenta_destino_tipo === 'caja' ? c.caja_destino_id : c.banco_destino_id}`
        : '',
    );
    setFecha(corregir ? (c.pagado_at ?? c.fecha).slice(0, 10) : '');
    setHora(corregir ? (c.pagado_at ?? c.fecha).slice(11, 16) : '');
    setMotivo('');
  }, [c, corregir]);

  const tipo = datos?.tipos.find((t) => t.id === metodo);
  const cuentas = useMemo(
    () => (datos?.cuentas ?? []).filter((x) => !tipo || tipo.restringe === 'cualquiera' || tipo.restringe === x.tipo),
    [datos, tipo],
  );
  // Al elegir el método, si la cuenta ya no sirve se elige la primera que sí (Efectivo → la caja)
  useEffect(() => {
    if (tipo && !cuentas.some((x) => `${x.tipo}:${x.id}` === cuenta))
      setCuenta(cuentas[0] ? `${cuentas[0].tipo}:${cuentas[0].id}` : '');
  }, [tipo, cuentas, cuenta]);

  const guardar = async () => {
    if (!c || ocupado) return;
    const [t, id] = cuenta.split(':');
    if (!metodo || !t || !id) return toast('warn', 'Elige el método de pago y la cuenta donde entra el dinero.');
    if (corregir && motivo.trim().length < 4) {
      setErrMotivo('Escribe el motivo de la corrección (mínimo 4 caracteres).');
      return document.querySelector<HTMLElement>('[role="dialog"] [aria-invalid="true"]')?.focus();
    }
    setOcupado(true);
    try {
      const datosPago = { id: c.id, metodo_pago_id: metodo, cuenta_destino_tipo: t, cuenta_destino_id: Number(id) };
      const cobro = (extra = {}) =>
        enviar<RespCobro>('cobrar', {
          ...datosPago,
          completar: !!pedido?.completar,
          facturar: conFactura && facturar,
          vendedor_id: vend.vendedor_id || null,
          sucursal_id: vend.sucursal_id || null,
          ...extra,
        });
      let r = corregir
        ? await enviar<RespCobro>('corregir_cobro', { ...datosPago, fecha, hora, motivo: motivo.trim() })
        : await cobro();
      if (!r.ok && r.duplicado) {
        // ag-1b: la ficha nace al cobrar; antes, ¿ya está registrado?
        const x = await preguntarDuplicado(r.duplicado);
        if (!x) return;
        r = await cobro(x);
      }
      onCerrar();
      // qr-3 (Carlos 23-dic-2026, «Siempre, junto con la factura»): el ticket del portal sale solo al cobrar
      if (!corregir) void import('../../docmed/pdf/recibo').then((x) => x.ticketAlCobrar('cita', c.id));
      const f = r.factura;
      toast(
        'ok',
        r.msg,
        corregir
          ? {}
          : f
            ? { accion: { txt: 'Ver factura', fn: () => ir(`/ventas/${f.id}`) }, ms: 10_000 }
            : { accion: { txt: 'Imprimir recibo', fn: () => void verRecibo(c.id) }, ms: 10_000 },
      );
      if (r.factura_error) toast('warn', `El cobro quedó, pero la factura no: ${r.factura_error}`, { ms: 12_000 });
      if (r.asiento?.motivo) toast('warn', `Sin asiento contable: ${r.asiento.motivo}.`, { ms: 12_000 });
      else if (r.asiento?.periodo_ajustado)
        toast('info', 'El período de la cita está cerrado: el asiento se registró con fecha de hoy (con una nota).', {
          ms: 9000,
        });
    } catch (e) {
      toast('error', e instanceof Error ? e.message : 'No se pudo registrar el cobro.');
    } finally {
      setOcupado(false);
    }
  };

  const monto = corregir ? (c?.monto_pagado ?? c?.costo_final ?? 0) : (c?.costo_final ?? 0);
  return (
    <Modal
      abierto={!!pedido}
      onCerrar={onCerrar}
      tamano="sm"
      icono={corregir ? 'receipt-text' : 'banknote'}
      acento="var(--ck-ok, #16a34a)"
      titulo={`${corregir ? 'Corregir el cobro' : pedido?.completar ? 'Cobrar y completar la cita' : 'Cobrar la cita'}${c ? ` de ${corto(c.nombre)}` : ''}`}
      subtitulo={c ? `${diaCorto(c.fecha)}${c.hora ? `, ${h12(c.hora)}` : ''}` : undefined}
      onSubmit={(e) => {
        e.preventDefault();
        void guardar();
      }}
      pie={
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton variante="primary" icono="check" ocupado={ocupado} disabled={!datos} onClick={() => void guardar()}>
            {corregir ? 'Guardar corrección' : `Cobrar ${dinero(c?.costo_final ?? 0)}`}
          </Boton>
        </div>
      }
    >
      {c && (
        <div className="flex min-w-0 flex-col gap-5">
          <section
            aria-label="Monto"
            className="flex flex-col items-center gap-1 rounded-2xl border border-border bg-muted/50 px-4 py-4 text-center"
          >
            <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              {corregir ? 'Monto cobrado' : 'Total a cobrar'}
            </span>
            <b className="text-3xl font-bold tracking-tight text-foreground tabular-nums">{dinero(monto)}</b>
            <span className="max-w-full text-xs break-words text-muted-foreground">
              {c.estudios.map((x) => x.estudio).join(' · ') || c.estudio}
            </span>
            {c.cobertura > 0 && (
              <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-card px-2.5 py-1 text-xs text-foreground shadow-xs">
                <Icono n="shield-plus" className="size-3.5 text-muted-foreground" />
                {c.ars_nombre ?? 'ARS'} cubre <b className="tabular-nums">{dinero(c.cobertura)}</b>
              </span>
            )}
          </section>
          {error && !datos ? (
            <Aviso tono="peligro">{error}</Aviso>
          ) : !datos ? (
            <Cargando n={2} />
          ) : (
            <>
              <SeccionPanel titulo="Método de pago" icono="wallet">
                {datos.tipos.length ? (
                  <GrupoOpciones etiqueta="Método de pago" columnas={2}>
                    {datos.tipos.map((t) => (
                      <Opcion
                        key={t.id}
                        icono={iconoMetodo(t.nombre)}
                        seleccionado={metodo === t.id}
                        onClick={() => setMetodo(t.id)}
                      >
                        {t.nombre}
                      </Opcion>
                    ))}
                  </GrupoOpciones>
                ) : (
                  <Aviso tono="aviso">No hay métodos de pago: créalos en Contabilidad → Tipos de pago.</Aviso>
                )}
                <Seleccion
                  etiqueta="Entra a"
                  opciones={cuentas.map((x) => ({
                    valor: `${x.tipo}:${x.id}`,
                    etiqueta: `${x.nombre} · ${x.detalle}`,
                  }))}
                  valor={cuenta || undefined}
                  deshabilitada={!metodo || !cuentas.length}
                  placeholder={metodo ? 'No hay cuentas para este método' : 'Primero elige el método'}
                  onCambiar={setCuenta}
                />
              </SeccionPanel>
              {corregir && (
                <SeccionPanel titulo="Corrección" icono="pencil">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Fecha etiqueta="Fecha del cobro" max={hoyRd()} valor={fecha} onCambiar={setFecha} />
                    <Hora etiqueta="Hora" paso={1} valor={hora} onCambiar={setHora} />
                  </div>
                  <Campo
                    etiqueta="Motivo"
                    obligatorio
                    maxLength={150}
                    placeholder="Ej.: se cobró por transferencia, no en efectivo"
                    value={motivo}
                    error={errMotivo}
                    onChange={(e) => {
                      setMotivo(e.target.value);
                      setErrMotivo(null);
                    }}
                  />
                  <Aviso tono="info">
                    Si cambia la cuenta, el asiento anterior se cancela y se crea uno nuevo; con la misma cuenta, el
                    asiento no cambia.
                  </Aviso>
                </SeccionPanel>
              )}
              {!corregir && conFactura && (
                <SeccionPanel titulo="Factura" icono="receipt">
                  <Opcional
                    etiqueta="Emitir la factura con su NCF"
                    detalle="El cobro entra también en mi turno de caja"
                    marcado={facturar}
                    onCambiar={setFacturar}
                  />
                  {facturar && <VendedorCobro o={opc} valor={vend} onCambiar={setVend} />}
                </SeccionPanel>
              )}
              {!corregir && (
                <NotaCampo className="items-center">
                  <Icono n="book-open" className="size-3.5 flex-none" /> Se registra el asiento contable y el ingreso en
                  la caja o el banco.
                </NotaCampo>
              )}
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

/** Ícono de cada método de pago por su nombre (los métodos los crea cada empresa). */
function iconoMetodo(n: string) {
  const t = n.toLowerCase();
  if (t.includes('efectivo')) return 'banknote';
  if (t.includes('tarjeta')) return 'credit-card';
  if (t.includes('transfer') || t.includes('depósito') || t.includes('deposito')) return 'arrow-left-right';
  if (t.includes('cheque')) return 'file-text';
  if (t.includes('seguro') || t.includes('ars')) return 'shield-plus';
  return 'wallet';
}
