import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { TIPOS_CUENTA_CTB, type CuentaCtb } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, Icono, confirmar, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { ModalCuenta } from './ModalCuenta';

/**
 * Contabilidad › Plan de cuentas (fin-8a): árbol por código (abrir y cerrar grupos), filtro por tipo y búsqueda, saldo de
 * cada cuenta (los grupos suman sus subcuentas), totales por tipo y la ecuación contable (Activo = Pasivo + Patrimonio +
 * Resultado). Crear subcuentas, editar, ver su mayor, activar / desactivar y eliminar (si nunca se usó). Vacío: catálogo base.
 */
export function PlanCuentas() {
  const { puede } = useAuth(), crear = puede('puede_crear_contabilidad'), editar = puede('puede_editar_contabilidad'), ir = useNavigate();
  const { datos: d, error, recargar } = useConsulta('/api/contabilidad/cuentas', api.cuentas, { mantener: true });
  const [tipo, setTipo] = useState(''), [q, setQ] = useState(''), [abiertos, setAbiertos] = useState<Set<number> | null>(null), [form, setForm] = useState<Partial<CuentaCtb> | null>(null);
  const items = d?.items ?? [];
  const hijos = useMemo(() => { const m = new Map<number | null, CuentaCtb[]>(); for (const c of items) m.set(c.padre_id, [...(m.get(c.padre_id) ?? []), c]); return m; }, [items]);
  const abiertas = abiertos ?? new Set(items.filter((c) => c.nivel <= 1).map((c) => c.id));
  const raiz = items.filter((c) => !c.padre_id || !items.some((p) => p.id === c.padre_id));
  const filtrando = !!q.trim() || !!tipo, t = q.trim().toLowerCase();
  const visibles: CuentaCtb[] = filtrando ? items.filter((c) => (!tipo || c.tipo === tipo) && (!t || `${c.codigo} ${c.nombre}`.toLowerCase().includes(t)))
    : (function arbol(l: CuentaCtb[]): CuentaCtb[] { return l.flatMap((c) => [c, ...(abiertas.has(c.id) ? arbol(hijos.get(c.id) ?? []) : [])]); })(raiz);
  const tot = (k: string) => raiz.filter((c) => c.tipo === k).reduce((s, c) => s + c.saldo, 0);
  const resultado = tot('ingreso') - tot('costo') - tot('gasto'), der = tot('pasivo') + tot('patrimonio') + resultado, cuadra = Math.abs(tot('activo') - der) < 0.01;
  const alternar = (id: number) => setAbiertos(() => { const n = new Set(abiertas); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const base = async () => { try { toast('ok', (await api.catalogoBase()).mensaje); await recargar(); } catch (e) { toast('error', (e as Error).message); } };
  const accion = async (c: CuentaCtb, a: string) => {
    if (a === 'eliminar' && !(await confirmar({ title: `¿Eliminar la cuenta ${c.codigo}?`, text: c.nombre, icon: 'warning', confirmButtonText: 'Eliminar' })).isConfirmed) return;
    try { toast('ok', (await api.accionCuenta(c.id, a)).mensaje); await recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  if (error && !d) return <div className="ck-card ck-empty ck-empty--err"><div className="ck-empty__t">No se pudo cargar</div><div className="ck-empty__s">{String(error)}</div></div>;
  return (
    <div className="ck-apilado">
      {d && items.length > 0 && <section className="ck-sec ctb-tipos" aria-label="Totales por tipo">
        {TIPOS_CUENTA_CTB.map(([k, l, , ic]) => <button key={k} type="button" className={`ck-card ctb-tipo${tipo === k ? ' is-activo' : ''}`} onClick={() => setTipo(tipo === k ? '' : k)}>
          <Icono n={ic} /><small>{l}</small><b className="vt-num">{api.dinero(tot(k))}</b></button>)}
        <div className={`ck-card ctb-ecuacion${cuadra ? ' is-ok' : ' is-mal'}`} title="Activo = Pasivo + Patrimonio + (Ingresos − Costos − Gastos)">
          <Icono n={cuadra ? 'scale' : 'circle-alert'} /><small>Ecuación contable</small><b>{cuadra ? 'Cuadra' : `Diferencia ${api.dinero(tot('activo') - der)}`}</b></div>
      </section>}
      <section className="ck-sec ts-gbarra">
        <div className="ck-search"><Icono n="search" /><input className="ck-input" value={q} placeholder="Buscar por código o nombre" aria-label="Buscar cuentas" onChange={(e) => setQ(e.target.value)} /></div>
        {items.length > 0 && !filtrando && <Alternar etiqueta="Abrir" valor="" onCambiar={(v) => setAbiertos(v === 'todo' ? new Set(items.map((c) => c.id)) : new Set())} opciones={[{ valor: 'todo', etiqueta: 'Abrir todo', icono: 'chevron-down' }, { valor: 'nada', etiqueta: 'Cerrar', icono: 'chevron-right' }]} />}
        {crear && <Boton variante="primary" icono="plus" onClick={() => setForm({})}>Nueva cuenta</Boton>}
      </section>
      <section className="ck-card ck-lista" aria-busy={!d}>
        {!d ? <div className="eco-esqueleto"><i /><i /><i /></div> : !items.length ? <div className="ck-empty"><div className="ck-empty__ico"><Icono n="list-tree" /></div><div className="ck-empty__t">El plan de cuentas está vacío</div>
          <div className="ck-empty__s">Carga el catálogo base para clínicas dominicanas (≈ 140 cuentas, diarios y las cuentas automáticas) y ajústalo con tu contador, o crea las cuentas una por una.</div>
          {crear && <Boton variante="primary" icono="sparkles" onClick={() => void base()}>Cargar catálogo base</Boton>}</div>
          : <div className="ck-filas-cont"><div className="ck-filas is-sinchk ctb-arbol" role="treegrid" aria-label="Plan de cuentas">
            <div className="ck-fila is-cab" role="row"><span>Cuenta</span><span>Tipo</span><span>Saldo</span><span className="ck-fila__acts">Acciones</span></div>
            {visibles.map((c) => { const grupo = (hijos.get(c.id)?.length ?? 0) > 0, abierta = abiertas.has(c.id); return (
              <div key={c.id} role="row" aria-level={c.nivel} className={`ck-fila${c.activa ? '' : ' is-off'}${grupo ? ' is-grupo' : ''}`} style={{ ['--nivel' as string]: filtrando ? 0 : c.nivel - 1 }}>
                <div className="ck-fila__main ctb-nodo">{grupo && !filtrando ? <button type="button" className="ctb-nodo__btn" aria-expanded={abierta} aria-label={`${abierta ? 'Cerrar' : 'Abrir'} ${c.nombre}`} onClick={() => alternar(c.id)}>
                  <Icono n={abierta ? 'chevron-down' : 'chevron-right'} /></button> : <span className="ctb-nodo__sp" />}
                  <span className="ck-code">{c.codigo}</span><b>{c.nombre}</b>{!c.movimiento && <small className="ctb-agr">grupo</small>}{!c.activa && <small className="ctb-agr">inactiva</small>}</div>
                <div className="ck-fila__t"><span className="ck-fila__lbl">Tipo</span><span>{TIPOS_CUENTA_CTB.find(([k]) => k === c.tipo)?.[1]}</span><small>{c.naturaleza}</small></div>
                <div className="ck-fila__t"><span className="ck-fila__lbl">Saldo</span><b className={`vt-num${c.saldo < 0 ? ' ts-sale' : ''}`}>{c.saldo ? api.dinero(c.saldo) : '—'}</b></div>
                <div className="ck-fila__acts">
                  {c.movimiento && <BotonIcono icono="library" etiqueta="Ver su mayor" onClick={() => ir(`/contabilidad?tab=mayor&cuenta=${c.id}`)} />}
                  {crear && !c.lineas && <BotonIcono icono="plus" etiqueta="Agregar subcuenta" onClick={() => setForm({ padre_id: c.id, tipo: c.tipo, naturaleza: c.naturaleza, codigo: c.codigo })} />}
                  {editar && <BotonIcono icono="pencil" etiqueta="Editar" onClick={() => setForm(c)} />}
                  {editar && <BotonIcono icono={c.activa ? 'ban' : 'circle-check'} etiqueta={c.activa ? 'Desactivar' : 'Activar'} onClick={() => void accion(c, c.activa ? 'desactivar' : 'activar')} />}
                  {editar && !c.lineas && !c.hijos && <BotonIcono icono="trash-2" tono="danger" etiqueta="Eliminar" onClick={() => void accion(c, 'eliminar')} />}
                </div>
              </div>); })}
          </div></div>}
      </section>
      {form && <ModalCuenta inicial={form} cuentas={items} onCerrar={(ok) => { setForm(null); if (ok) void recargar(); }} />}
    </div>
  );
}
