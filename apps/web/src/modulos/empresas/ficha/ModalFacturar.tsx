import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { precioPorVolumen, type FinanzasEmpresa, type PendienteFacturar } from '@ecovita/shared';
import { Alternar, Boton, Modal, fecha, money, nf, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { clavePendientes, facturar, pendientes } from './api-finanzas';
import { CAMPOS, ERROR } from '../clases';

const MES = new Intl.DateTimeFormat('es-DO', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const nombreMes = (m: string) => MES.format(new Date(`${m}-15T12:00:00Z`)).replace(/^./, (c) => c.toUpperCase());

/** Líneas que saldrán: una por servicio · tipo de examen, con el precio estimado del tarifario (el servidor lo recalcula). */
function lineasDe(filas: PendienteFacturar[], d: FinanzasEmpresa) {
  const m = new Map<string, { nombre: string; n: number; item: number | null; tipo: string }>();
  for (const f of filas) {
    const k = `${f.item_id}|${f.tipo_examen}`, g = m.get(k);
    if (g) g.n += f.atendidos; else m.set(k, { nombre: `${f.servicio || 'Sin servicio'}${f.tipo_nombre ? ` · ${f.tipo_nombre}` : ''}`, n: f.atendidos, item: f.item_id, tipo: f.tipo_examen });
  }
  return [...m.values()].map((l) => {
    const del = d.tarifas.filter((t) => t.item_id === l.item);
    const precio = precioPorVolumen(del.filter((t) => t.tipo_examen === l.tipo), l.n) ?? precioPorVolumen(del.filter((t) => !t.tipo_examen), l.n) ?? del[0]?.precio_catalogo ?? null;
    return { ...l, precio };
  });
}

/**
 * Factura consolidada (empresas-6): por una jornada o por todas las jornadas de un mes, con los empleados atendidos que
 * aún no se cobraron. Lleva la orden de compra del cliente y queda en borrador en Ventas para revisarla y emitirla con su
 * comprobante de crédito fiscal; el anexo por empleado se descarga desde la lista de facturas.
 */
export function ModalFacturar({ empresa, d, abierto, onCerrar }: { empresa: number; d: FinanzasEmpresa; abierto: boolean; onCerrar: () => void }) {
  const nav = useNavigate();
  const { datos } = useConsulta(clavePendientes(empresa), () => pendientes(empresa), { activa: abierto });
  const filas = useMemo(() => datos?.filas ?? [], [datos]);
  const meses = useMemo(() => [...new Set(filas.map((f) => f.fecha.slice(0, 7)))], [filas]);
  const [modo, setModo] = useState<'jornada' | 'mes'>('jornada'), [jornada, setJornada] = useState(0), [mes, setMes] = useState('');
  const [oc, setOc] = useState(''), [notas, setNotas] = useState(''), [error, setError] = useState(''), [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (abierto) { setOc(''); setNotas(''); setError(''); } }, [abierto]);
  useEffect(() => { if (filas.length) { setJornada((j) => (filas.some((f) => f.jornada_id === j) ? j : filas[0]!.jornada_id)); setMes((m) => (meses.includes(m) ? m : meses[0]!)); } }, [filas, meses]);
  const elegidas = filas.filter((f) => (modo === 'jornada' ? f.jornada_id === jornada : f.fecha.startsWith(mes)));
  const lineas = lineasDe(elegidas, d), sinServicio = elegidas.some((f) => !f.item_id);
  const total = lineas.reduce((a, l) => a + (l.precio ?? 0) * l.n, 0), empleados = elegidas.reduce((a, f) => a + f.atendidos, 0);

  const crear = async () => {
    setError(''); setOcupado(true);
    try {
      const r = await facturar(empresa, { modo, jornada_id: modo === 'jornada' ? jornada : 0, mes: modo === 'mes' ? mes : '', orden_compra: oc, notas });
      toast('ok', r.msg); onCerrar(); nav(`/ventas/${r.id}`);
    } catch (x) { setError((x as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} icono="receipt" titulo="Facturar a la empresa" tamano="lg" subtitulo="Junta a los empleados atendidos que aún no se facturaron."
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="file-plus" ocupado={ocupado} disabled={!elegidas.length || sinServicio} onClick={() => void crear()}>Crear factura en borrador</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(x) => { x.preventDefault(); void crear(); }}>
        {!datos ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : !filas.length ? <p className="m-0 text-sm text-muted-foreground">No hay empleados atendidos por facturar.</p> : <>
          <Alternar etiqueta="Qué facturar" valor={modo} onCambiar={(v) => setModo(v as 'jornada' | 'mes')}
            opciones={[{ valor: 'jornada', etiqueta: 'Una jornada', icono: 'calendar-check' }, { valor: 'mes', etiqueta: 'Un mes', icono: 'calendar-range' }]} />
          <div className={CAMPOS}>
            {modo === 'jornada'
              ? <label className="ck-field"><span className="ck-label">Jornada</span>
                  <select className="ck-select" value={jornada} onChange={(x) => setJornada(Number(x.target.value))}>
                    {filas.map((f) => <option key={f.jornada_id} value={f.jornada_id}>{f.nombre} · {fecha(f.fecha)} · {nf(f.atendidos)} {f.atendidos === 1 ? 'atendido' : 'atendidos'}</option>)}</select></label>
              : <label className="ck-field"><span className="ck-label">Mes</span>
                  <select className="ck-select" value={mes} onChange={(x) => setMes(x.target.value)}>
                    {meses.map((m) => <option key={m} value={m}>{nombreMes(m)}</option>)}</select></label>}
            <label className="ck-field"><span className="ck-label">Orden de compra del cliente</span>
              <input className="ck-input" maxLength={60} value={oc} onChange={(x) => setOc(x.target.value)} placeholder="Opcional" /></label>
          </div>
          <ul className="m-0 grid list-none gap-1.5 p-0" aria-label="Líneas de la factura">
            {lineas.map((l) => (
              <li key={`${l.item}|${l.tipo}`} className="flex min-w-0 flex-wrap items-center gap-3 rounded-lg border border-solid border-border px-3 py-2.5">
                <span className="min-w-0 flex-1 basis-52 text-sm font-semibold">{l.nombre}</span>
                <span className="text-sm text-muted-foreground tabular-nums">{nf(l.n)} × {l.precio === null ? 'precio del catálogo' : money(l.precio)}</span>
                {l.precio !== null && <b className="ml-auto text-sm tabular-nums">{money(l.precio * l.n)}</b>}
              </li>))}
          </ul>
          {sinServicio && <p className={ERROR} role="alert">Alguna jornada no tiene servicio del catálogo: ábrela en Jornadas y elige qué se cobra.</p>}
          <label className="ck-field m-0"><span className="ck-label">Notas para el cliente</span>
            <textarea className="ck-textarea w-full" rows={2} maxLength={800} value={notas} onChange={(x) => setNotas(x.target.value)} placeholder="Condiciones o forma de pago" /></label>
          <p className="m-0 flex flex-wrap items-baseline justify-between gap-2 text-sm text-muted-foreground">
            <span>{nf(empleados)} {empleados === 1 ? 'empleado' : 'empleados'} · antes de impuestos; el comprobante se elige al emitir.</span>
            <span>Subtotal <b className="text-lg text-foreground tabular-nums">{money(total)}</b></span></p>
        </>}
        {error && <p className={ERROR} role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
