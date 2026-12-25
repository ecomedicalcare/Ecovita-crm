import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { TIPOS_CUENTA_CTB, type CuentaCtb } from '@ecovita/shared';
import { Alternar, BarraLista, Boton, BotonIcono, Buscador, Cargando, Celda, CeldaAcciones, Codigo, Fila, Icono, Lista, Tabla, confirmar, toast } from '@/kit';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { SUB } from '../tesoreria/clases';
import { sangria } from './clases';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { ModalCuenta } from './ModalCuenta';

/**
 * Contabilidad › Plan de cuentas (fin-8a): árbol por código (abrir y cerrar grupos), filtro por tipo y búsqueda, saldo de
 * cada cuenta (los grupos suman sus subcuentas), totales por tipo y la ecuación contable (Activo = Pasivo + Patrimonio +
 * Resultado). Crear subcuentas, editar, ver su mayor, activar / desactivar y eliminar (si nunca se usó). Vacío: catálogo base.
 */
const COLS = 'minmax(16rem, 2.4fr) 9rem 10rem';
const CIFRA = 'grid min-w-0 gap-1 rounded-lg border border-border p-4 text-left [&>svg]:size-4 [&>svg]:text-primary [&>small]:text-xs [&>small]:text-muted-foreground [&>b]:truncate [&>b]:text-sm [&>b]:tabular-nums';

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
    if (a === 'desactivar' && !(await confirmar({ title: `¿Desactivar la cuenta ${c.codigo}?`, text: `${c.nombre}: no se podrá usar en asientos nuevos. La puedes volver a activar.`, icon: 'question', confirmButtonText: 'Desactivar' })).isConfirmed) return;
    try { toast('ok', (await api.accionCuenta(c.id, a)).mensaje); await recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  if (error && !d) return <Vacio caso="error" titulo="No se pudo cargar el plan de cuentas" detalle={String(error)} onReintentar={recargar} />;
  return (
    <>
      {d && items.length > 0 && <section className="grid grid-cols-ctb-tipos gap-2" aria-label="Totales por tipo">
        {TIPOS_CUENTA_CTB.map(([k, l, , ic]) => <button key={k} type="button" aria-pressed={tipo === k} className={cn('ck-card', CIFRA, 'cursor-pointer transition-colors hover:border-primary', tipo === k && 'border-primary bg-primary/7')} onClick={() => setTipo(tipo === k ? '' : k)}>
          <Icono n={ic} /><small>{l}</small><b>{api.dinero(tot(k))}</b></button>)}
        <div className={cn('ck-card', CIFRA, cuadra ? 'border-ok/60 [&>b]:text-ok-texto [&>svg]:text-ok-texto' : 'border-destructive/60 [&>b]:text-destructive-texto [&>svg]:text-destructive-texto')} title="Activo = Pasivo + Patrimonio + (Ingresos − Costos − Gastos)">
          <Icono n={cuadra ? 'scale' : 'circle-alert'} /><small>Ecuación contable</small><b>{cuadra ? 'Cuadra' : `Diferencia ${api.dinero(tot('activo') - der)}`}</b></div>
      </section>}
      <Lista etiqueta="Plan de cuentas">
        <BarraLista>
          <Buscador valor={q} onCambiar={setQ} placeholder="Buscar por código o nombre" etiqueta="Buscar cuentas" />
          {items.length > 0 && !filtrando && <Alternar etiqueta="Abrir" valor="" onCambiar={(v) => setAbiertos(v === 'todo' ? new Set(items.map((c) => c.id)) : new Set())} opciones={[{ valor: 'todo', etiqueta: 'Abrir todo', icono: 'chevron-down' }, { valor: 'nada', etiqueta: 'Cerrar', icono: 'chevron-right' }]} />}
          {crear && <Boton variante={items.length ? 'primary' : 'ghost'} icono="plus" onClick={() => setForm({})}>Nueva cuenta</Boton>}
        </BarraLista>
        {!d ? <Cargando clase="p-4" /> : !items.length ? <Vacio icono="list-tree" titulo="El plan de cuentas está vacío"
          detalle="Carga el catálogo base para clínicas dominicanas (≈ 140 cuentas, diarios y las cuentas automáticas) y ajústalo con tu contador, o crea las cuentas una por una."
          accion={crear && <Boton variante="primary" icono="sparkles" onClick={() => void base()}>Cargar catálogo base</Boton>} />
          : !visibles.length ? <Vacio caso="sinResultados" titulo="Ninguna cuenta coincide" detalle="Prueba con otro código o nombre, o quita el filtro por tipo." onLimpiar={() => { setQ(''); setTipo(''); }} />
          : <Tabla etiqueta="Plan de cuentas" cols={COLS} cabeceras={['Cuenta', 'Tipo', { texto: 'Saldo', num: true }]}>
            {visibles.map((c) => { const grupo = (hijos.get(c.id)?.length ?? 0) > 0, abierta = abiertas.has(c.id); return (
              <Fila key={c.id} clase={c.activa ? undefined : 'opacity-60'}>
                <div className={cn('ck-fila__main flex min-w-0 items-center gap-2', sangria(filtrando ? 0 : c.nivel - 1))} role="cell">
                  {grupo && !filtrando ? <BotonIcono icono={abierta ? 'chevron-down' : 'chevron-right'} aria-expanded={abierta} etiqueta={`${abierta ? 'Cerrar' : 'Abrir'} ${c.nombre}`} onClick={() => alternar(c.id)} />
                    : <span className="w-12 flex-none" aria-hidden="true" />}
                  <Codigo>{c.codigo}</Codigo><b className={cn('min-w-0 truncate', grupo && 'font-extrabold')}>{c.nombre}</b>
                  {!c.movimiento && <small className={SUB}>grupo</small>}{!c.activa && <small className={SUB}>inactiva</small>}</div>
                <Celda etiqueta="Tipo"><span>{TIPOS_CUENTA_CTB.find(([k]) => k === c.tipo)?.[1]}</span><small className={SUB}>{c.naturaleza}</small></Celda>
                <Celda etiqueta="Saldo" num><b className={cn(c.saldo < 0 && 'text-destructive-texto')}>{c.saldo ? api.dinero(c.saldo) : '—'}</b></Celda>
                <CeldaAcciones>
                  {c.movimiento && <BotonIcono icono="library" etiqueta={`Ver el mayor de ${c.codigo}`} onClick={() => ir(`/contabilidad?tab=mayor&cuenta=${c.id}`)} />}
                  {crear && !c.lineas && <BotonIcono icono="plus" etiqueta={`Agregar subcuenta a ${c.codigo}`} onClick={() => setForm({ padre_id: c.id, tipo: c.tipo, naturaleza: c.naturaleza, codigo: c.codigo })} />}
                  {editar && <BotonIcono icono="pencil" etiqueta={`Editar ${c.codigo}`} onClick={() => setForm(c)} />}
                  {editar && <BotonIcono icono={c.activa ? 'ban' : 'circle-check'} etiqueta={`${c.activa ? 'Desactivar' : 'Activar'} ${c.codigo}`} onClick={() => void accion(c, c.activa ? 'desactivar' : 'activar')} />}
                  {editar && !c.lineas && !c.hijos && <BotonIcono icono="trash-2" tono="danger" etiqueta={`Eliminar ${c.codigo}`} onClick={() => void accion(c, 'eliminar')} />}
                </CeldaAcciones>
              </Fila>); })}
          </Tabla>}
      </Lista>
      {form && <ModalCuenta inicial={form} cuentas={items} onCerrar={(ok) => { setForm(null); if (ok) void recargar(); }} />}
    </>
  );
}
