import { useState } from 'react';
import type { ExpedienteHc, VacunaCatalogo, VacunaHc } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Modal, Vacio, confirmar, fecha, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveVacunas, enviar, vacunasCatalogo } from '../api';
import { LISTAS } from '../listas';
import { CabezaPane, errorDe, sumarDias } from '../util';
import { CatalogoVacunas } from './CatalogoVacunas';
import '@/kit/estilos/modulos/historia.css';

/** Fecha + N meses (AAAA-MM-DD), para sugerir el próximo refuerzo según el catálogo. */
const masMeses = (f: string, m: number) => { const d = new Date(`${f}T12:00:00`); d.setMonth(d.getMonth() + m); return d.toISOString().slice(0, 10); };

/** Vacunas: esquema con el próximo refuerzo (vencido / en 30 días), registrar, editar y quitar (con «Deshacer»). */
export function TabVacunas({ d, hoy }: { d: ExpedienteHc; hoy: string }) {
  const ed = d.puede.editar;
  const [modal, setModal] = useState<VacunaHc | 'nueva' | null>(null);
  const [cat, setCat] = useState(false);
  const kc = claveVacunas();
  const { datos: catalogo } = useConsulta(kc, () => vacunasCatalogo(kc), { mantener: true });
  const en30 = sumarDias(hoy, 30);
  const quitar = async (v: VacunaHc) => {
    if (!(await confirmar({ title: `¿Quitar ${v.nombre_vacuna}?`, icon: 'warning', confirmButtonText: 'Quitar' })).isConfirmed) return;
    try {
      const r = await enviar('vacuna_eliminar', { id: v.id });
      toast('ok', r.msg ?? 'Vacuna quitada.', { accion: { txt: 'Deshacer', fn: () => void enviar('vacuna_restaurar', { id: v.id }).catch((e) => toast('error', errorDe(e))) } });
    } catch (e) { toast('error', errorDe(e)); }
  };
  return (
    <>
      <CabezaPane ico="syringe" titulo="Vacunas" sub="Esquema de vacunación y próximos refuerzos"
        cta={<>{catalogo?.editar && <Boton variante="ghost" tamano="sm" icono="list" onClick={() => setCat(true)}>Catálogo</Boton>}
          {ed && <Boton variante="primary" tamano="sm" icono="plus" onClick={() => setModal('nueva')}>Registrar vacuna</Boton>}</>} />
      {d.vacunas.length ? (
        <div className="hc-cards">
          {d.vacunas.map((v, i) => {
            const pr = v.proximo_refuerzo, venc = !!pr && pr < hoy, pronto = !!pr && !venc && pr <= en30;
            return (
              <article key={v.id} className="hc-vacc" style={{ ['--i' as string]: i }}>
                <span className="hc-vacc__ico"><Icono n="syringe" /></span>
                <div className="hc-algc__t">
                  <b>{v.nombre_vacuna}</b>
                  <small>{[v.dosis, `aplicada el ${fecha(v.fecha_aplicacion)}`, v.lote ? `lote ${v.lote}` : '', v.administrada_en].filter(Boolean).join(' · ')}</small>
                  {v.notas && <p className="ck-muted">{v.notas}</p>}
                </div>
                {pr && <span className={`ck-tag ck-tag--${venc ? 'danger' : pronto ? 'warn' : 'info'}`}><Icono n="calendar-clock" /> Refuerzo {venc ? 'vencido' : fecha(pr)}</span>}
                {ed && <div className="ck-acts"><BotonIcono icono="pencil" etiqueta="Editar" onClick={() => setModal(v)} /><BotonIcono icono="trash-2" tono="danger" etiqueta="Quitar" onClick={() => void quitar(v)} /></div>}
              </article>
            );
          })}
        </div>
      ) : <Vacio icono="syringe" titulo="Sin vacunas registradas" detalle="Registra las vacunas del paciente y la fecha del próximo refuerzo para tenerlo presente en cada consulta." />}
      <ModalVacuna v={modal} hcId={d.hc.id} hoy={hoy} catalogo={catalogo?.rows ?? []} onCerrar={() => setModal(null)} />
      {catalogo?.editar && <CatalogoVacunas abierto={cat} onCerrar={() => setCat(false)} />}
    </>
  );
}

const VACIO = { nombre_vacuna: '', dosis: '', fecha_aplicacion: '', proximo_refuerzo: '', lote: '', administrada_en: '', notas: '' };
function ModalVacuna({ v, hcId, hoy, catalogo, onCerrar }: { v: VacunaHc | 'nueva' | null; hcId: number; hoy: string; catalogo: VacunaCatalogo[]; onCerrar: () => void }) {
  const x = v && v !== 'nueva' ? v : null;
  const [f, setF] = useState(VACIO);
  const [abierto, setAbierto] = useState<typeof v>(null);
  const [ocupado, setOcupado] = useState(false);
  if (v !== abierto) {
    setAbierto(v);
    if (v) setF({ nombre_vacuna: x?.nombre_vacuna ?? '', dosis: x?.dosis ?? '', fecha_aplicacion: x?.fecha_aplicacion ?? hoy, proximo_refuerzo: x?.proximo_refuerzo ?? '',
      lote: x?.lote ?? '', administrada_en: x?.administrada_en ?? '', notas: x?.notas ?? '' });
  }
  const guardar = async () => {
    if (!f.nombre_vacuna.trim() || !f.fecha_aplicacion) return toast('warn', 'La vacuna necesita nombre y fecha de aplicación.');
    setOcupado(true);
    try { await enviar('vacuna_guardar', { hc_id: hcId, id: x?.id ?? '', ...f }); toast('ok', 'Vacuna registrada.'); onCerrar(); }
    catch (e) { toast('error', errorDe(e)); } finally { setOcupado(false); }
  };
  const p = (k: keyof typeof VACIO) => ({ value: f[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((o) => ({ ...o, [k]: e.target.value })) });
  // Vacuna del catálogo: sus dosis de referencia como ayuda y, si el centro definió el intervalo, el próximo refuerzo sugerido
  const delCat = catalogo.find((c) => c.nombre.toLowerCase() === f.nombre_vacuna.trim().toLowerCase());
  const sugerido = delCat?.refuerzo_meses && f.fecha_aplicacion ? masMeses(f.fecha_aplicacion, delCat.refuerzo_meses) : '';
  const nombres = catalogo.length ? catalogo.map((c) => c.nombre) : LISTAS.hcVacList!;
  return (
    <Modal abierto={!!v} onCerrar={onCerrar} titulo="Vacuna" icono="syringe" tamano="sm" onSubmit={(e) => { e.preventDefault(); void guardar(); }}
      pie={<div className="ck-modal__foot-r"><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></div>}>
      <div className="ck-grid">
        <div className="ck-field ck-span-2"><label className="ck-label" htmlFor="hcVacNom">Vacuna <span className="req">*</span></label><input className="ck-input" id="hcVacNom" maxLength={100} list="hcVacCat" autoFocus {...p('nombre_vacuna')} />
          <datalist id="hcVacCat">{nombres.map((n) => <option key={n} value={n} />)}</datalist>{delCat?.previene && <small className="ck-muted">Previene: {delCat.previene}</small>}</div>
        <div className="ck-field"><label className="ck-label" htmlFor="hcVacDosis">Dosis</label><input className="ck-input" id="hcVacDosis" maxLength={30} placeholder={delCat?.dosis || '1.ª, refuerzo, anual…'} {...p('dosis')} /></div>
        <div className="ck-field"><label className="ck-label" htmlFor="hcVacFecha">Aplicada <span className="req">*</span></label><input type="date" className="ck-input" id="hcVacFecha" max={hoy} {...p('fecha_aplicacion')} /></div>
        <div className="ck-field"><label className="ck-label" htmlFor="hcVacProx">Próximo refuerzo</label><input type="date" className="ck-input" id="hcVacProx" min={f.fecha_aplicacion || undefined} {...p('proximo_refuerzo')} />
          {sugerido && sugerido !== f.proximo_refuerzo && <button type="button" className="hc-a hc-vac__sug" onClick={() => setF((o) => ({ ...o, proximo_refuerzo: sugerido }))}>Usar {fecha(sugerido)} (cada {delCat!.refuerzo_meses} meses)</button>}</div>
        <div className="ck-field"><label className="ck-label" htmlFor="hcVacLote">Lote</label><input className="ck-input" id="hcVacLote" maxLength={60} {...p('lote')} /></div>
        <div className="ck-field ck-span-2"><label className="ck-label" htmlFor="hcVacLugar">Aplicada en</label><input className="ck-input" id="hcVacLugar" maxLength={120} placeholder="Centro o lugar de aplicación" {...p('administrada_en')} /></div>
        <div className="ck-field ck-span-2"><label className="ck-label" htmlFor="hcVacNotas">Notas</label><textarea className="ck-textarea" id="hcVacNotas" rows={2} maxLength={2000} {...p('notas')} /></div>
      </div>
    </Modal>
  );
}
