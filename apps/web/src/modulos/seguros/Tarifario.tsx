import { useEffect, useMemo, useState } from 'react';
import { cubreTarifa, type Ars, type TarifaArs } from '@ecovita/shared';
import { Boton, Icono, Interruptor, Modal, nf, toast } from '@/kit';
import * as api from './api';

/**
 * fin-9b · tarifario de una ARS: por cada estudio (ítem de servicio), cuánto cubre (porcentaje del precio o monto fijo) y si
 * pide autorización. La cita llena sola la cobertura con esto; si el estudio pide autorización, no se agenda con cobertura sin
 * el número. Vacío = la ARS no lo cubre.
 * fin-9e · por plan: «General» vale para todos; un plan (Básico, Platino…) puede tener su propia tarifa, que manda para sus
 * afiliados. En un plan, lo que no tiene tarifa propia usa la general (se ve debajo de cada estudio).
 */
type Fila = TarifaArs & { cambio?: boolean };

export function Tarifario({ ars, editable, onCerrar }: { ars: Ars | null; editable: boolean; onCerrar: () => void }) {
  const [filas, setFilas] = useState<Fila[] | null>(null), [q, setQ] = useState(''), [ocupado, setOcupado] = useState(false);
  const [plan, setPlan] = useState(''), [planes, setPlanes] = useState<string[]>([]), [nuevo, setNuevo] = useState<string | null>(null);
  useEffect(() => { if (!ars) return; setPlan(''); setNuevo(null); void api.planes(ars.id).then(setPlanes).catch(() => setPlanes([])); }, [ars]);
  useEffect(() => { if (!ars) return; setFilas(null); setQ(''); void api.tarifas(ars.id, plan).then(setFilas).catch((e: Error) => { toast('error', e.message); onCerrar(); }); }, [ars, plan]); // eslint-disable-line react-hooks/exhaustive-deps
  const ver = useMemo(() => (filas ?? []).filter((f) => !q.trim() || f.nombre.toLowerCase().includes(q.trim().toLowerCase())), [filas, q]);
  if (!ars) return null;
  const set = (id: number, c: Partial<Fila>) => setFilas((l) => (l ?? []).map((f) => (f.item_id === id ? { ...f, ...c, tipo: c.tipo ?? f.tipo ?? 'porcentaje', cambio: true } : f)));
  const con = (filas ?? []).filter((f) => f.tipo && (f.valor ?? 0) > 0).length, cambios = (filas ?? []).filter((f) => f.cambio);
  const guardar = async () => {
    setOcupado(true);
    try {
      toast('ok', (await api.guardarTarifas(ars.id, plan, cambios.map((f) => ({ item_id: f.item_id, tipo: f.tipo ?? 'porcentaje', valor: f.valor ?? 0, requiere_autorizacion: f.requiere_autorizacion })))).mensaje);
      onCerrar();
    } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto onCerrar={onCerrar} titulo={`Tarifario de ${ars.nombre}`} icono="list-checks" tamano="lg"
      subtitulo={filas ? `${plan ? `Plan ${plan}: ` : ''}${con} de ${filas.length} estudios con cobertura${plan ? ' propia' : ''}. La cita la llena sola con esto.` : 'Cargando…'}
      pie={<><Boton onClick={onCerrar}>{editable ? 'Cancelar' : 'Cerrar'}</Boton>
        {editable && <Boton variante="primary" icono="save" ocupado={ocupado} disabled={!cambios.length} onClick={() => void guardar()}>Guardar{cambios.length ? ` (${cambios.length})` : ''}</Boton>}</>}>
      <div className="sg-tar__plan">
        <label className="ck-field"><span className="ck-label">Plan</span>
          <select className="ck-select" value={nuevo !== null ? '+' : plan} disabled={cambios.length > 0} onChange={(e) => { if (e.target.value === '+') setNuevo(''); else { setNuevo(null); setPlan(e.target.value); } }}>
            <option value="">General (todos los planes)</option>{[...new Set([...planes, ...(plan ? [plan] : [])])].map((p) => <option key={p} value={p}>{p}</option>)}
            {editable && <option value="+">Otro plan…</option>}</select></label>
        {nuevo !== null && <form className="sg-tar__nuevo" onSubmit={(e) => { e.preventDefault(); const p = nuevo.trim(); if (p) { setPlan(p); setNuevo(null); } }}>
          <label className="ck-field"><span className="ck-label">Nombre del plan</span><input className="ck-input" autoFocus maxLength={60} value={nuevo} placeholder="Platino" onChange={(e) => setNuevo(e.target.value)} /></label>
          <Boton type="submit" tamano="sm" disabled={!nuevo.trim()}>Usar</Boton></form>}
        {cambios.length > 0 && <small className="ck-hint">Guarda o cancela los cambios para cambiar de plan.</small>}
      </div>
      <div className="ck-search sg-tar__busca"><Icono n="search" /><input className="ck-input" value={q} placeholder="Buscar estudio" aria-label="Buscar estudio" onChange={(e) => setQ(e.target.value)} /></div>
      {!filas ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div> : !ver.length ? <p className="ck-hint"><Icono n="info" /> Ningún estudio coincide.</p> : (
        <ul className="sg-tar">
          {ver.map((f) => (
            <li key={f.item_id} className={f.tipo && (f.valor ?? 0) > 0 ? 'is-on' : ''}>
              <span className="sg-tar__t"><b>{f.nombre}</b><small>Precio RD$ {nf(f.precio, 2)}{f.tipo && (f.valor ?? 0) > 0 ? ` · cubre RD$ ${nf(cubreTarifa(f.precio, f), 2)}` : f.general ? ` · usa la general: RD$ ${nf(cubreTarifa(f.precio, f.general), 2)}` : ' · no la cubre'}</small></span>
              <span className="sg-tar__v">
                <select className="ck-select" aria-label={`Cómo cubre ${f.nombre}`} disabled={!editable} value={f.tipo ?? 'porcentaje'} onChange={(e) => set(f.item_id, { tipo: e.target.value as 'porcentaje' })}>
                  <option value="porcentaje">%</option><option value="monto">RD$</option></select>
                <input className="ck-input" inputMode="decimal" placeholder="0" aria-label={`Cobertura de ${f.nombre}`} disabled={!editable} value={f.valor ?? ''}
                  onChange={(e) => set(f.item_id, { valor: e.target.value === '' ? null : Number(e.target.value.replace(/[^\d.]/g, '')) || 0 })} />
              </span>
              <Interruptor etiqueta="Pide autorización" checked={f.requiere_autorizacion} disabled={!editable} onChange={(e) => set(f.item_id, { requiere_autorizacion: e.target.checked })} />
            </li>))}
        </ul>)}
    </Modal>
  );
}
