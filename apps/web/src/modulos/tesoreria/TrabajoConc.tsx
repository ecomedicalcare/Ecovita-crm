import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { LineaExtracto } from '@ecovita/shared';
import { Apilado, Boton, BotonIcono, Cargando, Icono, Modal, Seleccion, Tarjeta, confirmar, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { NOTA, RENGLONES, SUB, TITULO, tono } from './clases';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * Pantalla de trabajo de una conciliación (fin-7d1): el cuadre (banco ± tránsito contra libro ± lo no registrado), las
 * líneas del extracto con su estado y acciones (emparejar con un movimiento del mismo monto, registrar lo que falta,
 * ignorar, soltar) y los movimientos del libro que el banco aún no refleja. Cerrar solo con diferencia cero.
 */
const fd = (f: string) => new Date(`${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short' });
const EST = { pendiente: ['Pendiente', 'warn'], emparejada: ['Emparejada', 'ok'], creada: ['Registrada', 'info'], ignorada: ['Ignorada', ''] } as const;

/** Columna del cuadre: rótulo, la cifra grande, el detalle y el resultado con su raya arriba. */
const CUADRE = 'grid min-w-0 content-start gap-1 rounded-lg border border-border px-4 py-2 [&>small]:text-xs [&>small]:font-bold [&>small]:tracking-wide [&>small]:text-muted-foreground [&>small]:uppercase [&>b]:text-xl [&>b]:tabular-nums [&>span]:text-sm [&>span]:text-muted-foreground [&>em]:mt-1 [&>em]:border-t [&>em]:border-border [&>em]:pt-1 [&>em]:font-extrabold [&>em]:not-italic [&>em]:tabular-nums';
/** Renglón de una línea del extracto o del libro. */
const LINEA = 'flex min-w-0 flex-wrap items-center gap-2 rounded-lg border border-border px-2 py-2';

export function TrabajoConc({ id }: { id: number }) {
  const { puede } = useAuth(), editar = puede('puede_editar_contabilidad'), ir = useNavigate();
  const { datos: d, error, recargar } = useConsulta(`/api/tesoreria/conciliacion?id=${id}`, () => api.conciliacion(id), { mantener: true });
  const cat = useConsulta('/api/tesoreria/catalogo', api.catalogo, { activa: editar }).datos;
  const [eleg, setEleg] = useState(0), [reg, setReg] = useState<LineaExtracto | null>(null), [contra, setContra] = useState(0), [oc, setOc] = useState(false);
  const hacer = async (fn: () => Promise<{ mensaje: string }>) => { setOc(true); try { toast('ok', (await fn()).mensaje); setEleg(0); await recargar(); } catch (e) { toast('error', (e as Error).message); } finally { setOc(false); } };
  if (error && !d) return <Tarjeta><Vacio caso="error" titulo="No se pudo cargar la conciliación" detalle={String(error)} onReintentar={recargar} /></Tarjeta>;
  if (!d) return <Cargando />;
  const k = d.conciliacion, r = d.resumen, abierta = k.estado === 'abierta' && editar, cuadra = Math.abs(r.diferencia) < 0.005;
  const libres = d.libro.filter((m) => !m.emparejado);
  const acc = async (a: 'cerrar' | 'reabrir' | 'eliminar') => {
    if (a !== 'cerrar' && !(await confirmar({ title: a === 'eliminar' ? '¿Eliminar esta conciliación?' : '¿Reabrir la conciliación?', text: a === 'eliminar' ? 'Se descartan las líneas importadas; el libro no cambia.' : 'Los movimientos dejan de estar conciliados hasta que la cierres otra vez.', icon: 'warning', confirmButtonText: a === 'eliminar' ? 'Eliminar' : 'Reabrir' })).isConfirmed) return;
    await hacer(() => api.concAccion(id, a));
    if (a === 'eliminar') ir('/tesoreria?tab=conciliacion');
  };
  const linea = (monto: number) => <b className={cn('tabular-nums', monto < 0 ? 'text-destructive-texto' : 'text-ok-texto')}>{api.dinero(monto)}</b>;
  return (
    <>
      <Tarjeta aria-label="Cuadre" clase="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className={CUADRE}><small>Saldo según el banco</small><b>{api.dinero(r.saldo_extracto)}</b>
          <span>+ depósitos en tránsito {api.dinero(r.transito_entradas)}</span><span>− retiros/cheques en tránsito {api.dinero(r.transito_salidas)}</span>
          <em>= {api.dinero(r.banco_ajustado)}</em></div>
        <div className={CUADRE}><small>Saldo según el libro</small><b>{api.dinero(r.saldo_libros)}</b>
          <span>± lo que el banco registró y el libro no {api.dinero(r.banco_sin_libro)}</span>
          <em>= {api.dinero(r.libros_ajustado)}</em></div>
        <div className={cn(CUADRE, cuadra ? 'border-ok bg-ok/8 [&>b]:text-ok-texto' : 'border-destructive bg-destructive/6 [&>b]:text-destructive-texto')}><small>Diferencia</small><b>{cuadra ? 'Cuadra' : api.dinero(r.diferencia)}</b>
          <span>{k.pendientes ? `${k.pendientes} línea(s) pendientes` : 'Todas las líneas resueltas'}</span>
          {abierta && <div className="mt-2 flex flex-wrap gap-2"><Boton variante="ghost" tamano="sm" icono="wand-sparkles" disabled={oc} onClick={() => void hacer(() => api.concAuto(id))}>Emparejar solas</Boton>
            <Boton variante="primary" tamano="sm" icono="lock" disabled={oc || !cuadra || k.pendientes > 0} onClick={() => void acc('cerrar')}>Cerrar conciliación</Boton></div>}
          {k.estado === 'cerrada' && editar && <div className="mt-2 flex flex-wrap gap-2"><Boton variante="ghost" tamano="sm" icono="lock-open" onClick={() => void acc('reabrir')}>Reabrir</Boton></div>}</div>
      </Tarjeta>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-ts-conc">
        <Tarjeta aria-label="Extracto del banco" apilada>
          <h2 className={TITULO}><Icono n="file-text" /> Extracto del banco <small className={SUB}>{d.lineas.length} líneas</small></h2>
          <ul className={RENGLONES}>{d.lineas.map((l) => { const [t, tn] = EST[l.estado], cand = libres.filter((m) => Math.abs(m.monto - l.monto) < 0.005); return (
            <li key={l.id} className={cn(LINEA, l.estado === 'pendiente' && 'border-aviso/55', l.estado === 'ignorada' && 'opacity-55')}>
              <div className="grid min-w-0 flex-1 basis-48"><b className="truncate text-sm">{fd(l.fecha)} · {l.descripcion || 'Sin descripción'}</b><small className={cn(SUB, 'truncate')}>{l.referencia && `Ref. ${l.referencia} · `}{l.mov ? `↔ ${l.mov}` : ''}</small></div>
              {linea(l.monto)}
              <Insignia tono={tono(tn)}>{t}{l.auto ? ' · sola' : ''}</Insignia>
              {abierta && <span className="ml-auto flex gap-1">{l.estado === 'pendiente' ? <>
                <BotonIcono icono="link" etiqueta="Emparejar con un movimiento" onClick={() => setEleg(eleg === l.id ? 0 : l.id)} />
                <BotonIcono icono="plus" etiqueta="Registrar en el libro" onClick={() => { setReg(l); setContra(0); }} />
                <BotonIcono icono="eye-off" etiqueta="Ignorar" onClick={() => void hacer(() => api.concLinea({ linea_id: l.id, accion: 'ignorar' }))} /></>
                : l.estado === 'ignorada' ? <BotonIcono icono="undo-2" etiqueta="Volver a pendiente" onClick={() => void hacer(() => api.concLinea({ linea_id: l.id, accion: 'volver' }))} />
                  : <BotonIcono icono="x" etiqueta="Soltar" onClick={() => void hacer(() => api.concLinea({ linea_id: l.id, accion: 'soltar' }))} />}</span>}
              {eleg === l.id && <div className="flex basis-full flex-wrap gap-2 pt-1">{cand.length ? cand.map((m) => <Boton key={m.id} variante="ghost" tamano="sm" onClick={() => void hacer(() => api.concLinea({ linea_id: l.id, accion: 'emparejar', movimiento_id: m.id }))}>
                {fd(m.fecha)} · {m.descripcion || m.tipo} · {api.dinero(m.monto)}</Boton>) : <small className={SUB}>No hay movimientos libres de {api.dinero(l.monto)}: regístralo con «+».</small>}</div>}
            </li>); })}</ul>
        </Tarjeta>
        <Tarjeta aria-label="Libro sin emparejar" apilada>
          <h2 className={TITULO}><Icono n="book-open" /> En el libro y no en el extracto <small className={SUB}>{libres.length}</small></h2>
          {!libres.length ? <p className={NOTA}>Todo el libro hasta el corte está en el extracto.</p> : <ul className={RENGLONES}>{libres.map((m) => (
            <li key={m.id} className={LINEA}><div className="grid min-w-0 flex-1 basis-40"><b className="truncate text-sm">{fd(m.fecha)} · {m.descripcion || m.tipo}</b><small className={SUB}>{m.referencia && `Ref. ${m.referencia}`}</small></div>
              {linea(m.monto)}<Insignia>En tránsito</Insignia></li>))}</ul>}
          <p className={NOTA}>Normal: cheques que el beneficiario no ha cobrado o depósitos que el banco acredita al día siguiente. Si es un error del libro, corrígelo en la <Link className="font-semibold text-primary dark:text-primary-claro" to={`/tesoreria/banco/${k.banco_id}`}>cuenta</Link>.</p>
        </Tarjeta>
      </div>
      {abierta && <div className="flex justify-end"><Boton variante="ghost" tamano="sm" icono="trash-2" onClick={() => void acc('eliminar')}>Eliminar esta conciliación</Boton></div>}
      {reg && <Modal abierto onCerrar={() => setReg(null)} titulo="Registrar en el libro" subtitulo={`${fd(reg.fecha)} · ${reg.descripcion} · ${api.dinero(reg.monto)}`} icono="plus"
        pie={<><Boton variante="ghost" onClick={() => setReg(null)}>Cancelar</Boton><Boton variante="primary" icono="check" ocupado={oc} onClick={() => void hacer(() => api.concLinea({ linea_id: reg.id, accion: 'registrar', contrapartida_id: contra })).then(() => setReg(null))}>Registrar</Boton></>}>
        <Apilado>
          <p className={NOTA}>Se crea un {reg.monto < 0 ? 'cargo' : 'crédito'} en la cuenta con la fecha del extracto. Elige la contrapartida (p. ej. «Gastos bancarios» o «Intereses ganados») para crear también su asiento.</p>
          <Seleccion etiqueta="Contrapartida" valor={String(contra || '')} onCambiar={(v) => setContra(Number(v) || 0)}
            opciones={[{ valor: '', etiqueta: 'Sin asiento por ahora' }, ...(cat?.cuentas ?? []).map((c) => ({ valor: String(c.id), etiqueta: `${c.codigo} · ${c.nombre}` }))]} />
        </Apilado>
      </Modal>}
    </>
  );
}
