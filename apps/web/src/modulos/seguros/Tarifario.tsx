import { useEffect, useMemo, useState } from 'react';
import { cubreTarifa, type Ars, type TarifaArs } from '@ecovita/shared';
import { Boton, Icono, Interruptor, Modal, nf, toast } from '@/kit';
import * as api from './api';

/**
 * fin-9b · tarifario de una ARS: por cada estudio (ítem de servicio), cuánto cubre (porcentaje del precio o monto fijo) y si
 * pide autorización. La cita llena sola la cobertura con esto; si el estudio pide autorización, no se agenda con cobertura sin
 * el número. Vacío = la ARS no lo cubre.
 */
type Fila = TarifaArs & { cambio?: boolean };

export function Tarifario({ ars, editable, onCerrar }: { ars: Ars | null; editable: boolean; onCerrar: () => void }) {
  const [filas, setFilas] = useState<Fila[] | null>(null), [q, setQ] = useState(''), [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (!ars) return; setFilas(null); setQ(''); void api.tarifas(ars.id).then(setFilas).catch((e: Error) => { toast('error', e.message); onCerrar(); }); }, [ars]); // eslint-disable-line react-hooks/exhaustive-deps
  const ver = useMemo(() => (filas ?? []).filter((f) => !q.trim() || f.nombre.toLowerCase().includes(q.trim().toLowerCase())), [filas, q]);
  if (!ars) return null;
  const set = (id: number, c: Partial<Fila>) => setFilas((l) => (l ?? []).map((f) => (f.item_id === id ? { ...f, ...c, tipo: c.tipo ?? f.tipo ?? 'porcentaje', cambio: true } : f)));
  const con = (filas ?? []).filter((f) => f.tipo && (f.valor ?? 0) > 0).length, cambios = (filas ?? []).filter((f) => f.cambio);
  const guardar = async () => {
    setOcupado(true);
    try {
      toast('ok', (await api.guardarTarifas(ars.id, cambios.map((f) => ({ item_id: f.item_id, tipo: f.tipo ?? 'porcentaje', valor: f.valor ?? 0, requiere_autorizacion: f.requiere_autorizacion })))).mensaje);
      onCerrar();
    } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto onCerrar={onCerrar} titulo={`Tarifario de ${ars.nombre}`} icono="list-checks" tamano="lg"
      subtitulo={filas ? `${con} de ${filas.length} estudios con cobertura. La cita la llena sola con esto.` : 'Cargando…'}
      pie={<><Boton onClick={onCerrar}>{editable ? 'Cancelar' : 'Cerrar'}</Boton>
        {editable && <Boton variante="primary" icono="save" ocupado={ocupado} disabled={!cambios.length} onClick={() => void guardar()}>Guardar{cambios.length ? ` (${cambios.length})` : ''}</Boton>}</>}>
      <div className="ck-search sg-tar__busca"><Icono n="search" /><input className="ck-input" value={q} placeholder="Buscar estudio" aria-label="Buscar estudio" onChange={(e) => setQ(e.target.value)} /></div>
      {!filas ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div> : !ver.length ? <p className="ck-hint"><Icono n="info" /> Ningún estudio coincide.</p> : (
        <ul className="sg-tar">
          {ver.map((f) => (
            <li key={f.item_id} className={f.tipo && (f.valor ?? 0) > 0 ? 'is-on' : ''}>
              <span className="sg-tar__t"><b>{f.nombre}</b><small>Precio RD$ {nf(f.precio, 2)}{f.tipo && (f.valor ?? 0) > 0 ? ` · cubre RD$ ${nf(cubreTarifa(f.precio, f), 2)}` : ' · no la cubre'}</small></span>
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
