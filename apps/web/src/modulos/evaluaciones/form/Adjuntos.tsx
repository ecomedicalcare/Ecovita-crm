import { useRef, useState } from 'react';
import type { ArchivoEval, Extraido, FormEval } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, confirmar, toast } from '@/kit';
import { invalidar, useConsulta } from '@/lib/consulta';
import { urlCrm } from '@/lib/crm';
import * as api from './api';
import { ModalExtraido, ModalVisor } from './Visor';

/**
 * Reportes adjuntos de una prueba (evaluacion-2b parte 2): subir PDF o foto (≤ 15 MB), verlo en el visor, quitarlo y
 * «Extraer datos»: lectura propia del sistema o, si Configuraciones lo permite, «Extraer con IA» (avisa antes qué envía).
 * Lo extraído se muestra para confirmar; solo entonces pasa al formulario. Los estudios del CRM se abren allá.
 */
const ICO: Record<string, string> = { pdf: 'file-text', png: 'image', jpg: 'image', jpeg: 'image', webp: 'image' };
const kb = (n: number) => (n >= 1024 ? `${(n / 1024).toFixed(1)} MB` : `${n} KB`);

export function Adjuntos({ d, categoria, ro, aplicar }: { d: FormEval; categoria: string; ro: boolean; aplicar: (r: Extraido) => void }) {
  const k = api.claveArchivos(d.id), inp = useRef<HTMLInputElement>(null);
  const { datos } = useConsulta(k, () => api.archivos(k), { activa: d.id > 0 });
  const { datos: ia } = useConsulta(api.CLAVE_IA, api.estadoIa, { activa: d.id > 0 });
  const [ocupado, setOcupado] = useState<number | 'subir' | null>(null);
  const [ver, setVer] = useState<ArchivoEval | null>(null), [res, setRes] = useState<Extraido | null>(null);
  const lista = (datos ?? []).filter((a) => a.categoria === categoria || (categoria === 'laboratorio' && a.categoria === 'analitica') || (categoria === 'otro' && a.categoria === 'diagnostico'));

  if (!d.id) return <p className="ev-adj__nota"><Icono n="paperclip" /> Guarda el borrador para adjuntar el reporte.</p>;
  const subir = async (fl: FileList | null) => {
    const a = fl?.[0]; if (!a) return;
    if (a.size > 15 * 1024 * 1024) { toast('warn', 'El archivo pasa de 15 MB.'); return; }
    setOcupado('subir');
    try { await api.subirArchivo(d.id, categoria, a); invalidar(k); toast('ok', 'Reporte adjuntado'); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(null); if (inp.current) inp.current.value = ''; }
  };
  const extraer = async (a: ArchivoEval, conIa: boolean) => {
    if (conIa && !(await confirmar({ title: '¿Leer con IA externa?', icon: 'question', confirmButtonText: 'Sí, enviar',
      html: `Se enviará <b>solo este documento</b> (${a.nombre}) a ${ia?.proveedor === 'gemini' ? 'Google Gemini' : 'Anthropic Claude'} para leer los valores. Quedará en la bitácora y nada se guarda sin que lo confirmes.` })).isConfirmed) return;
    setOcupado(a.id);
    try { const r = await api.extraer(a.id, conIa); if (!r.encontrados) toast('info', r.aviso ?? 'No se encontraron valores.'); else setRes(r); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(null); }
  };
  const quitar = async (a: ArchivoEval) => {
    if (!(await confirmar({ title: '¿Quitar este reporte?', text: `«${a.nombre}» irá a la papelera.`, icon: 'warning', confirmButtonText: 'Quitar' })).isConfirmed) return;
    try { await api.quitarArchivo(a.id); invalidar(k); toast('ok', 'Reporte quitado'); } catch (e) { toast('error', (e as Error).message); }
  };
  const iaConfig = async () => {
    const on = !ia?.permitida;
    if (!(await confirmar({ title: on ? '¿Permitir la lectura con IA externa?' : '¿Apagar la lectura con IA externa?', icon: 'question', confirmButtonText: on ? 'Permitir' : 'Apagar',
      html: on ? 'Aparecerá «Extraer con IA» en los reportes de Evaluación médica. Usa el proveedor y la clave de Configuraciones › IA y APIs.' : 'Solo quedará la lectura propia del sistema.' })).isConfirmed) return;
    try { await api.ponerIa(on); invalidar(api.CLAVE_IA); toast('ok', on ? 'Lectura con IA permitida' : 'Lectura con IA apagada'); } catch (e) { toast('error', (e as Error).message); }
  };
  return (
    <div className="ev-adj">
      <div className="ev-adj__h"><span><Icono n="paperclip" /> {categoria === 'otro' ? 'Otros estudios (ECG, ecografía…)' : 'Reporte del estudio'}</span>
        {ia?.puedeConfigurar && <BotonIcono icono="settings-2" etiqueta={ia.permitida ? 'Apagar la lectura con IA externa' : 'Permitir la lectura con IA externa'} onClick={() => void iaConfig()} />}
        {!ro && <><input ref={inp} type="file" hidden accept="application/pdf,image/png,image/jpeg,image/webp" onChange={(e) => void subir(e.target.files)} />
          <Boton variante="soft" tamano="sm" icono="upload" ocupado={ocupado === 'subir'} onClick={() => inp.current?.click()}>Adjuntar PDF o foto</Boton></>}</div>
      {lista.length > 0 && <ul className="ev-adj__l">{lista.map((a) => (
        <li key={a.id} className="ev-adj__i">
          <span className="ev-adj__ico"><Icono n={ICO[a.ext] ?? 'file'} /></span>
          <span className="ev-adj__t"><b>{a.nombre}</b><small>{a.ext.toUpperCase()}{a.kb ? ` · ${kb(a.kb)}` : ''}{a.origen === 'crm' ? ' · en el CRM' : ''}</small></span>
          {a.origen === 'crm' ? <a className="ck-btn ck-btn--ghost ck-btn--sm" href={urlCrm(`evaluacion-medica-actions.php?accion=ver_estudio_archivo&id=${a.legacyId ?? a.id}&raw=1`)!} target="_blank" rel="noopener"><Icono n="external-link" /> Ver en el CRM</a> : <>
            <BotonIcono icono="eye" etiqueta="Ver reporte" onClick={() => setVer(a)} />
            {!ro && categoria !== 'otro' && <Boton variante="ghost" tamano="sm" icono="scan-text" ocupado={ocupado === a.id} onClick={() => void extraer(a, false)}>Extraer datos</Boton>}
            {!ro && ia?.lista && categoria !== 'otro' && <Boton variante="ghost" tamano="sm" icono="sparkles" disabled={ocupado === a.id} onClick={() => void extraer(a, true)}>Extraer con IA</Boton>}
            {!ro && <BotonIcono icono="trash-2" etiqueta="Quitar reporte" onClick={() => void quitar(a)} />}</>}
        </li>))}</ul>}
      <ModalVisor archivo={ver} cerrar={() => setVer(null)} />
      <ModalExtraido r={res} cerrar={() => setRes(null)} aplicar={(r) => { aplicar(r); setRes(null); toast('ok', 'Valores pasados al formulario: revísalos y guarda.'); }} />
    </div>
  );
}
