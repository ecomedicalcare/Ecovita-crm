import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { CatalogoCtb, ItemCatalogo } from '@ecovita/shared';
import { Alternar, BarraHerramientas, Boton, BotonIcono, Campo, Cargando, Celda, CeldaAcciones, CeldaPrincipal, Codigo, Fila, Interruptor, Lista, Modal, Seleccion, Tabla, confirmar, toast } from '@/kit';
import { CajaIcono } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { NOTA, SUB } from '../tesoreria/clases';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * Contabilidad › Catálogos (fin-8a): diarios (su código es el prefijo del número de asiento), centros
 * de costo, conceptos (con su tipo y su cuenta por defecto, que usan Gastos y Gasto Express) y tipos de pago. Crear,
 * editar, activar / desactivar y eliminar si nunca se usó. URL: ?cat.
 */
const CATS: [CatalogoCtb, string, string][] = [['diarios', 'Diarios', 'book-open'], ['centros', 'Centros de costo', 'target'], ['conceptos', 'Conceptos', 'tags'], ['tipos_pago', 'Tipos de pago', 'credit-card']];
const AYUDA: Record<CatalogoCtb, string> = {
  diarios: 'Agrupan los asientos; su código es el prefijo del número (DG-00001). Cada asiento automático usa el diario elegido en Ajustes contables.',
  centros: 'Para ver gastos e ingresos por área (imágenes, laboratorio, consulta…). Se eligen en gastos, compras y asientos.',
  conceptos: 'Clasifican gastos e ingresos. Con su cuenta, Gastos y Gasto Express hacen el asiento sin preguntar la cuenta.',
  tipos_pago: 'Cómo se paga un gasto. «Solo caja» o «Solo banco» limita de dónde puede salir el dinero.',
};

const COLS = 'minmax(13rem, 1.4fr) minmax(12rem, 1.6fr) 6rem';
const DOS = 'grid grid-cols-1 gap-4 sm:grid-cols-2';

export function Catalogos() {
  const { puede } = useAuth(), crear = puede('puede_crear_contabilidad'), editar = puede('puede_editar_contabilidad');
  const [sp, setSp] = useSearchParams(), cat = (CATS.some(([k]) => k === sp.get('cat')) ? sp.get('cat') : 'diarios') as CatalogoCtb;
  const { datos: d, recargar } = useConsulta(`/api/contabilidad/catalogo?cat=${cat}`, () => api.catalogo(cat), { mantener: true });
  const cuentas = useConsulta('/api/contabilidad/cuentas', api.cuentas, { activa: cat === 'conceptos' }).datos?.items.filter((c) => c.movimiento && c.activa) ?? [];
  const [form, setForm] = useState<Partial<ItemCatalogo> | null>(null), [f, setF] = useState({ codigo: '', nombre: '', tipo: '', cuenta_id: 0, restringe: 'cualquiera', requiere_referencia: false }), [oc, setOc] = useState(false);
  const abrir = (x: Partial<ItemCatalogo>) => { const e = (x.extra ?? '').split('|'); setForm(x); setF({ codigo: x.codigo ?? '', nombre: x.nombre ?? '', tipo: cat === 'conceptos' ? e[0] || 'gasto' : e[0] || '',
    cuenta_id: Number(e[1]) || 0, restringe: cat === 'tipos_pago' ? e[0] || 'cualquiera' : 'cualquiera', requiere_referencia: e[1] === 'true' }); };
  const guardar = async () => { setOc(true); try { toast('ok', (await api.guardarCatalogo({ ...f, catalogo: cat, id: form?.id ?? 0 })).mensaje); setForm(null); await recargar(); } catch (e) { toast('error', (e as Error).message); } finally { setOc(false); } };
  const accion = async (x: ItemCatalogo, a: string) => {
    if (a === 'eliminar' && !(await confirmar({ title: `¿Eliminar «${x.nombre}»?`, icon: 'warning', confirmButtonText: 'Eliminar' })).isConfirmed) return;
    try { toast('ok', (await api.accionCatalogo(cat, x.id, a)).mensaje); await recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  const extraTxt = (x: ItemCatalogo) => { const e = x.extra.split('|');
    return cat === 'conceptos' ? `${({ gasto: 'Gasto', ingreso: 'Ingreso', ambos: 'Ingreso y gasto' } as Record<string, string>)[e[0]!] ?? e[0]}${e[2] ? ` · ${e[2]}` : ' · sin cuenta'}`
      : cat === 'tipos_pago' ? `${({ caja: 'Solo caja', banco: 'Solo banco' } as Record<string, string>)[e[0]!] ?? 'Caja o banco'}${e[1] === 'true' ? ' · pide referencia' : ''}` : cat === 'diarios' ? e[0] ?? '' : ''; };
  const [, nom, ico] = CATS.find(([k]) => k === cat)!;
  return (
    <>
      <Alternar etiqueta="Catálogo" valor={cat} onCambiar={(v) => setSp({ tab: 'catalogos', cat: v }, { replace: true })} opciones={CATS.map(([v, t, i]) => ({ valor: v, etiqueta: t, icono: i }))} />
      <Lista etiqueta={nom}>
        <BarraHerramientas>
          <p className={`${NOTA} min-w-0 flex-1 basis-64`}>{AYUDA[cat]}</p>
          {crear && <Boton variante="primary" icono="plus" onClick={() => abrir({})}>Nuevo</Boton>}
        </BarraHerramientas>
        {!d ? <Cargando clase="p-4" /> : !d.items.length ? <Vacio icono={ico} titulo={`Sin ${nom.toLowerCase()} todavía`} detalle={AYUDA[cat]} />
          : <Tabla etiqueta={nom} cols={COLS} cabeceras={['Nombre', 'Detalle', { texto: 'Usos', num: true }]}>
            {d.items.map((x) => <Fila key={x.id} clase={x.activo ? undefined : 'opacity-60'}>
              <CeldaPrincipal inicio={<CajaIcono icono={ico} tamano="sm" />} nombre={x.nombre} detalle={<>{x.codigo && <Codigo>{x.codigo}</Codigo>}{!x.activo && <small className={SUB}> inactivo</small>}</>} />
              <Celda etiqueta="Detalle"><span>{extraTxt(x) || '—'}</span></Celda>
              <Celda etiqueta="Usos" num><b>{x.usos}</b></Celda>
              <CeldaAcciones>{editar && <><BotonIcono icono="pencil" etiqueta={`Editar ${x.nombre}`} onClick={() => abrir(x)} />
                <BotonIcono icono={x.activo ? 'ban' : 'circle-check'} etiqueta={`${x.activo ? 'Desactivar' : 'Activar'} ${x.nombre}`} onClick={() => void accion(x, x.activo ? 'desactivar' : 'activar')} />
                {!x.usos && <BotonIcono icono="trash-2" tono="danger" etiqueta={`Eliminar ${x.nombre}`} onClick={() => void accion(x, 'eliminar')} />}</>}</CeldaAcciones>
            </Fila>)}
          </Tabla>}
      </Lista>
      {form && <Modal abierto onCerrar={() => setForm(null)} titulo={`${form.id ? 'Editar' : 'Nuevo'} · ${nom.replace(/s$/, '').replace(/ de$/, '')}`} icono={ico} onSubmit={(e) => { e.preventDefault(); void guardar(); }}
        pie={<><Boton variante="ghost" onClick={() => setForm(null)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={oc} disabled={oc || f.nombre.trim().length < 2} onClick={() => void guardar()}>Guardar</Boton></>}>
        <div className={DOS}>
          {cat !== 'tipos_pago' && <Campo etiqueta="Código" maxLength={12} placeholder={cat === 'diarios' ? 'DG' : 'C01'} value={f.codigo} onChange={(e) => setF({ ...f, codigo: e.target.value.toUpperCase() })} />}
          <Campo etiqueta="Nombre" obligatorio maxLength={120} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
          {cat === 'conceptos' && <><Seleccion etiqueta="Tipo" valor={f.tipo} onCambiar={(v) => setF({ ...f, tipo: v })}
            opciones={[{ valor: 'gasto', etiqueta: 'Gasto' }, { valor: 'ingreso', etiqueta: 'Ingreso' }, { valor: 'ambos', etiqueta: 'Ingreso y gasto' }]} />
            <Seleccion etiqueta="Cuenta por defecto" valor={String(f.cuenta_id || '')} onCambiar={(v) => setF({ ...f, cuenta_id: Number(v) || 0 })}
              opciones={[{ valor: '', etiqueta: '— La general de Ajustes' }, ...cuentas.map((c) => ({ valor: String(c.id), etiqueta: `${c.codigo} — ${c.nombre}` }))]} /></>}
          {cat === 'tipos_pago' && <><Seleccion etiqueta="Sale de" valor={f.restringe} onCambiar={(v) => setF({ ...f, restringe: v })}
            opciones={[{ valor: 'cualquiera', etiqueta: 'Caja o banco' }, { valor: 'caja', etiqueta: 'Solo caja chica' }, { valor: 'banco', etiqueta: 'Solo banco' }]} />
            <Interruptor etiqueta="Pide número de referencia" checked={f.requiere_referencia} onChange={(e) => setF({ ...f, requiere_referencia: e.target.checked })} /></>}
          {cat === 'diarios' && <Campo etiqueta="Uso" maxLength={30} placeholder="general, ingresos, gastos…" value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })} />}
        </div>
      </Modal>}
    </>
  );
}
