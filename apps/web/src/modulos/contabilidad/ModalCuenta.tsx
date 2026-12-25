import { useState } from 'react';
import { TIPOS_CUENTA_CTB, type CuentaCtb, type TipoCuentaCtb } from '@ecovita/shared';
import { Alternar, Apilado, Boton, Campo, CampoControl, Interruptor, Modal, Seleccion, toast } from '@/kit';
import { NOTA } from '../tesoreria/clases';
import * as api from './api';

/**
 * Crear o editar una cuenta (fin-8a): código, nombre, tipo (la naturaleza se propone sola: activo, costo y gasto deudoras;
 * pasivo, patrimonio e ingreso acreedoras; se cambia para cuentas «contra»), cuenta padre del mismo tipo, si recibe
 * movimientos o es de agrupación, y el saldo de apertura.
 */
export function ModalCuenta({ inicial, cuentas, onCerrar }: { inicial: Partial<CuentaCtb>; cuentas: CuentaCtb[]; onCerrar: (ok: boolean) => void }) {
  const [f, setF] = useState({ codigo: inicial.id ? inicial.codigo ?? '' : inicial.codigo ? `${inicial.codigo}` : '', nombre: inicial.nombre ?? '', tipo: (inicial.tipo ?? 'gasto') as TipoCuentaCtb,
    naturaleza: inicial.naturaleza ?? 'deudora', padre_id: inicial.padre_id ?? 0, movimiento: inicial.movimiento ?? true, saldo_inicial: inicial.saldo_inicial ? String(inicial.saldo_inicial) : '' });
  const [oc, setOc] = useState(false);
  const padres = cuentas.filter((c) => c.tipo === f.tipo && c.id !== inicial.id && !c.lineas);
  const ponTipo = (t: TipoCuentaCtb) => setF({ ...f, tipo: t, naturaleza: TIPOS_CUENTA_CTB.find(([k]) => k === t)![2], padre_id: 0 });
  const ir = async () => {
    setOc(true);
    try { toast('ok', (await api.guardarCuenta({ ...f, id: inicial.id ?? 0, saldo_inicial: Number(f.saldo_inicial.replace(/,/g, '')) || 0 })).mensaje); onCerrar(true); }
    catch (e) { toast('error', (e as Error).message); } finally { setOc(false); }
  };
  return (
    <Modal abierto onCerrar={() => onCerrar(false)} titulo={inicial.id ? `Cuenta ${inicial.codigo}` : 'Nueva cuenta'} subtitulo={inicial.lineas ? `Tiene ${inicial.lineas} movimiento(s): el tipo no se cambia` : undefined} icono="list-tree"
      onSubmit={(e) => { e.preventDefault(); void ir(); }}
      pie={<><Boton variante="ghost" onClick={() => onCerrar(false)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={oc} disabled={oc || !f.codigo.trim() || f.nombre.trim().length < 2} onClick={() => void ir()}>Guardar</Boton></>}>
      <Apilado>
        <CampoControl etiqueta="Tipo"><Alternar etiqueta="Tipo de cuenta" valor={f.tipo} onCambiar={(v) => ponTipo(v as TipoCuentaCtb)}
          opciones={TIPOS_CUENTA_CTB.map(([k, l, , ic]) => ({ valor: k, etiqueta: l, icono: ic }))} /></CampoControl>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Campo etiqueta="Código" obligatorio maxLength={20} placeholder="620118" value={f.codigo} onChange={(e) => setF({ ...f, codigo: e.target.value.replace(/\s+/g, '') })} />
          <Campo etiqueta="Nombre" obligatorio className="sm:col-span-2" maxLength={150} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
          <Seleccion etiqueta="Cuenta padre" className="sm:col-span-2" valor={String(f.padre_id || '')} onCambiar={(v) => setF({ ...f, padre_id: Number(v) || 0 })}
            opciones={[{ valor: '', etiqueta: '— Ninguna (cuenta de primer nivel)' }, ...padres.map((c) => ({ valor: String(c.id), etiqueta: `${c.codigo} — ${c.nombre}` }))]} />
          <Seleccion etiqueta="Naturaleza" valor={f.naturaleza} onCambiar={(v) => setF({ ...f, naturaleza: v as 'deudora' | 'acreedora' })}
            opciones={[{ valor: 'deudora', etiqueta: 'Deudora (aumenta por el Debe)' }, { valor: 'acreedora', etiqueta: 'Acreedora (aumenta por el Haber)' }]} />
          <Campo etiqueta="Saldo de apertura" claseEntrada="text-right tabular-nums" inputMode="decimal" placeholder="0.00" value={f.saldo_inicial} onChange={(e) => setF({ ...f, saldo_inicial: e.target.value.replace(/[^\d.,-]/g, '') })} />
          <div className="flex items-end sm:col-span-2"><Interruptor etiqueta="Recibe movimientos (si no, es de agrupación)" checked={f.movimiento} onChange={(e) => setF({ ...f, movimiento: e.target.checked })} /></div>
        </div>
        <p className={NOTA}>Las cuentas «contra» van con la naturaleza al revés de su tipo: depreciación acumulada (activo, acreedora) o descuentos sobre ventas (ingreso, deudora).</p>
      </Apilado>
    </Modal>
  );
}
