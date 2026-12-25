import { useState } from 'react';
import { Apilado, Boton, Campo, CampoNumero, Icono, Modal, toast } from '@/kit';
import { Kbd } from '@/components/ui/kbd';
import { NUM, PASOS, Paso, QUITAR } from '../piezas';
import * as vt from '../../ventas/api';
import { fmt } from '../Cifras';
import type { LineaPos } from '../api';
import type { Cab } from '../Cabeza';

/** Modales del menú ⋯ del POS (pos-2): descuento a toda la venta, abrir caja y ventas apartadas. */
export function ModalDescuento({ actual, onAplicar, onCerrar }: { actual: number; onAplicar: (pct: number) => void; onCerrar: () => void }) {
  const [v, setV] = useState(actual ? String(actual) : ''), n = Number(v), mal = v === '' || !(n >= 0 && n <= 100);
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Descuento a la venta" subtitulo="Se aplica a cada servicio del recibo, antes del ITBIS." icono="percent" tamano="sm"
      onSubmit={(e) => { e.preventDefault(); if (!mal) onAplicar(n); }}
      pie={<>{actual > 0 && <Boton variante="ghost" icono="x" className={QUITAR} onClick={() => onAplicar(0)}>Quitar descuento</Boton>}
        <Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="check" disabled={mal} onClick={() => !mal && onAplicar(n)}>Aplicar</Boton></>}>
      <Apilado>
        <div className={PASOS} role="group" aria-label="Descuentos frecuentes">
          {[5, 10, 15, 20, 25].map((p) => <Paso key={p} on={n === p} onClick={() => setV(String(p))}>{p}%</Paso>)}
        </div>
        <CampoNumero etiqueta="Otro porcentaje" unidad="%" decimales min={0} max={100} claseEntrada={NUM} valor={v} onCambiar={setV} />
      </Apilado>
    </Modal>
  );
}

export function ModalAbrirCaja({ sugerido, onCerrar }: { sugerido: number; onCerrar: (ok: boolean) => void }) {
  const [fondo, setFondo] = useState(sugerido ? sugerido.toFixed(2) : ''), [notas, setNotas] = useState(''), [oc, setOc] = useState(false);
  const abrir = async (e?: React.FormEvent) => {
    e?.preventDefault(); setOc(true);
    try { toast('ok', (await vt.abrirCaja(Number(fondo) || 0, notas)).mensaje); onCerrar(true); } catch (x) { toast('error', (x as Error).message); } finally { setOc(false); }
  };
  return (
    <Modal abierto onCerrar={() => onCerrar(false)} titulo="Abrir turno de caja" subtitulo="El fondo es el efectivo con el que empiezas." icono="lock-open" tamano="sm" onSubmit={abrir}
      pie={<><Boton variante="ghost" onClick={() => onCerrar(false)}>Cancelar</Boton><Boton variante="primary" icono="lock-open" ocupado={oc} disabled={oc} onClick={() => void abrir()}>Abrir caja</Boton></>}>
      <Apilado>
        <CampoNumero etiqueta="Fondo inicial" unidad="RD$" decimales min={0} claseEntrada={NUM} valor={fondo} autoFocus onCambiar={setFondo} />
        <Campo etiqueta="Notas (opcional)" maxLength={300} value={notas} onChange={(e) => setNotas(e.target.value)} />
      </Apilado>
    </Modal>
  );
}

export interface Apartada { id: number; cuando: Date; cab: Cab; lineas: LineaPos[]; total: number }
export function ModalApartadas({ lista, onRetomar, onBorrar, onCerrar }: { lista: Apartada[]; onRetomar: (a: Apartada) => void; onBorrar: (id: number) => void; onCerrar: () => void }) {
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Ventas apartadas" subtitulo="Solo en esta pantalla: al recargar o cerrar el POS se pierden." icono="circle-pause"
      pie={<Boton variante="ghost" onClick={onCerrar}>Cerrar</Boton>}>
      {!lista.length ? <p className="m-0 text-sm text-muted-foreground">No hay ventas apartadas.</p> : (
        <ul className="m-0 grid list-none gap-2 p-0">
          {lista.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-border px-4 py-3">
              <span className="flex min-w-0 flex-1 basis-40 flex-col"><b className="wrap-anywhere">{a.cab.cliente.nombre}</b>
                <small className="text-muted-foreground">{a.lineas.length} {a.lineas.length === 1 ? 'servicio' : 'servicios'} · {a.cuando.toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' })}</small></span>
              <b className="tabular-nums">RD$ {fmt(a.total)}</b>
              <Boton variante="ghost" icono="trash-2" className={QUITAR} onClick={() => onBorrar(a.id)}>Descartar</Boton>
              <Boton variante="primary" icono="rotate-ccw" onClick={() => onRetomar(a)}>Retomar</Boton>
            </li>))}
        </ul>)}
    </Modal>
  );
}

export const ATAJOS: [string, string][] = [['F2 o /', 'Buscar en el catálogo'], ['F4', 'Cobrar (o emitir a crédito)'], ['F6', 'Descuento a la venta'], ['F7', 'Apartar la venta'], ['F8', 'Nueva venta'], ['Mayús + Intro', 'Cambiar cantidad o precio de la tarjeta enfocada']];
export function ModalAtajos({ onCerrar }: { onCerrar: () => void }) {
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Atajos del teclado" icono="keyboard" tamano="sm" pie={<Boton variante="primary" onClick={onCerrar}>Listo</Boton>}>
      <dl className="m-0 mb-4 grid gap-2">{ATAJOS.map(([k, t]) => <div key={k} className="flex items-baseline gap-4"><dt className="flex-none basis-34 max-xs:basis-26"><Kbd className="h-auto px-2 py-0.5 text-sm">{k}</Kbd></dt><dd className="m-0">{t}</dd></div>)}</dl>
      <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground"><Icono n="hand" /> En pantalla táctil: mantener pulsada una tarjeta cambia su cantidad o su precio.</p>
    </Modal>
  );
}
