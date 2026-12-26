import { useEffect, useMemo, useState } from 'react';
import { cubreTarifa, type Ars, type TarifaArs } from '@ecovita/shared';
import { Input } from '@/components/ui/input';
import { Boton, Buscador, Campo, Cargando, Interruptor, Modal, Seleccion, Vacio, nf, toast } from '@/kit';
import { cn } from '@/lib/utils';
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
      <div className="grid gap-4">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
          <Seleccion etiqueta="Plan" className="min-w-0 flex-initial basis-64" valor={nuevo !== null ? '+' : plan} deshabilitada={cambios.length > 0}
            onCambiar={(v) => { if (v === '+') setNuevo(''); else { setNuevo(null); setPlan(v); } }}
            opciones={[{ valor: '', etiqueta: 'General (todos los planes)' }, ...[...new Set([...planes, ...(plan ? [plan] : [])])].map((p) => ({ valor: p, etiqueta: p })),
              ...(editable ? [{ valor: '+', etiqueta: 'Otro plan…' }] : [])]} />
          {nuevo !== null && <form className="flex min-w-0 flex-1 basis-56 flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); const p = nuevo.trim(); if (p) { setPlan(p); setNuevo(null); } }}>
            <Campo etiqueta="Nombre del plan" className="min-w-0 flex-1 basis-40" autoFocus maxLength={60} value={nuevo} placeholder="Platino" onChange={(e) => setNuevo(e.target.value)} />
            <Boton type="submit" disabled={!nuevo.trim()}>Usar</Boton></form>}
          {cambios.length > 0 && <small className="text-xs text-muted-foreground">Guarda o cancela los cambios para cambiar de plan.</small>}
        </div>
        <Buscador id="sgTarBuscar" valor={q} onCambiar={setQ} placeholder="Buscar estudio" etiqueta="Buscar estudio" />
        {!filas ? <Cargando n={3} /> : !ver.length ? <Vacio icono="search-x" titulo="Ningún estudio coincide" /> : (
          <ul className="m-0 grid list-none gap-2 p-0">
            {ver.map((f) => (
              <li key={f.item_id} className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl px-3 py-2', f.tipo && (f.valor ?? 0) > 0 ? 'bg-primary/8' : 'bg-muted/60')}>
                <span className="grid min-w-0 flex-1 basis-48"><b className="text-sm text-foreground wrap-anywhere">{f.nombre}</b>
                  <small className="text-xs text-muted-foreground">Precio RD$ {nf(f.precio, 2)}{f.tipo && (f.valor ?? 0) > 0 ? ` · cubre RD$ ${nf(cubreTarifa(f.precio, f), 2)}` : f.general ? ` · usa la general: RD$ ${nf(cubreTarifa(f.precio, f.general), 2)}` : ' · no la cubre'}</small></span>
                <span className="flex flex-none gap-2">
                  <Seleccion aria-label={`Cómo cubre ${f.nombre}`} className="w-24" deshabilitada={!editable} valor={f.tipo ?? 'porcentaje'} onCambiar={(v) => set(f.item_id, { tipo: v as 'porcentaje' })}
                    opciones={[{ valor: 'porcentaje', etiqueta: '%' }, { valor: 'monto', etiqueta: 'RD$' }]} />
                  <Input className="w-28 tabular-nums" inputMode="decimal" placeholder="0" aria-label={`Cobertura de ${f.nombre}`} disabled={!editable} value={f.valor ?? ''}
                    onChange={(e) => set(f.item_id, { valor: e.target.value === '' ? null : Number(e.target.value.replace(/[^\d.]/g, '')) || 0 })} />
                </span>
                <Interruptor etiqueta="Pide autorización" checked={f.requiere_autorizacion} disabled={!editable} onChange={(e) => set(f.item_id, { requiere_autorizacion: e.target.checked })} />
              </li>))}
          </ul>)}
      </div>
    </Modal>
  );
}
