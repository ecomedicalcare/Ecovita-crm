import { useState } from 'react';
import { MOTIVOS_FIN, VIAS, type ExpedienteHc, type TratamientoHc } from '@ecovita/shared';
import { Autocompletar, Boton, BotonEnlace, BotonIcono, CajaBusqueda, Icono, Modal, confirmar, fecha, toast } from '@/kit';
import { Campo, CampoArea, Seleccion } from '@/components/ecognia/Campos';
import { Fecha } from '@/components/ecognia/CamposTiempo';
import { Conteo } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { AVISO_ALERGIA, AYUDA, ENLACE, ETIQUETA, GOTA, PIE_DER, SUBTITULO, TARJETA, VACIO_CAJA } from '../clases';
import { enCrm, enviar, meds, type MedCatalogo } from '../api';
import { CabezaPane, alergiaDe, conK, errorDe } from '../util';
import { GRIS, ROSA } from '../colores';

/**
 * Medicación: activos y finalizados (plegados), finalizar con motivo, reactivar, «sin medicación habitual», receta con
 * la activa y el modal con el Vademécum (posología usual) y aviso si el paciente es alérgico.
 */
export function TabMedicacion({ d, hoy, alerta }: { d: ExpedienteHc; hoy: string; alerta: boolean }) {
  const ed = d.puede.editar;
  const act = d.tratamientos.filter((t) => t.activo), fin = d.tratamientos.filter((t) => !t.activo);
  const sinMed = d.hc.no_aplica.includes('tratamientos');
  const [modal, setModal] = useState<TratamientoHc | 'nueva' | null>(null);
  const ejecutar = async (accion: string, datos: Record<string, unknown>, ok?: string) => {
    try { const r = await enviar(accion, datos); if (ok ?? r.msg) toast('ok', ok ?? r.msg!); } catch (e) { toast('error', errorDe(e)); }
  };
  const finalizar = async (t: TratamientoHc) => {
    const r = await confirmar({ title: `Finalizar ${t.medicamento}`, input: 'select', inputOptions: Object.fromEntries(MOTIVOS_FIN.map((m) => [m, m])), confirmButtonText: 'Finalizar' });
    if (r.isConfirmed) void ejecutar('tratamiento_estado', { id: t.id, activo: 0, motivo: r.value });
  };
  const fila = (t: TratamientoHc) => (
    <article key={t.id} style={conK(t.activo ? ROSA : GRIS)} className={cn(TARJETA, 'max-sm:flex-wrap', !t.activo && 'opacity-80')}>
      <span className={GOTA}><Icono n="pill" /></span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <b className="text-base wrap-anywhere">{t.medicamento}{t.principio_activo && <> <small className="text-xs font-semibold text-muted-foreground">{t.principio_activo}</small></>}</b>
        <p className="m-0 text-sm">{[t.dosis, VIAS[t.via ?? ''] ?? t.via, t.frecuencia, t.duracion].filter(Boolean).join(' · ')}</p>
        <small className={AYUDA}>Desde {fecha(t.fecha_inicio)}{t.fecha_fin ? ` hasta ${fecha(t.fecha_fin)}` : ''}{t.c_dx ? ` · por ${t.c_dx}` : ''}{t.motivo_fin ? ` · ${t.motivo_fin}` : ''}</small>
        {t.indicaciones && <small className={AYUDA}>{t.indicaciones}</small>}
      </div>
      {ed && (
        <div className="flex flex-wrap items-center gap-1">
          {t.activo ? <Boton variante="ghost" tamano="sm" icono="circle-stop" onClick={() => void finalizar(t)}>Finalizar</Boton>
            : <Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={() => void ejecutar('tratamiento_estado', { id: t.id, activo: 1 })}>Reactivar</Boton>}
          <BotonIcono icono="pencil" etiqueta="Editar" onClick={() => setModal(t)} />
        </div>
      )}
    </article>
  );
  return (
    <>
      <CabezaPane ico="pill" titulo="Medicación" sub="Lo indicado en las consultas se agrega solo; aquí también puedes registrar la medicación habitual."
        cta={<>
          {act.length > 0 && <BotonEnlace variante="ghost" tamano="sm" icono="file-plus-2" href={enCrm.receta(d.paciente.id, { hc: d.hc.id })}>Receta con la activa</BotonEnlace>}
          {ed && <Boton variante="primary" tamano="sm" icono="plus" onClick={() => setModal('nueva')}>Agregar</Boton>}
        </>} />
      <div className="flex flex-col gap-4">
      <h4 className={SUBTITULO}><Icono n="circle-play" /> Activos <Conteo>{act.length}</Conteo></h4>
      {act.length ? <div className="flex flex-col gap-2">{act.map(fila)}</div> : (
        <div className={VACIO_CAJA}>
          {sinMed ? 'Sin medicación habitual.' : 'Ningún medicamento activo.'}
          {ed && !sinMed && <> <button type="button" className={cn(ENLACE, 'pointer-coarse:min-h-12')} onClick={() => void ejecutar('no_aplica', { hc_id: d.hc.id, seccion: 'tratamientos', valor: 1 }, 'Registrado: sin medicación habitual.')}>Marcar «sin medicación habitual»</button></>}
        </div>
      )}
      {fin.length > 0 && (
        <details className="group">
          <summary className={cn(SUBTITULO, 'min-h-12 cursor-pointer list-none rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden')}>
            <Icono n="archive" /> Finalizados <Conteo>{fin.length}</Conteo><Icono n="chevron-down" className="ml-auto transition-transform group-open:rotate-180" /></summary>
          <div className="mt-2 flex flex-col gap-2">{fin.map(fila)}</div>
        </details>
      )}
      </div>
      <ModalTratamiento t={modal} d={d} hoy={hoy} alerta={alerta} onCerrar={() => setModal(null)} />
    </>
  );
}

const VACIO = { medicamento: '', medicamento_id: 0, principio_activo: '', dosis: '', via: 'oral', frecuencia: '', duracion: '', fecha_inicio: '', fecha_fin: '', indicaciones: '' };
function ModalTratamiento({ t, d, hoy, alerta, onCerrar }: { t: TratamientoHc | 'nueva' | null; d: ExpedienteHc; hoy: string; alerta: boolean; onCerrar: () => void }) {
  const x = t && t !== 'nueva' ? t : null;
  const [v, setV] = useState(VACIO);
  const [abierto, setAbierto] = useState<typeof t>(null);
  const [ocupado, setOcupado] = useState(false);
  const [falta, setFalta] = useState(false);
  if (t !== abierto) {
    setAbierto(t);
    setFalta(false);
    if (t) setV({ medicamento: x?.medicamento ?? '', medicamento_id: x?.medicamento_id ?? 0, principio_activo: x?.principio_activo ?? '', dosis: x?.dosis ?? '', via: x?.via ?? 'oral',
      frecuencia: x?.frecuencia ?? '', duracion: x?.duracion ?? '', fecha_inicio: x?.fecha_inicio ?? hoy, fecha_fin: x?.fecha_fin ?? '', indicaciones: x?.indicaciones ?? '' });
  }
  const alg = alergiaDe(`${v.medicamento} ${v.principio_activo}`, d.alergias, alerta);
  const elegir = (m: MedCatalogo) => setV((o) => ({
    ...o, medicamento: [m.nombre_comercial, m.concentracion].filter(Boolean).join(' '), medicamento_id: m.id, principio_activo: m.principio_activo ?? '',
    dosis: o.dosis || m.dosis_usual || '', via: m.via_usual && VIAS[m.via_usual] ? m.via_usual : o.via, frecuencia: o.frecuencia || m.frecuencia_usual || '', duracion: o.duracion || m.duracion_usual || '',
  }));
  const guardar = async () => {
    if (!v.medicamento.trim()) { setFalta(true); document.getElementById('hcTrMed')?.focus(); return; }
    setOcupado(true);
    try { await enviar('tratamiento_guardar', { hc_id: d.hc.id, id: x?.id ?? '', ...v, medicamento_id: v.medicamento_id || '' }); toast('ok', 'Medicación guardada.'); onCerrar(); }
    catch (e) { toast('error', errorDe(e)); } finally { setOcupado(false); }
  };
  const p = (k: keyof typeof VACIO) => ({ value: String(v[k] ?? ''), onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV((o) => ({ ...o, [k]: e.target.value })) });
  return (
    <Modal abierto={!!t} onCerrar={onCerrar} titulo="Medicación" icono="pill" onSubmit={(e) => { e.preventDefault(); void guardar(); }}
      pie={<div className={PIE_DER}><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></div>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-1.5 sm:col-span-2">
          <label className={ETIQUETA} htmlFor="hcTrMed">Medicamento <span className="text-destructive-texto">*</span></label>
          <CajaBusqueda>
            <Autocompletar<MedCatalogo> id="hcTrMed" maxLength={150} placeholder="Busca en el Vademécum…" autoFocus buscar={meds} elegir={elegir}
              texto={v.medicamento} onTexto={(s) => setV((o) => ({ ...o, medicamento: s, medicamento_id: 0 }))}
              pintar={(m) => <><span style={conK(ROSA)} className={cn(GOTA, 'size-8')}><Icono n="pill" /></span><div className="flex min-w-0 flex-1 flex-col"><b className="truncate">{m.nombre_comercial}{m.concentracion ? ` ${m.concentracion}` : ''}</b><small className={AYUDA}>{[m.principio_activo, m.forma_farmaceutica].filter(Boolean).join(' · ')}</small></div></>} />
          </CajaBusqueda>
          {falta && !v.medicamento.trim() && <span className="text-xs font-semibold text-destructive-texto" role="alert">Escribe el medicamento.</span>}
          {alg && <span className={AVISO_ALERGIA} role="alert"><Icono n="shield-alert" /> El paciente es alérgico a {alg.agente}</span>}
        </div>
        <Campo etiqueta="Principio activo" maxLength={120} {...p('principio_activo')} />
        <Campo etiqueta="Dosis" maxLength={60} placeholder="1 tableta" {...p('dosis')} />
        <Seleccion etiqueta="Vía" valor={v.via} onCambiar={(x) => setV((o) => ({ ...o, via: x }))} opciones={Object.entries(VIAS).map(([k, l]) => ({ valor: k, etiqueta: l }))} />
        <Campo etiqueta="Frecuencia" maxLength={60} placeholder="cada 8 horas" list="hcFrecList" {...p('frecuencia')} />
        <Campo etiqueta="Duración" maxLength={60} placeholder="7 días, indefinido…" list="hcDurList" {...p('duracion')} />
        <Fecha etiqueta="Desde" valor={v.fecha_inicio} onCambiar={(x) => setV((o) => ({ ...o, fecha_inicio: x }))} />
        <Fecha etiqueta="Hasta" min={v.fecha_inicio || undefined} valor={v.fecha_fin} onCambiar={(x) => setV((o) => ({ ...o, fecha_fin: x }))} />
        <CampoArea etiqueta="Indicaciones" className="sm:col-span-2 lg:col-span-3" rows={2} maxLength={2000} contador="cerca" {...p('indicaciones')} />
      </div>
    </Modal>
  );
}
