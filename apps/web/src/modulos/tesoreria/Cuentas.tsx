import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { CuentaTes, TipoCuentaTes } from '@ecovita/shared';
import { BotonIcono, Boton, Cargando, Icono, MiniMedidor, Tarjeta, TarjetasCifra, confirmar, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { CajaIcono, Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { RENGLON, RENGLONES, SUB, TITULO } from './clases';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { ModalCuenta, ModalTransferir } from './Modales';

/**
 * Tesorería › Cuentas (fin-7a) = Bancos y Caja Chica de la Contabilidad del CRM: el dinero de la clínica de un vistazo
 * (saldo en bancos y en cajas, entradas y salidas del mes), las cuentas con su saldo y su último movimiento, transferir
 * entre cuentas y la papelera. Cada tarjeta abre sus movimientos.
 */
const fd = (f: string | null) => (f ? new Date(`${f.slice(0, 10)}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short' }) : 'sin movimientos');

export function Cuentas() {
  const { puede } = useAuth(), { datos: d, recargar } = useConsulta(api.CLAVE, api.pagina, { mantener: true });
  const [cuenta, setCuenta] = useState<(Partial<CuentaTes> & { tipo: TipoCuentaTes }) | null>(null), [trf, setTrf] = useState(false), [pap, setPap] = useState(false);
  const crear = puede('puede_crear_contabilidad'), editar = puede('puede_editar_contabilidad');
  const hacer = async (c: { tipo: TipoCuentaTes; id: number; nombre: string }, a: string) => {
    if (a === 'eliminar' && !(await confirmar({ title: `¿Enviar «${c.nombre}» a la papelera?`, confirmButtonText: 'Enviar a la papelera' })).isConfirmed) return;
    try { toast('ok', (await api.accion(c.tipo, c.id, a)).mensaje); recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  const cerrar = (ok: boolean) => { setCuenta(null); setTrf(false); if (ok) recargar(); };
  const p = d?.pulso, dn = (n?: number) => (n === undefined ? '—' : api.dinero(n));
  return (
    <>
      <TarjetasCifra etiqueta="De un vistazo" cifras={[
        { icono: 'landmark', etiqueta: 'En bancos', valor: dn(p?.bancos) }, { icono: 'coins', etiqueta: 'En cajas chicas', valor: dn(p?.cajas) },
        { icono: 'arrow-down-to-line', etiqueta: 'Entró este mes', valor: dn(p?.entradasMes) }, { icono: 'arrow-up-right', etiqueta: 'Salió este mes', valor: dn(p?.salidasMes) }]}
        extra={(editar || crear) && <div className="ml-auto flex flex-wrap items-center justify-end gap-2 self-center">
          {editar && d && d.cuentas.length > 1 && <Boton variante="ghost" icono="arrow-left-right" onClick={() => setTrf(true)}>Transferir</Boton>}
          {crear && <Boton variante="primary" icono="plus" onClick={() => setCuenta({ tipo: 'banco' })}>Nueva cuenta</Boton>}</div>} />
      {p && p.sinCuentaContable > 0 && <Aviso tono="aviso">{p.sinCuentaContable} cuenta{p.sinCuentaContable === 1 ? '' : 's'} sin cuenta contable: sus movimientos no podrán tener asiento.</Aviso>}
      {!d ? <Cargando /> : !d.cuentas.length
        ? <Tarjeta><Vacio icono="landmark" titulo="Todavía no hay cuentas" detalle="Agrega las cuentas de banco y las cajas chicas de la clínica." /></Tarjeta>
        : (['banco', 'caja'] as const).map((t) => d.cuentas.some((c) => c.tipo === t) && <section key={t} className="grid gap-4" aria-label={t === 'banco' ? 'Bancos' : 'Cajas chicas'}>
          <h2 className={TITULO}><Icono n={t === 'banco' ? 'landmark' : 'coins'} /> {t === 'banco' ? 'Bancos' : 'Cajas chicas'}</h2>
          <div className="grid grid-cols-ts-cuentas gap-4">{d.cuentas.filter((c) => c.tipo === t).map((c) => (
            <Tarjeta key={`${t}${c.id}`} como="article" clase={cn('relative grid content-start gap-2 transition-transform duration-200 animable:hover:-translate-y-0.5', c.estatus === 'inactivo' && 'opacity-60')}>
              <Link to={`/tesoreria/${t}/${c.id}`} className="ts-cubre focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" aria-label={`Ver movimientos de ${c.nombre}`} />
              <header className="flex min-w-0 items-center gap-2"><CajaIcono icono={t === 'banco' ? 'landmark' : 'coins'} tamano="lg" /><div className="grid min-w-0"><b className="truncate">{t === 'banco' ? c.detalle : c.nombre}</b>
                <small className={SUB}>{t === 'banco' ? `${c.tipo_cuenta || 'Cuenta'} ···${c.numero.slice(-4)} · ${c.moneda}` : `Fondo ${api.dinero(c.fondo)}`}</small></div></header>
              <b className={cn('text-2xl font-extrabold tabular-nums', c.saldo < 0 && 'text-destructive-texto')}>{api.dinero(c.saldo)}</b>
              {t === 'caja' && c.fondo > 0 && <MiniMedidor valor={Math.max(0, c.saldo)} total={c.fondo} />}
              <footer className="flex flex-wrap items-center gap-2"><small className={cn(SUB, 'flex-1 basis-32')}>{c.movimientos} movimiento{c.movimientos === 1 ? '' : 's'} · último {fd(c.ultimo)}</small>{c.estatus === 'inactivo' && <Insignia>Inactiva</Insignia>}
                {!c.cuenta_contable_id && <Insignia tono="aviso">Sin cuenta contable</Insignia>}</footer>
              {editar && <div className="relative z-2 flex justify-end gap-2">
                <BotonIcono icono="pencil" etiqueta="Editar" onClick={() => setCuenta(c)} />
                <BotonIcono icono={c.estatus === 'activo' ? 'pause' : 'play'} etiqueta={c.estatus === 'activo' ? 'Inactivar' : 'Reactivar'} onClick={() => void hacer(c, c.estatus === 'activo' ? 'inactivar' : 'reactivar')} />
                {!c.movimientos && <BotonIcono icono="trash-2" tono="danger" etiqueta="Enviar a la papelera" onClick={() => void hacer(c, 'eliminar')} />}</div>}
            </Tarjeta>))}</div>
        </section>)}
      {d && d.papelera.length > 0 && <section className="grid justify-items-start gap-2"><Boton variante="ghost" tamano="sm" icono="trash-2" aria-expanded={pap} onClick={() => setPap(!pap)}>Papelera ({d.papelera.length})</Boton>
        {pap && <ul className={cn(RENGLONES, 'w-full')}>{d.papelera.map((x) => <li key={`${x.tipo}${x.id}`} className={RENGLON}><span className="grid min-w-0"><b>{x.nombre}</b><small className={SUB}>{x.detalle}</small></span>
          {editar && <Boton variante="ghost" tamano="sm" icono="undo-2" onClick={() => void hacer(x, 'restaurar')}>Restaurar</Boton>}</li>)}</ul>}</section>}
      {cuenta && <ModalCuenta inicial={cuenta} onCerrar={cerrar} />}
      {trf && d && <ModalTransferir cuentas={d.cuentas} onCerrar={cerrar} />}
    </>
  );
}
