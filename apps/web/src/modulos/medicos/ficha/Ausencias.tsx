import { useState } from 'react';
import type { Medico } from '@ecovita/shared';
import { Boton, BotonIcono, Campo, Fecha, Icono, Tarjeta, confirmar, toast } from '@/kit';
import { CajaIcono } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { RENGLON, RENGLONES, SUB } from '../clases';
import { useConsulta } from '@/lib/consulta';
import { agregarAusencia, ausencias, claveAusencias, quitarAusencia } from '../api';
import { Cabeza } from '../piezas';

/**
 * ag-1c · ausencias del médico: vacaciones, congreso o licencia (días completos). En esos días la Agenda no ofrece sus
 * horarios ni acepta citas suyas (salvo sobrecupo con permiso). Si ya tenía citas, se avisa para reagendarlas.
 */
const larga = (f: string) => new Date(`${f}T00:00:00`).toLocaleDateString('es-DO', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

export function Ausencias({ m }: { m: Medico }) {
  const { datos, recargar } = useConsulta(claveAusencias(m.id), () => ausencias(m.id));
  const [f, setF] = useState({ desde: '', hasta: '', motivo: '' }), [abierto, setAbierto] = useState(false), [ocupado, setOcupado] = useState(false);
  const hoy = new Date().toISOString().slice(0, 10);
  const guardar = async () => {
    setOcupado(true);
    try { const r = await agregarAusencia(m.id, { ...f, hasta: f.hasta || f.desde }); toast(r.citas ? 'warn' : 'ok', r.mensaje, { ms: r.citas ? 10_000 : 4000 }); setF({ desde: '', hasta: '', motivo: '' }); setAbierto(false); recargar(); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const quitar = async (id: number) => {
    if (!(await confirmar({ title: '¿Quitar esta ausencia?', text: 'La Agenda volverá a ofrecer sus horarios esos días.', icon: 'question', confirmButtonText: 'Quitar' })).isConfirmed) return;
    try { toast('ok', (await quitarAusencia(m.id, id)).mensaje); recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  return (
    <div className="flex flex-col gap-4">
      <Cabeza ico="calendar-x" titulo="Ausencias" sub="Vacaciones, congresos o licencias: esos días la Agenda no le asigna citas."
        extra={m.puedeEditar && !abierto && <Boton tamano="sm" icono="plus" onClick={() => setAbierto(true)}>Agregar ausencia</Boton>} />
      {abierto && (
        <Tarjeta libre clase="grid grid-cols-1 items-end gap-4 p-6 max-sm:p-4 sm:grid-cols-2 lg:grid-cols-4">
          <Fecha etiqueta="Desde" obligatorio min={hoy} valor={f.desde} onCambiar={(v) => setF({ ...f, desde: v })} />
          <Fecha etiqueta="Hasta" ayuda="Vacío: un solo día" min={f.desde || hoy} valor={f.hasta} onCambiar={(v) => setF({ ...f, hasta: v })} />
          <Campo etiqueta="Motivo" obligatorio className="sm:col-span-2" maxLength={120} placeholder="Vacaciones, congreso…" value={f.motivo} onChange={(e) => setF({ ...f, motivo: e.target.value })}
            ayuda="Al menos 3 letras." />
          <div className="col-span-full flex flex-wrap justify-end gap-2"><Boton onClick={() => setAbierto(false)}>Cancelar</Boton>
            <Boton variante="primary" icono="save" ocupado={ocupado} disabled={!f.desde || f.motivo.trim().length < 3} onClick={() => void guardar()}>Guardar ausencia</Boton></div>
        </Tarjeta>)}
      {!datos?.length ? <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground"><Icono n="info" /> Sin ausencias próximas.</p> : (
        <ul className={RENGLONES}>
          {datos.map((a) => (
            <li key={a.id} className={cn(RENGLON, 'flex-nowrap', a.hasta < hoy && 'opacity-60')}>
              <CajaIcono icono="calendar-x" />
              <span className="flex min-w-0 flex-1 flex-col"><b className="break-words">{a.desde === a.hasta ? larga(a.desde) : `${larga(a.desde)} al ${larga(a.hasta)}`}</b><small className={SUB}>{a.motivo}</small></span>
              {m.puedeEditar && <BotonIcono icono="trash-2" etiqueta="Quitar la ausencia" tono="danger" onClick={() => void quitar(a.id)} />}
            </li>))}
        </ul>)}
    </div>
  );
}
