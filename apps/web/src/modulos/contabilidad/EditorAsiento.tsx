import { useEffect, useMemo, useState } from 'react';
import type { CuentaCtb } from '@ecovita/shared';
import { Autocompletar, Boton, BotonIcono, FalloLinea, Icono, Modal, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * Nuevo asiento manual o editar un borrador (fin-8a): diario, fecha, descripción, referencia, concepto y centro; líneas
 * con cuenta (solo activas que reciben movimientos, buscando por código o nombre), detalle y Debe O Haber; el cuadre se
 * ve en vivo y «Cuadrar» pone la diferencia en la última línea. Guardar como borrador o confirmar de una vez.
 */
type L = { cuenta_id: number; cuenta: string; descripcion: string; debe: string; haber: string };
const vacia = (): L => ({ cuenta_id: 0, cuenta: '', descripcion: '', debe: '', haber: '' });
const n = (v: string) => Math.round((Number(v.replace(/,/g, '')) || 0) * 100) / 100;

export function EditorAsiento({ id, onCerrar }: { id: number; onCerrar: (id: number | null) => void }) {
  const { puede } = useAuth(), confirmable = puede('puede_editar_contabilidad');
  const cuentas = useConsulta('/api/contabilidad/cuentas', api.cuentas).datos?.items ?? [];
  const diarios = useConsulta('/api/contabilidad/catalogo?cat=diarios', () => api.catalogo('diarios')).datos?.items ?? [];
  const conceptos = useConsulta('/api/contabilidad/catalogo?cat=conceptos', () => api.catalogo('conceptos')).datos?.items ?? [];
  const centros = useConsulta('/api/contabilidad/catalogo?cat=centros', () => api.catalogo('centros')).datos?.items ?? [];
  const [f, setF] = useState({ diario_id: 0, fecha: api.hoy(), descripcion: '', referencia: '', concepto_id: 0, centro_costo_id: 0 });
  const [ls, setLs] = useState<L[]>([vacia(), vacia()]), [oc, setOc] = useState(''), [cargado, setCargado] = useState(!id), [fallo, setFallo] = useState(''), [vuelta, setVuelta] = useState(0);
  useEffect(() => { if (id) void api.asiento(id).then((a) => { setF({ diario_id: a.diario_id ?? 0, fecha: a.fecha, descripcion: a.descripcion, referencia: a.referencia, concepto_id: a.concepto_id ?? 0, centro_costo_id: a.centro_costo_id ?? 0 });
    setLs(a.detalle.map((l) => ({ cuenta_id: l.cuenta_id, cuenta: l.cuenta, descripcion: l.descripcion, debe: l.debe ? String(l.debe) : '', haber: l.haber ? String(l.haber) : '' }))); setCargado(true); setFallo(''); })
    // Auditoría etapa 1 #7: si la carga falla, se dice y se puede reintentar (antes el editor quedaba vacío para siempre)
    .catch((e: Error) => setFallo(e.message || 'No se pudo cargar el asiento.')); }, [id, vuelta]);
  useEffect(() => { if (!f.diario_id && diarios.length) setF((x) => ({ ...x, diario_id: diarios.find((d) => d.codigo === 'DG')?.id ?? diarios[0]!.id })); }, [diarios.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const usables = useMemo(() => cuentas.filter((c) => c.activa && c.movimiento), [cuentas]);
  const td = ls.reduce((s, l) => s + n(l.debe), 0), th = ls.reduce((s, l) => s + n(l.haber), 0), dif = Math.round((td - th) * 100) / 100;
  const pon = (i: number, c: Partial<L>) => setLs((x) => x.map((l, j) => (j === i ? { ...l, ...c } : l)));
  const cuadrar = () => { const i = ls.length - 1; if (dif > 0) pon(i, { haber: String(n(ls[i]!.haber) + dif), debe: '' }); else if (dif < 0) pon(i, { debe: String(n(ls[i]!.debe) - dif), haber: '' }); };
  const guardar = async (confirmar: boolean) => {
    setOc(confirmar ? 'c' : 'b');
    try {
      const r = await api.guardarAsiento({ ...f, id, confirmar, lineas: ls.filter((l) => l.cuenta_id || n(l.debe) || n(l.haber)).map((l) => ({ cuenta_id: l.cuenta_id, descripcion: l.descripcion, debe: n(l.debe), haber: n(l.haber) })) });
      toast('ok', r.mensaje); onCerrar(r.id ?? null);
    } catch (e) { toast('error', (e as Error).message); } finally { setOc(''); }
  };
  return (
    <Modal abierto onCerrar={() => onCerrar(null)} titulo={id ? 'Editar borrador' : 'Nuevo asiento'} subtitulo="Cada línea lleva Debe o Haber; el total del Debe debe igualar el del Haber" icono="pencil-line" tamano="lg"
      pie={<><Boton variante="ghost" onClick={() => onCerrar(null)}>Cancelar</Boton><span className="cp-pie">
        <Boton variante="ghost" icono="save" ocupado={oc === 'b'} disabled={!!oc || !cargado} onClick={() => void guardar(false)}>Guardar borrador</Boton>
        {confirmable && <Boton variante="primary" icono="check" ocupado={oc === 'c'} disabled={!!oc || !cargado || Math.abs(dif) >= 0.005 || td <= 0} onClick={() => void guardar(true)}>Confirmar asiento</Boton>}</span></>}>
      <div className="ck-apilado">
        {fallo && <FalloLinea mensaje={`No se pudo cargar el asiento: ${fallo}`} onReintentar={() => { setFallo(''); setVuelta((v) => v + 1); }} />}
        <div className="ck-grid ck-grid--4 ts-gform">
          <label className="ck-field"><span className="ck-lbl">Diario</span><select className="ck-select" value={f.diario_id} onChange={(e) => setF({ ...f, diario_id: Number(e.target.value) })}>
            <option value={0}>Elegir…</option>{diarios.filter((d) => d.activo).map((d) => <option key={d.id} value={d.id}>{d.codigo} · {d.nombre}</option>)}</select></label>
          <label className="ck-field"><span className="ck-lbl">Fecha</span><input className="ck-input" type="date" value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} /></label>
          <label className="ck-field ts-g2"><span className="ck-lbl">Referencia (opcional)</span><input className="ck-input" maxLength={120} placeholder="Factura, contrato, nota…" value={f.referencia} onChange={(e) => setF({ ...f, referencia: e.target.value })} /></label>
          <label className="ck-field ts-g2"><span className="ck-lbl">Descripción</span><input className="ck-input" maxLength={500} placeholder="Ej.: Depreciación de equipos de noviembre" value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} /></label>
          <label className="ck-field"><span className="ck-lbl">Concepto</span><select className="ck-select" value={f.concepto_id} onChange={(e) => setF({ ...f, concepto_id: Number(e.target.value) })}>
            <option value={0}>—</option>{conceptos.filter((c) => c.activo).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>
          <label className="ck-field"><span className="ck-lbl">Centro de costo</span><select className="ck-select" value={f.centro_costo_id} onChange={(e) => setF({ ...f, centro_costo_id: Number(e.target.value) })}>
            <option value={0}>—</option>{centros.filter((c) => c.activo).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>
        </div>
        <div className="ctb-ed" role="table" aria-label="Líneas">
          <div className="ctb-ed__cab" role="row"><span>Cuenta</span><span>Detalle</span><span>Debe</span><span>Haber</span><span /></div>
          {ls.map((l, i) => <div key={i} className="ctb-ed__fila" role="row">
            <div className="ctb-ac"><Autocompletar<CuentaCtb> texto={l.cuenta} onTexto={(v) => pon(i, { cuenta: v, cuenta_id: 0 })} minimo={1} placeholder="Código o nombre" aria-label={`Cuenta de la línea ${i + 1}`}
              buscar={async (q) => usables.filter((c) => `${c.codigo} ${c.nombre}`.toLowerCase().includes(q.toLowerCase())).slice(0, 10)}
              pintar={(c) => <span className="cp-ac"><b>{c.codigo} — {c.nombre}</b><small>{c.tipo}</small></span>} elegir={(c) => pon(i, { cuenta_id: c.id, cuenta: `${c.codigo} — ${c.nombre}` })}
              className={`ck-input${l.cuenta && !l.cuenta_id ? ' ctb-mal' : ''}`} /></div>
            <input className="ck-input" maxLength={250} placeholder="Opcional" aria-label={`Detalle de la línea ${i + 1}`} value={l.descripcion} onChange={(e) => pon(i, { descripcion: e.target.value })} />
            <input className="ck-input vt-num" inputMode="decimal" placeholder="0.00" aria-label={`Debe de la línea ${i + 1}`} value={l.debe} onChange={(e) => pon(i, { debe: e.target.value.replace(/[^\d.,]/g, ''), haber: '' })} />
            <input className="ck-input vt-num" inputMode="decimal" placeholder="0.00" aria-label={`Haber de la línea ${i + 1}`} value={l.haber} onChange={(e) => pon(i, { haber: e.target.value.replace(/[^\d.,]/g, ''), debe: '' })} />
            <BotonIcono icono="trash-2" etiqueta={`Quitar la línea ${i + 1}`} disabled={ls.length <= 2} onClick={() => setLs((x) => x.filter((_, j) => j !== i))} />
          </div>)}
          <div className="ctb-ed__tot" role="row"><span><Boton variante="ghost" tamano="sm" icono="plus" onClick={() => setLs((x) => [...x, vacia()])}>Agregar línea</Boton>
            {Math.abs(dif) >= 0.005 && <Boton variante="ghost" tamano="sm" icono="scale" onClick={cuadrar}>Cuadrar ({api.dinero(Math.abs(dif))})</Boton>}</span>
            <span className={Math.abs(dif) < 0.005 && td > 0 ? 'ctb-ok' : 'ctb-mal'}><Icono n={Math.abs(dif) < 0.005 && td > 0 ? 'circle-check' : 'circle-alert'} /> {Math.abs(dif) < 0.005 ? (td > 0 ? 'Cuadra' : 'Sin montos') : `Diferencia ${api.dinero(Math.abs(dif))}`}</span>
            <b className="vt-num">{api.dinero(td)}</b><b className="vt-num">{api.dinero(th)}</b><span /></div>
        </div>
        {!usables.length && <p className="ck-hint"><Icono n="info" /> No hay cuentas que reciban movimientos: carga el catálogo base en «Plan de cuentas».</p>}
      </div>
    </Modal>
  );
}
