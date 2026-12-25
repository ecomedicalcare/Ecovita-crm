import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { MOV_BANCO, MOV_CAJA, type TipoCuentaTes } from '@ecovita/shared';
import { AccionesCabecera, Boton, BotonEnlace, CabeceraPagina, Cargando, Celda, CeldaAcciones, CeldaTitulo, Codigo, Fila, Lista, Pagina, Paginacion, Tabla, TarjetasCifra } from '@/kit';
import { Vacio } from '@/components/ecognia/Vacio';
import { SUB } from './clases';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { ModalContabilizar, ModalMov, ModalTransferir } from './Modales';
import '@/estilos/modulos-propios.css';

/**
 * Movimientos de una cuenta de Tesorería (fin-7a): saldo, registrar movimiento, transferir y la lista con su saldo
 * corrido, el asiento de cada uno (o «Contabilizar» si es manual y no lo tiene) y quién lo registró.
 */
const fd = (f: string) => new Date(`${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' });
const COLS = '9rem minmax(14rem, 2fr) 9rem 9rem 8rem 8rem';
const NOMBRE = Object.fromEntries([...MOV_CAJA, ...MOV_BANCO].map(([k, l]) => [k, l]));

export default function PaginaCuenta() {
  const { tipo: t0, id: i0 } = useParams(), tipo: TipoCuentaTes = t0 === 'banco' ? 'banco' : 'caja', id = Number(i0) || 0;
  const [sp, setSp] = useSearchParams(), page = Number(sp.get('p')) || 1, { puede } = useAuth(), editar = puede('puede_editar_contabilidad');
  const k = api.claveMovs(tipo, id, page), { datos: d, error, recargar } = useConsulta(k, () => api.movs(k), { mantener: true });
  const todas = useConsulta(api.CLAVE, api.pagina, { activa: editar }).datos?.cuentas ?? [];
  const [modal, setModal] = useState<'' | 'mov' | 'trf'>(''), [cont, setCont] = useState(0);
  const cerrar = (ok: boolean) => { setModal(''); setCont(0); if (ok) recargar(); };
  const c = d?.cuenta;
  return (
    <Pagina>
      <CabeceraPagina icono={tipo === 'banco' ? 'landmark' : 'coins'} titulo={c?.nombre ?? 'Cuenta'}
        sub={c ? `${tipo === 'banco' ? `${c.detalle} · ${c.tipo_cuenta} · ${c.numero}` : `Caja chica · fondo ${api.dinero(c.fondo)}`}${c.cuenta_contable ? ` · ${c.cuenta_contable}` : ' · sin cuenta contable'}` : ''}
        acciones={<AccionesCabecera celular={[{ ico: 'arrow-left', txt: 'Tesorería', href: '/tesoreria' },
          editar && c?.estatus === 'activo' && { ico: 'arrow-left-right', txt: 'Transferir', fn: () => setModal('trf') }]}><BotonEnlace href="/tesoreria" icono="arrow-left">Tesorería</BotonEnlace>
          {editar && c?.estatus === 'activo' && <><Boton variante="ghost" icono="arrow-left-right" onClick={() => setModal('trf')}>Transferir</Boton>
            <Boton variante="primary" icono="plus" onClick={() => setModal('mov')}>Movimiento</Boton></>}</AccionesCabecera>} />
      {c && <TarjetasCifra etiqueta="La cuenta" cifras={[{ icono: 'wallet', etiqueta: 'Saldo actual', valor: api.dinero(c.saldo), alerta: c.saldo < 0 }, { icono: 'list', etiqueta: 'Movimientos', valor: c.movimientos }]} />}
      <Lista etiqueta="Movimientos">
        {error && !d ? <Vacio caso="error" titulo="No se pudieron cargar los movimientos" detalle={String(error)} onReintentar={recargar} /> : !d ? <Cargando clase="p-4" />
          : !d.items.length ? <Vacio icono="arrow-left-right" titulo="Sin movimientos" detalle="Registra el primero con «Movimiento»." />
            : <Tabla etiqueta="Movimientos" cols={COLS} cabeceras={['Fecha', 'Movimiento', { texto: 'Monto', num: true }, { texto: 'Saldo', num: true }, 'Asiento']}
              paginacion={d.total > 30 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={(d.page - 1) * 30 + 1} hasta={(d.page - 1) * 30 + d.items.length} onIr={(p) => setSp(p > 1 ? { p: String(p) } : {})} />}>
              {d.items.map((m) => <Fila key={m.id}>
                <CeldaTitulo><b>{fd(m.fecha)}</b><small className={SUB}>{m.por}</small></CeldaTitulo>
                <Celda etiqueta="Movimiento"><b>{NOMBRE[m.tipo] ?? m.tipo}</b><small className={SUB}>{[m.descripcion, m.referencia, m.concepto].filter(Boolean).join(' · ') || '—'}</small></Celda>
                <Celda etiqueta="Monto" num><b className={m.signo < 0 ? 'text-destructive-texto' : 'text-ok-texto'}>{m.signo < 0 ? '−' : '+'}{api.dinero(m.monto)}</b></Celda>
                <Celda etiqueta="Saldo" num><b>{api.dinero(m.saldo)}</b></Celda>
                <Celda etiqueta="Asiento">{m.asiento ? <Codigo>{m.asiento}</Codigo> : <small className={SUB}>{m.auto ? 'Del sistema' : 'Sin asiento'}</small>}</Celda>
                <CeldaAcciones>{editar && !m.asiento_id && !m.auto && <Boton variante="ghost" tamano="sm" icono="book-open" onClick={() => setCont(m.id)}>Contabilizar</Boton>}</CeldaAcciones>
              </Fila>)}
            </Tabla>}
      </Lista>
      {modal === 'mov' && c && <ModalMov c={c} onCerrar={cerrar} />}
      {modal === 'trf' && c && <ModalTransferir cuentas={todas} desde={c} onCerrar={cerrar} />}
      {cont > 0 && <ModalContabilizar tipo={tipo} movId={cont} onCerrar={cerrar} />}
    </Pagina>
  );
}
