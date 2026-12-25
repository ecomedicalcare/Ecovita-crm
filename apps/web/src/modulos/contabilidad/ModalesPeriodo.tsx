import { useState } from 'react';
import type { FiscalCtb, PeriodoCtb } from '@ecovita/shared';
import { Alternar, Apilado, Boton, Campo, Cargando, Fecha, Icono, Modal, Seleccion, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { RENGLONES } from '../tesoreria/clases';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import * as ap from './apiPeriodos';

/** Crear o editar un año fiscal, un período, y generar sus meses o trimestres con vista previa (fin-8b1). */
function useGuardar(onCerrar: () => void) {
  const [oc, setOc] = useState(false);
  const ir = async (fn: () => Promise<{ mensaje: string }>) => { setOc(true); try { toast('ok', (await fn()).mensaje); onCerrar(); } catch (e) { toast('error', (e as Error).message); } finally { setOc(false); } };
  return { oc, ir };
}
const DOS = 'grid grid-cols-1 gap-4 sm:grid-cols-2';
const pie = (oc: boolean, ok: boolean, guardar: () => void, cancelar: () => void, txt = 'Guardar', icono = 'save') =>
  <><Boton variante="ghost" onClick={cancelar}>Cancelar</Boton><Boton variante="primary" icono={icono} ocupado={oc} disabled={oc || !ok} onClick={guardar}>{txt}</Boton></>;

export function ModalFiscal({ x, onCerrar }: { x: Partial<FiscalCtb>; onCerrar: () => void }) {
  const y = new Date().getFullYear(), [f, setF] = useState({ nombre: x.nombre ?? `Año fiscal ${y}`, ejercicio: String(x.ejercicio ?? y), fecha_inicio: x.fecha_inicio ?? `${y}-01-01`, fecha_fin: x.fecha_fin ?? `${y}-12-31` });
  const { oc, ir } = useGuardar(onCerrar), ok = !!f.fecha_inicio && !!f.fecha_fin && f.fecha_fin >= f.fecha_inicio;
  const guardar = () => void ir(() => ap.guardarFiscal({ ...f, id: x.id ?? 0, ejercicio: Number(f.ejercicio) || y }));
  return (
    <Modal abierto onCerrar={onCerrar} titulo={x.id ? `Editar ${x.nombre}` : 'Nuevo año fiscal'} subtitulo="En República Dominicana el año fiscal más común va del 1 de enero al 31 de diciembre" icono="calendar-range"
      onSubmit={(e) => { e.preventDefault(); guardar(); }} pie={pie(oc, ok, guardar, onCerrar)}>
      <div className={DOS}>
        <Campo etiqueta="Nombre" obligatorio className="sm:col-span-2" maxLength={100} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
        <Fecha etiqueta="Desde" valor={f.fecha_inicio} onCambiar={(v) => setF({ ...f, fecha_inicio: v })} />
        <Fecha etiqueta="Hasta" min={f.fecha_inicio} valor={f.fecha_fin} onCambiar={(v) => setF({ ...f, fecha_fin: v, ejercicio: v.slice(0, 4) })} />
        <Campo etiqueta="Ejercicio (año que se declara)" inputMode="numeric" maxLength={4} value={f.ejercicio} onChange={(e) => setF({ ...f, ejercicio: e.target.value.replace(/\D/g, '') })} />
      </div>
    </Modal>
  );
}

export function ModalPeriodo({ x, fiscales, onCerrar }: { x: Partial<PeriodoCtb>; fiscales: FiscalCtb[]; onCerrar: () => void }) {
  const abiertos = fiscales.filter((f) => f.estado === 'abierto');
  const [f, setF] = useState({ periodo_fiscal_id: x.periodo_fiscal_id ?? abiertos[0]?.id ?? 0, nombre: x.nombre ?? '', tipo: x.tipo ?? 'manual', numero: x.numero ? String(x.numero) : '', fecha_inicio: x.fecha_inicio ?? '', fecha_fin: x.fecha_fin ?? '' });
  const { oc, ir } = useGuardar(onCerrar), ok = !!f.periodo_fiscal_id && f.nombre.trim().length > 1 && !!f.fecha_inicio && f.fecha_fin >= f.fecha_inicio;
  const guardar = () => void ir(() => ap.guardarPeriodo({ ...f, id: x.id ?? 0 }));
  return (
    <Modal abierto onCerrar={onCerrar} titulo={x.id ? `Editar ${x.nombre}` : 'Nuevo período'} subtitulo={x.asientos ? 'Tiene asientos: solo se puede cambiar el nombre' : undefined} icono="calendar-days"
      onSubmit={(e) => { e.preventDefault(); guardar(); }} pie={pie(oc, ok, guardar, onCerrar)}>
      <div className={DOS}>
        <Seleccion etiqueta="Año fiscal" obligatorio className="sm:col-span-2" valor={String(f.periodo_fiscal_id || '')} placeholder="Elegir…" onCambiar={(v) => setF({ ...f, periodo_fiscal_id: Number(v) || 0 })}
          opciones={abiertos.map((a) => ({ valor: String(a.id), etiqueta: a.nombre }))} />
        <Campo etiqueta="Nombre" obligatorio maxLength={100} placeholder="Enero 2026" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
        <Campo etiqueta="Número en el año (opcional)" inputMode="numeric" maxLength={2} value={f.numero} onChange={(e) => setF({ ...f, numero: e.target.value.replace(/\D/g, '') })} />
        <Fecha etiqueta="Desde" deshabilitado={!!x.asientos} valor={f.fecha_inicio} onCambiar={(v) => setF({ ...f, fecha_inicio: v })} />
        <Fecha etiqueta="Hasta" deshabilitado={!!x.asientos} min={f.fecha_inicio} valor={f.fecha_fin} onCambiar={(v) => setF({ ...f, fecha_fin: v })} />
      </div>
    </Modal>
  );
}

export function ModalGenerar({ f, onCerrar }: { f: FiscalCtb; onCerrar: () => void }) {
  const [tipo, setTipo] = useState('mensual'), { oc, ir } = useGuardar(onCerrar);
  const { datos: p } = useConsulta(`/api/contabilidad/periodo_propuesta?id=${f.id}&tipo=${tipo}`, () => ap.propuesta(f.id, tipo), { mantener: true });
  const nuevos = p?.filter((x) => !x.existe && !x.choca).length ?? 0;
  return (
    <Modal abierto onCerrar={onCerrar} titulo={`Generar períodos · ${f.nombre}`} subtitulo="Se crean solo los que faltan; lo que ya existe o choca se salta" icono="sparkles"
      pie={pie(oc, nuevos > 0, () => void ir(() => ap.generar(f.id, tipo)), onCerrar, nuevos ? `Crear ${nuevos}` : 'Nada que crear', 'sparkles')}>
      <Apilado>
        <Alternar etiqueta="Tipo" valor={tipo} onCambiar={setTipo} opciones={[{ valor: 'mensual', etiqueta: '12 meses', icono: 'calendar-days' }, { valor: 'trimestral', etiqueta: '4 trimestres', icono: 'calendar-range' }]} />
        {!p ? <Cargando /> : <ul className={RENGLONES}>{p.map((x) => (
          <li key={x.numero} className={cn('grid grid-cols-ctb-prop items-center gap-x-4 gap-y-1 rounded-lg border border-border px-4 py-2 text-sm [&>svg]:row-span-2 [&>svg]:size-4',
            x.existe ? 'opacity-60 [&>svg]:text-muted-foreground' : x.choca ? '[&>em]:text-aviso-texto [&>svg]:text-aviso-texto' : '[&>em]:text-primary [&>svg]:text-primary')}><Icono n={x.existe ? 'circle-check' : x.choca ? 'circle-alert' : 'plus'} />
            <b>{x.nombre}</b><em className="col-start-3 row-span-2 row-start-1 text-xs font-bold not-italic">{x.existe ? 'Ya existe' : x.choca ? `Choca con «${x.choca}»` : 'Se creará'}</em><small className="col-start-2 text-xs text-muted-foreground">{api.fd(x.fecha_inicio)} – {api.fd(x.fecha_fin)}</small></li>))}</ul>}
      </Apilado>
    </Modal>
  );
}
