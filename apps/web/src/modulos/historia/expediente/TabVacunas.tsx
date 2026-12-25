import { useState } from 'react';
import type { ExpedienteHc, VacunaCatalogo, VacunaHc } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Modal, Vacio, confirmar, fecha, toast } from '@/kit';
import { Campo, CampoArea } from '@/components/ecognia/Campos';
import { Fecha } from '@/components/ecognia/CamposTiempo';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { AYUDA, ENLACE, GOTA, PIE_DER, REJILLA, TARJETA } from '../clases';
import { useConsulta } from '@/lib/consulta';
import { claveVacunas, enviar, vacunasCatalogo } from '../api';
import { LISTAS } from '../listas';
import { CabezaPane, conK, errorDe, sumarDias } from '../util';
import { CatalogoVacunas } from './CatalogoVacunas';
import { TURQUESA } from '../colores';

/** Fecha + N meses (AAAA-MM-DD), para sugerir el próximo refuerzo según el catálogo. */
const masMeses = (f: string, m: number) => { const d = new Date(`${f}T12:00:00`); d.setMonth(d.getMonth() + m); return d.toISOString().slice(0, 10); };


/** Vacunas: esquema con el próximo refuerzo (vencido / en 30 días), registrar, editar y quitar (con «Deshacer»). */
/** El refuerzo va al menos un día después de la aplicación (la API rechaza el mismo día). */
const diaDespues = (iso: string) => {
  if (!iso) return undefined;
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
};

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
          {ed && <Boton variante="soft" tamano="sm" icono="plus" onClick={() => setModal('nueva')}>Registrar vacuna</Boton>}</>} />
      {d.vacunas.length ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {d.vacunas.map((v) => {
            const pr = v.proximo_refuerzo, venc = !!pr && pr < hoy, pronto = !!pr && !venc && pr <= en30;
            return (
              <article key={v.id} style={conK(TURQUESA)} className={cn(TARJETA, 'flex-wrap')}>
                <span className={GOTA}><Icono n="syringe" /></span>
                <div className="flex min-w-0 flex-1 basis-48 flex-col gap-0.5">
                  <b className="text-base wrap-anywhere">{v.nombre_vacuna}</b>
                  <small className={AYUDA}>{[v.dosis, `aplicada el ${fecha(v.fecha_aplicacion)}`, v.lote ? `lote ${v.lote}` : '', v.administrada_en].filter(Boolean).join(' · ')}</small>
                  {v.notas && <p className={cn(AYUDA, 'm-0')}>{v.notas}</p>}
                </div>
                {pr && <Insignia tono={venc ? 'peligro' : pronto ? 'aviso' : 'info'} icono="calendar-clock">Refuerzo {venc ? 'vencido' : fecha(pr)}</Insignia>}
                {ed && <div className="flex gap-2"><BotonIcono icono="pencil" etiqueta="Editar" onClick={() => setModal(v)} /><BotonIcono icono="trash-2" tono="danger" etiqueta="Quitar" onClick={() => void quitar(v)} /></div>}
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
  const [falta, setFalta] = useState(false);
  if (v !== abierto) {
    setAbierto(v);
    setFalta(false);
    if (v) setF({ nombre_vacuna: x?.nombre_vacuna ?? '', dosis: x?.dosis ?? '', fecha_aplicacion: x?.fecha_aplicacion ?? hoy, proximo_refuerzo: x?.proximo_refuerzo ?? '',
      lote: x?.lote ?? '', administrada_en: x?.administrada_en ?? '', notas: x?.notas ?? '' });
  }
  const guardar = async () => {
    if (!f.nombre_vacuna.trim() || !f.fecha_aplicacion) { setFalta(true); return; }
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
      pie={<div className={PIE_DER}><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></div>}>
      <div className={REJILLA}>
        <div className="flex min-w-0 flex-col gap-1.5 sm:col-span-2">
          <Campo etiqueta="Vacuna" obligatorio error={falta && !f.nombre_vacuna.trim() ? 'Escribe el nombre de la vacuna.' : undefined} maxLength={100} list="hcVacCat" autoFocus ayuda={delCat?.previene ? `Previene: ${delCat.previene}` : undefined} {...p('nombre_vacuna')} />
          <datalist id="hcVacCat">{nombres.map((n) => <option key={n} value={n} />)}</datalist>
        </div>
        <Campo etiqueta="Dosis" maxLength={30} placeholder={delCat?.dosis || '1.ª, refuerzo, anual…'} {...p('dosis')} />
        <Fecha etiqueta="Aplicada" obligatorio error={falta && !f.fecha_aplicacion ? 'Elige la fecha de aplicación.' : undefined} max={hoy} valor={f.fecha_aplicacion} onCambiar={(x) => setF((o) => ({ ...o, fecha_aplicacion: x }))} />
        <div className="flex min-w-0 flex-col gap-1.5">
          <Fecha etiqueta="Próximo refuerzo" min={diaDespues(f.fecha_aplicacion)} valor={f.proximo_refuerzo} onCambiar={(x) => setF((o) => ({ ...o, proximo_refuerzo: x }))} />
          {sugerido && sugerido !== f.proximo_refuerzo && <button type="button" className={cn(ENLACE, 'pointer-coarse:min-h-12')} onClick={() => setF((o) => ({ ...o, proximo_refuerzo: sugerido }))}>Usar {fecha(sugerido)} (cada {delCat!.refuerzo_meses} meses)</button>}
        </div>
        <Campo etiqueta="Lote" maxLength={60} {...p('lote')} />
        <Campo etiqueta="Aplicada en" className="sm:col-span-2" maxLength={120} placeholder="Centro o lugar de aplicación" {...p('administrada_en')} />
        <CampoArea etiqueta="Notas" className="sm:col-span-2" rows={2} maxLength={2000} contador="cerca" {...p('notas')} />
      </div>
    </Modal>
  );
}
