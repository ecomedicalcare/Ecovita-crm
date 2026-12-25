import { useEffect, useMemo, useState } from 'react';
import type { CuentaCtb } from '@ecovita/shared';
import { Apilado, Autocompletar, Boton, BotonIcono, Campo, FalloLinea, Fecha, Icono, Modal, Seleccion, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { ACCIONES, ANCHO, NOTA, REJILLA } from '../tesoreria/clases';
import { CAB_TABLA, RENGLON_TABLA } from './clases';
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
const ENTRADA = 'ck-input w-full min-w-0';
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
      pie={<><Boton variante="ghost" onClick={() => onCerrar(null)}>Cancelar</Boton><span className={ACCIONES}>
        <Boton variante="ghost" icono="save" ocupado={oc === 'b'} disabled={!!oc || !cargado} onClick={() => void guardar(false)}>Guardar borrador</Boton>
        {confirmable && <Boton variante="primary" icono="check" ocupado={oc === 'c'} disabled={!!oc || !cargado || Math.abs(dif) >= 0.005 || td <= 0} onClick={() => void guardar(true)}>Confirmar asiento</Boton>}</span></>}>
      <Apilado>
        {fallo && <FalloLinea mensaje={`No se pudo cargar el asiento: ${fallo}`} onReintentar={() => { setFallo(''); setVuelta((v) => v + 1); }} />}
        <div className={REJILLA}>
          <Seleccion etiqueta="Diario" valor={String(f.diario_id || '')} placeholder="Elegir…" onCambiar={(v) => setF({ ...f, diario_id: Number(v) || 0 })}
            opciones={diarios.filter((d) => d.activo).map((d) => ({ valor: String(d.id), etiqueta: `${d.codigo} · ${d.nombre}` }))} />
          <Fecha etiqueta="Fecha" valor={f.fecha} onCambiar={(v) => setF({ ...f, fecha: v })} />
          <Campo etiqueta="Referencia (opcional)" className={ANCHO} maxLength={120} placeholder="Factura, contrato, nota…" value={f.referencia} onChange={(e) => setF({ ...f, referencia: e.target.value })} />
          <Campo etiqueta="Descripción" className={ANCHO} maxLength={500} placeholder="Ej.: Depreciación de equipos de noviembre" value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} />
          <Seleccion etiqueta="Concepto" valor={String(f.concepto_id || '')} onCambiar={(v) => setF({ ...f, concepto_id: Number(v) || 0 })}
            opciones={[{ valor: '', etiqueta: '—' }, ...conceptos.filter((c) => c.activo).map((c) => ({ valor: String(c.id), etiqueta: c.nombre }))]} />
          <Seleccion etiqueta="Centro de costo" valor={String(f.centro_costo_id || '')} onCambiar={(v) => setF({ ...f, centro_costo_id: Number(v) || 0 })}
            opciones={[{ valor: '', etiqueta: '—' }, ...centros.filter((c) => c.activo).map((c) => ({ valor: String(c.id), etiqueta: c.nombre }))]} />
        </div>
        <div className="grid min-w-0" role="table" aria-label="Líneas">
          <div className={cn(RENGLON_TABLA, CAB_TABLA, 'max-md:hidden md:grid-cols-ctb-ed')} role="row"><span>Cuenta</span><span>Detalle</span><span>Debe</span><span>Haber</span><span /></div>
          {ls.map((l, i) => <div key={i} className={cn(RENGLON_TABLA, 'grid-cols-2 md:grid-cols-ctb-ed')} role="row">
            <div className="col-span-2 min-w-0 md:col-span-1"><Autocompletar<CuentaCtb> texto={l.cuenta} onTexto={(v) => pon(i, { cuenta: v, cuenta_id: 0 })} minimo={1} placeholder="Código o nombre" aria-label={`Cuenta de la línea ${i + 1}`}
              buscar={async (q) => usables.filter((c) => `${c.codigo} ${c.nombre}`.toLowerCase().includes(q.toLowerCase())).slice(0, 10)}
              pintar={(c) => <span className="grid"><b>{c.codigo} — {c.nombre}</b><small className="text-xs text-muted-foreground">{c.tipo}</small></span>} elegir={(c) => pon(i, { cuenta_id: c.id, cuenta: `${c.codigo} — ${c.nombre}` })}
              className={cn(ENTRADA, l.cuenta && !l.cuenta_id && 'border-destructive')} /></div>
            <input className={cn(ENTRADA, 'col-span-2 md:col-span-1')} maxLength={250} placeholder="Detalle (opcional)" aria-label={`Detalle de la línea ${i + 1}`} value={l.descripcion} onChange={(e) => pon(i, { descripcion: e.target.value })} />
            <input className={cn(ENTRADA, 'text-right tabular-nums')} inputMode="decimal" placeholder="Debe 0.00" aria-label={`Debe de la línea ${i + 1}`} value={l.debe} onChange={(e) => pon(i, { debe: e.target.value.replace(/[^\d.,]/g, ''), haber: '' })} />
            <input className={cn(ENTRADA, 'text-right tabular-nums')} inputMode="decimal" placeholder="Haber 0.00" aria-label={`Haber de la línea ${i + 1}`} value={l.haber} onChange={(e) => pon(i, { haber: e.target.value.replace(/[^\d.,]/g, ''), debe: '' })} />
            <div className="col-span-2 flex justify-end md:col-span-1"><BotonIcono icono="trash-2" etiqueta={`Quitar la línea ${i + 1}`} disabled={ls.length <= 2} onClick={() => setLs((x) => x.filter((_, j) => j !== i))} /></div>
          </div>)}
          <div className={cn(RENGLON_TABLA, 'grid-cols-2 border-b-0 md:grid-cols-ctb-ed [&>b]:text-right [&>b]:tabular-nums')} role="row">
            <span className="col-span-2 flex flex-wrap gap-2 md:col-span-1"><Boton variante="ghost" tamano="sm" icono="plus" onClick={() => setLs((x) => [...x, vacia()])}>Agregar línea</Boton>
              {Math.abs(dif) >= 0.005 && <Boton variante="ghost" tamano="sm" icono="scale" onClick={cuadrar}>Cuadrar ({api.dinero(Math.abs(dif))})</Boton>}</span>
            <span className={cn('col-span-2 inline-flex items-center gap-2 font-bold md:col-span-1 [&>svg]:size-4', Math.abs(dif) < 0.005 && td > 0 ? 'text-ok-texto' : 'text-destructive-texto')} aria-live="polite"><Icono n={Math.abs(dif) < 0.005 && td > 0 ? 'circle-check' : 'circle-alert'} /> {Math.abs(dif) < 0.005 ? (td > 0 ? 'Cuadra' : 'Sin montos') : `Diferencia ${api.dinero(Math.abs(dif))}`}</span>
            <b>{api.dinero(td)}</b><b>{api.dinero(th)}</b><span className="max-md:hidden" /></div>
        </div>
        {!usables.length && <p className={NOTA}><Icono n="info" /> No hay cuentas que reciban movimientos: carga el catálogo base en «Plan de cuentas».</p>}
      </Apilado>
    </Modal>
  );
}
