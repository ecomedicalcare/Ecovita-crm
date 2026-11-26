import { useState } from 'react';
import type { VacunaCatalogo } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Interruptor, Modal, confirmar, toast } from '@/kit';
import { invalidar, useConsulta } from '@/lib/consulta';
import { claveVacunas, enviar, vacunasCatalogo } from '../api';
import { errorDe } from '../util';
import '@/kit/estilos/modulos/historia.css';

/**
 * Catálogo de vacunas (paso 6 del plan de Documentos médicos): las que se sugieren al registrar una vacuna, con lo que
 * previenen, las dosis de referencia y, si el centro lo define según el esquema del MSP, cada cuántos meses va el refuerzo
 * (con eso se sugiere la fecha del próximo). Lo edita quien configura la Historia clínica.
 */
type Fila = Omit<VacunaCatalogo, 'id'> & { id: number };
const NUEVA: Fila = { id: 0, nombre: '', previene: '', dosis: '', refuerzo_meses: null, notas: '', orden: 0, activo: true };

export function CatalogoVacunas({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const k = claveVacunas(true);
  const { datos } = useConsulta(k, () => vacunasCatalogo(k), { activa: abierto });
  const [ed, setEd] = useState<Fila | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const refrescar = () => { invalidar(claveVacunas(true)); invalidar(claveVacunas()); };
  const guardar = async () => {
    if (!ed?.nombre.trim()) return toast('warn', 'Escribe el nombre de la vacuna.');
    setOcupado(true);
    try { const r = await enviar('vacuna_catalogo_guardar', { ...ed, refuerzo_meses: ed.refuerzo_meses ?? '' }); toast('ok', r.msg ?? 'Guardado.'); setEd(null); refrescar(); }
    catch (e) { toast('error', errorDe(e)); } finally { setOcupado(false); }
  };
  const quitar = async (v: VacunaCatalogo) => {
    if (!(await confirmar({ title: `¿Quitar «${v.nombre}» del catálogo?`, html: 'Deja de sugerirse. Las vacunas ya registradas en los expedientes no cambian.', icon: 'warning', confirmButtonText: 'Quitar' })).isConfirmed) return;
    try { const r = await enviar('vacuna_catalogo_quitar', { id: v.id }); toast('ok', r.msg ?? 'Quitada.'); refrescar(); } catch (e) { toast('error', errorDe(e)); }
  };
  const p = (c: 'nombre' | 'previene' | 'dosis' | 'notas') => ({ value: ed?.[c] ?? '', onChange: (e: React.ChangeEvent<HTMLInputElement>) => setEd((o) => o && { ...o, [c]: e.target.value }) });
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Catálogo de vacunas" icono="syringe" tamano="lg"
      pie={<div className="ck-modal__foot-r"><Boton onClick={onCerrar}>Cerrar</Boton>{!ed && <Boton variante="primary" icono="plus" onClick={() => setEd({ ...NUEVA })}>Agregar vacuna</Boton>}</div>}>
      {ed ? (
        <div className="ck-grid">
          <div className="ck-field ck-span-2"><label className="ck-label" htmlFor="vcNom">Vacuna <span className="req">*</span></label><input className="ck-input" id="vcNom" maxLength={100} autoFocus {...p('nombre')} /></div>
          <div className="ck-field ck-span-2"><label className="ck-label" htmlFor="vcPrev">Previene</label><input className="ck-input" id="vcPrev" maxLength={160} placeholder="Enfermedad o enfermedades" {...p('previene')} /></div>
          <div className="ck-field"><label className="ck-label" htmlFor="vcDosis">Dosis de referencia</label><input className="ck-input" id="vcDosis" maxLength={120} placeholder="1.ª, 2.ª, refuerzo…" {...p('dosis')} /></div>
          <div className="ck-field"><label className="ck-label" htmlFor="vcRef">Refuerzo cada (meses)</label>
            <input type="number" className="ck-input" id="vcRef" min={1} max={600} value={ed.refuerzo_meses ?? ''} placeholder="Según el esquema del MSP"
              onChange={(e) => setEd((o) => o && { ...o, refuerzo_meses: e.target.value === '' ? null : Number(e.target.value) })} /></div>
          <div className="ck-field ck-span-2"><label className="ck-label" htmlFor="vcNotas">Notas</label><input className="ck-input" id="vcNotas" maxLength={500} {...p('notas')} /></div>
          <div className="ck-field"><label className="ck-label" htmlFor="vcOrden">Orden</label><input type="number" className="ck-input" id="vcOrden" min={0} max={999} value={ed.orden}
            onChange={(e) => setEd((o) => o && { ...o, orden: Number(e.target.value) || 0 })} /></div>
          <div className="ck-field"><span className="ck-label">Estado</span><Interruptor etiqueta="Se sugiere al registrar" checked={ed.activo} onChange={(e) => setEd((o) => o && { ...o, activo: e.target.checked })} /></div>
          <div className="ck-span-2 hc-vcat__acc"><Boton onClick={() => setEd(null)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></div>
        </div>
      ) : (
        <ul className="hc-vcat scroll-sutil">
          {(datos?.rows ?? []).map((v) => (
            <li key={v.id} className={v.activo ? '' : 'is-off'}>
              <span className="hc-vacc__ico"><Icono n="syringe" /></span>
              <div><b>{v.nombre}</b><small>{[v.previene, v.dosis, v.refuerzo_meses ? `refuerzo cada ${v.refuerzo_meses} ${v.refuerzo_meses === 1 ? 'mes' : 'meses'}` : '', v.activo ? '' : 'no se sugiere'].filter(Boolean).join(' · ') || 'Sin detalles'}</small></div>
              <span className="ck-acts"><BotonIcono icono="pencil" etiqueta={`Editar ${v.nombre}`} onClick={() => setEd({ ...v })} />
                <BotonIcono icono="trash-2" tono="danger" etiqueta={`Quitar ${v.nombre}`} onClick={() => void quitar(v)} /></span>
            </li>))}
          {datos && !datos.rows.length && <li className="hc-box__vacio">El catálogo está vacío.</li>}
        </ul>
      )}
    </Modal>
  );
}
