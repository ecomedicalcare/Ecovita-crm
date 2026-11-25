import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { CatalogoCtb, ItemCatalogo } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, Icono, Interruptor, Modal, confirmar, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * Contabilidad › Catálogos (fin-8a; entidades del CRM): diarios (su código es el prefijo del número de asiento), centros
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
    <div className="ck-apilado">
      <section className="ck-sec ts-gbarra">
        <Alternar etiqueta="Catálogo" valor={cat} onCambiar={(v) => setSp({ tab: 'catalogos', cat: v }, { replace: true })} opciones={CATS.map(([v, t, i]) => ({ valor: v, etiqueta: t, icono: i }))} className="ts-vistas" />
        {crear && <Boton variante="primary" icono="plus" onClick={() => abrir({})}>Nuevo</Boton>}
      </section>
      <p className="ck-hint">{AYUDA[cat]}</p>
      <section className="ck-card ck-lista" aria-busy={!d}>
        {!d ? <div className="eco-esqueleto"><i /><i /></div> : !d.items.length ? <div className="ck-empty"><div className="ck-empty__ico"><Icono n={ico} /></div><div className="ck-empty__t">Sin {nom.toLowerCase()} todavía</div></div>
          : <div className="ck-filas-cont"><div className="ck-filas is-sinchk ctb-cat" role="table" aria-label={nom}>
            <div className="ck-fila is-cab" role="row"><span>Nombre</span><span>Detalle</span><span>Usos</span><span className="ck-fila__acts">Acciones</span></div>
            {d.items.map((x) => <div key={x.id} role="row" className={`ck-fila${x.activo ? '' : ' is-off'}`}>
              <div className="ck-fila__main ck-rec"><span className="ck-rec__ico"><Icono n={ico} /></span><div className="ck-rec__t"><b className="ck-rec__name">{x.nombre}</b><span className="ck-rec__sub">{x.codigo && <span className="ck-code">{x.codigo}</span>}{!x.activo && <small>inactivo</small>}</span></div></div>
              <div className="ck-fila__t"><span className="ck-fila__lbl">Detalle</span><span>{extraTxt(x) || '—'}</span></div>
              <div className="ck-fila__t"><span className="ck-fila__lbl">Usos</span><b>{x.usos}</b></div>
              <div className="ck-fila__acts">{editar && <><BotonIcono icono="pencil" etiqueta="Editar" onClick={() => abrir(x)} />
                <BotonIcono icono={x.activo ? 'ban' : 'circle-check'} etiqueta={x.activo ? 'Desactivar' : 'Activar'} onClick={() => void accion(x, x.activo ? 'desactivar' : 'activar')} />
                {!x.usos && <BotonIcono icono="trash-2" tono="danger" etiqueta="Eliminar" onClick={() => void accion(x, 'eliminar')} />}</>}</div>
            </div>)}
          </div></div>}
      </section>
      {form && <Modal abierto onCerrar={() => setForm(null)} titulo={`${form.id ? 'Editar' : 'Nuevo'} · ${nom.replace(/s$/, '').replace(/ de$/, '')}`} icono={ico} onSubmit={(e) => { e.preventDefault(); void guardar(); }}
        pie={<><Boton variante="ghost" onClick={() => setForm(null)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={oc} disabled={oc || f.nombre.trim().length < 2} onClick={() => void guardar()}>Guardar</Boton></>}>
        <div className="ck-grid ck-grid--2">
          {cat !== 'tipos_pago' && <label className="ck-field"><span className="ck-lbl">Código</span><input className="ck-input" maxLength={12} placeholder={cat === 'diarios' ? 'DG' : 'C01'} value={f.codigo} onChange={(e) => setF({ ...f, codigo: e.target.value.toUpperCase() })} /></label>}
          <label className="ck-field"><span className="ck-lbl">Nombre</span><input className="ck-input" maxLength={120} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></label>
          {cat === 'conceptos' && <><label className="ck-field"><span className="ck-lbl">Tipo</span><select className="ck-select" value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}>
            <option value="gasto">Gasto</option><option value="ingreso">Ingreso</option><option value="ambos">Ingreso y gasto</option></select></label>
            <label className="ck-field"><span className="ck-lbl">Cuenta por defecto</span><select className="ck-select" value={f.cuenta_id} onChange={(e) => setF({ ...f, cuenta_id: Number(e.target.value) })}>
              <option value={0}>— La general de Ajustes</option>{cuentas.map((c) => <option key={c.id} value={c.id}>{c.codigo} — {c.nombre}</option>)}</select></label></>}
          {cat === 'tipos_pago' && <><label className="ck-field"><span className="ck-lbl">Sale de</span><select className="ck-select" value={f.restringe} onChange={(e) => setF({ ...f, restringe: e.target.value })}>
            <option value="cualquiera">Caja o banco</option><option value="caja">Solo caja chica</option><option value="banco">Solo banco</option></select></label>
            <Interruptor etiqueta="Pide número de referencia" checked={f.requiere_referencia} onChange={(e) => setF({ ...f, requiere_referencia: e.target.checked })} /></>}
          {cat === 'diarios' && <label className="ck-field"><span className="ck-lbl">Uso</span><input className="ck-input" maxLength={30} placeholder="general, ingresos, gastos…" value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })} /></label>}
        </div>
      </Modal>}
    </div>
  );
}
