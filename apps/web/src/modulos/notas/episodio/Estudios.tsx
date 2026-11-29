import { useRef, useState } from 'react';
import { CATEGORIAS_ARCHIVO, type ArchivoEval } from '@ecovita/shared';
import { Boton, Icono, Vacio, fecha, toast } from '@/kit';
import { invalidar, useConsulta } from '@/lib/consulta';
import { urlCrm } from '@/lib/crm';
import * as ev from '../../evaluaciones/form/api';
import { ModalVisor } from '../../evaluaciones/form/Visor';

/**
 * Estudios de la evaluación (estudios-visor.js, R43): los mismos análisis e imágenes de Evaluación médica, en vivo (cada
 * 15 s); se ven en el visor y, si se puede crear y la evaluación no está anulada, se suben aquí mismo. Los copiados del CRM abren
 * el archivo mismo (no la página PHP) hasta que se copien a la carpeta de Ecognia (docs/plan-desvincular-crm.md).
 */
export function Estudios({ evalId, puedeSubir, max = 8 }: { evalId: number; puedeSubir: boolean; max?: number }) {
  const k = ev.claveArchivos(evalId), inp = useRef<HTMLInputElement>(null);
  const { datos } = useConsulta(k, () => ev.archivos(k), { cadaMs: 15_000 });
  const [cat, setCat] = useState('laboratorio'), [ver, setVer] = useState<ArchivoEval | null>(null), [subiendo, setSubiendo] = useState(false), [todos, setTodos] = useState(false);
  const subir = async (f: FileList | null) => {
    const a = f?.[0]; if (!a) return;
    if (a.size > 15 * 1024 * 1024) { toast('warn', 'El archivo pasa de 15 MB.'); return; }
    setSubiendo(true);
    try { await ev.subirArchivo(evalId, cat, a); invalidar(k); toast('ok', 'Estudio agregado a la evaluación.'); } catch (e) { toast('error', (e as Error).message); }
    finally { setSubiendo(false); if (inp.current) inp.current.value = ''; }
  };
  const lista = datos ?? [], vis = todos ? lista : lista.slice(0, max);
  const nom = (c: string) => CATEGORIAS_ARCHIVO.find((x) => x[0] === c);
  return (
    <div className="nt-estudios">
      {!datos ? <div className="eco-esqueleto" aria-busy="true"><i /></div> : !lista.length ? <Vacio icono="folder-open" titulo="Sin estudios en esta evaluación" detalle="Lo que se cargue en la evaluación aparece aquí solo." />
        : <ul className="nt-estudios__l">{vis.map((a) => (
          <li key={a.id}><button type="button" className="nt-estudio" onClick={() => (a.origen === 'crm' ? window.open(urlCrm(`evaluacion-medica-actions.php?accion=ver_estudio_archivo&id=${a.legacyId ?? a.id}&raw=1`)!, '_blank', 'noopener') : setVer(a))}>
            <Icono n={nom(a.categoria)?.[2] ?? (a.ext === 'pdf' ? 'file-text' : 'image')} /><span><b>{a.nombre}</b><small>{nom(a.categoria)?.[1] ?? 'Estudio'} · {a.fecha ? fecha(a.fecha.slice(0, 10)) : ''}{a.origen === 'crm' ? ' · en el CRM' : ''}</small></span></button></li>))}</ul>}
      {lista.length > max && <button type="button" className="ck-btn ck-btn--ghost ck-btn--sm" onClick={() => setTodos(!todos)}>{todos ? 'Ver menos' : `Ver los ${lista.length}`}</button>}
      {puedeSubir && <div className="nt-estudios__subir">
        <select className="ck-select" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Tipo de estudio">{CATEGORIAS_ARCHIVO.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
        <Boton variante="soft" tamano="sm" icono="upload" ocupado={subiendo} onClick={() => inp.current?.click()}>Subir estudio (PDF o foto)</Boton>
        <input ref={inp} type="file" hidden accept="application/pdf,image/*" onChange={(e) => void subir(e.target.files)} /></div>}
      <ModalVisor archivo={ver} cerrar={() => setVer(null)} />
    </div>
  );
}
