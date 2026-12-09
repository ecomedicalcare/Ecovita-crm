import { useEffect, useState } from 'react';
import { Boton, BotonIcono, Icono, Interruptor, Modal, Vacio, confirmar, toast } from '@/kit';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { CAJA } from './clases';

/**
 * Plantillas de correo a empresas (empresas-2; Configuraciones › Notificaciones › «Correo a empresas» del CRM): la
 * lista con la predeterminada primero, y el formulario (nombre, asunto, mensaje con {variables}, adjuntar el Reporte de
 * salud y/o las evaluaciones, predeterminada, activa), con «Enviar prueba». Permiso: puede_cfg_notificaciones.
 */
interface Pl { id: number; nombre: string; asunto: string; cuerpo: string; adjuntar_reporte: boolean; adjuntar_evaluaciones: boolean; es_predeterminada: boolean; activo: boolean }
interface Datos { plantillas: Pl[]; variables: [string, string][]; admin_email: string }
const VACIA: Pl = { id: 0, nombre: '', asunto: '', cuerpo: '', adjuntar_reporte: true, adjuntar_evaluaciones: false, es_predeterminada: false, activo: true };
const B = '/api/empresas/plantillas';
const post = <T,>(a: string, c: unknown) => api<T>(`${B}?accion=${a}`, { method: 'POST', body: JSON.stringify(c) });

export function ModalPlantillas({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const [d, setD] = useState<Datos | null>(null);
  const [error, setError] = useState('');
  const [f, setF] = useState<Pl | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const cargar = () => api<Datos>(B, { cache: 'no-store' }).then(setD).catch((e: Error) => setError(e.message));
  useEffect(() => { if (abierto) (setF(null), setError(''), void cargar()); }, [abierto]);
  const accion = async (fn: () => Promise<{ mensaje: string }>) => {
    setOcupado(true);
    try { toast('ok', (await fn()).mensaje); await cargar(); return true; } catch (e) { toast('error', (e as Error).message); return false; } finally { setOcupado(false); }
  };
  const guardar = async () => { if (f && (await accion(() => post('guardar', f)))) setF(null); };
  const eliminar = async (p: Pl) => {
    if ((await confirmar({ title: `¿Eliminar «${p.nombre}»?`, icon: 'warning', confirmButtonText: 'Eliminar' })).isConfirmed) await accion(() => post('eliminar', { id: p.id }));
  };
  const pie = f
    ? <><Boton onClick={() => setF(null)}>Volver</Boton><div className="ck-modal__foot-r">
        <Boton icono="send" disabled={ocupado || !f.asunto || !f.cuerpo} onClick={() => void accion(() => post('probar', f))}>Enviar prueba</Boton>
        <Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></div></>
    : <><Boton onClick={onCerrar}>Cerrar</Boton><Boton variante="primary" icono="plus" onClick={() => setF({ ...VACIA })}>Nueva plantilla</Boton></>;
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Plantillas de correo a empresas" icono="mail" tamano="lg" pie={pie}
      subtitulo="Las usan Empresas, el Reporte de salud y Evaluación médica › Enviar a empresas.">
      {error ? <Vacio icono="lock" error titulo="No se pueden ver las plantillas" detalle={error} /> : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>
        : f ? (
          <div className="ck-apilado">
            <label className="ck-field"><span className="ck-label">Nombre</span><input className="ck-input" maxLength={80} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></label>
            <label className="ck-field"><span className="ck-label">Asunto</span><input className="ck-input" maxLength={200} value={f.asunto} onChange={(e) => setF({ ...f, asunto: e.target.value })} /></label>
            <label className="ck-field"><span className="ck-label">Mensaje</span><textarea className="ck-textarea" rows={8} maxLength={8000} value={f.cuerpo} onChange={(e) => setF({ ...f, cuerpo: e.target.value })} /></label>
            <p className="ck-hint"><Icono n="braces" /> Variables: {d.variables.map(([k, t]) => <code key={k} title={t} className="mr-1 mb-1 inline-block text-xs">{`{${k}}`}</code>)}</p>
            <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
              <Interruptor etiqueta="Adjuntar el Reporte de salud" checked={f.adjuntar_reporte} onChange={(e) => setF({ ...f, adjuntar_reporte: e.target.checked })} />
              <Interruptor etiqueta="Adjuntar las evaluaciones" checked={f.adjuntar_evaluaciones} onChange={(e) => setF({ ...f, adjuntar_evaluaciones: e.target.checked })} />
              <Interruptor etiqueta="Predeterminada" checked={f.es_predeterminada} onChange={(e) => setF({ ...f, es_predeterminada: e.target.checked, activo: e.target.checked || f.activo })} />
              <Interruptor etiqueta="Activa" checked={f.activo} onChange={(e) => setF({ ...f, activo: e.target.checked, es_predeterminada: e.target.checked && f.es_predeterminada })} />
            </div>
            <p className="ck-hint"><Icono n="info" /> La prueba va a {d.admin_email || 'el correo de la clínica (configúralo en Configuraciones)'} con datos de ejemplo.</p>
          </div>)
        : !d.plantillas.length ? <Vacio icono="mail" titulo="Sin plantillas todavía" detalle="Mientras no haya, se usa el texto de fábrica." />
        : <ul className="m-0 grid list-none gap-2 p-0">{d.plantillas.map((p) => (
            <li key={p.id} className={cn(CAJA, 'max-xs:flex-col max-xs:items-stretch', !p.activo && 'opacity-65')}>
              <div className="grid min-w-0 flex-1 gap-0.5 [&>small]:wrap-anywhere [&>small]:text-muted-foreground"><b>{p.nombre}</b><small>{p.asunto}</small>
                <span className="mt-1 flex flex-wrap gap-1">{p.es_predeterminada && <span className="ck-tag ck-tag--ok">Predeterminada</span>}{p.adjuntar_reporte && <span className="ck-tag ck-tag--info">Reporte</span>}
                  {p.adjuntar_evaluaciones && <span className="ck-tag ck-tag--viol">Evaluaciones</span>}{!p.activo && <span className="ck-tag ck-tag--warn">Inactiva</span>}</span></div>
              <span className="ck-acts max-xs:justify-end">
                {!p.es_predeterminada && <BotonIcono icono="star" etiqueta={`Hacer predeterminada «${p.nombre}»`} onClick={() => void accion(() => post('predeterminar', { id: p.id }))} />}
                <BotonIcono icono="pencil" etiqueta={`Editar «${p.nombre}»`} onClick={() => setF({ ...p })} />
                <BotonIcono icono="trash-2" tono="danger" etiqueta={`Eliminar «${p.nombre}»`} onClick={() => void eliminar(p)} />
              </span>
            </li>))}</ul>}
    </Modal>
  );
}
