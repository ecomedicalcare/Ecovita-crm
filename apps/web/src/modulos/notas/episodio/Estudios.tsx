import { useRef, useState } from 'react';
import { CATEGORIAS_ARCHIVO, type ArchivoEval } from '@ecovita/shared';
import { Boton, Cargando, FalloLinea, Icono, Seleccion, fecha, toast } from '@/kit';
import { CajaIcono } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { invalidar, useConsulta } from '@/lib/consulta';
import * as ev from '../../evaluaciones/form/api';
import { APOYO, FILA_BOTON } from '../clases';
import { ModalVisor } from '../../evaluaciones/form/Visor';

/**
 * Estudios de la evaluación : los mismos análisis e imágenes de Evaluación médica, al día cada 15 s; se ven en el visor
 * y, si se puede crear y la evaluación no está anulada, se suben aquí mismo.
 */
export function Estudios({ evalId, puedeSubir, max = 8 }: { evalId: number; puedeSubir: boolean; max?: number }) {
  const k = ev.claveArchivos(evalId), inp = useRef<HTMLInputElement>(null);
  const { datos, error, recargar } = useConsulta(k, () => ev.archivos(k), { cadaMs: 15_000 });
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
    <div className="flex min-w-0 flex-col gap-4">
      {error && !datos ? <FalloLinea mensaje="No se pudieron cargar los estudios" onReintentar={recargar} />
        : !datos ? <Cargando n={2} /> : !lista.length ? <p className={APOYO}><Icono n="folder-open" /> Sin análisis ni imágenes cargados.</p>
        : <ul className="m-0 grid min-w-0 list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2 xl:grid-cols-3">{vis.map((a) => (
          <li key={a.id} className="min-w-0"><button type="button" className={cn(FILA_BOTON, 'rounded-md p-2')} onClick={() => setVer(a)}>
            <CajaIcono icono={nom(a.categoria)?.[2] ?? (a.ext === 'pdf' ? 'file-text' : 'image')} />
            <span className="grid min-w-0"><b className="font-medium break-words">{a.nombre}</b><small className="text-xs text-muted-foreground">{[nom(a.categoria)?.[1] ?? 'Estudio', a.fecha && fecha(a.fecha.slice(0, 10))].filter(Boolean).join(' · ')}</small></span></button></li>))}</ul>}
      {(lista.length > max || puedeSubir) && <div className="flex min-w-0 flex-wrap items-center gap-2">
        {lista.length > max && <Boton variante="ghost" onClick={() => setTodos(!todos)}>{todos ? 'Ver menos' : `Ver los ${lista.length}`}</Boton>}
        {puedeSubir && <><Seleccion className="w-56 max-sm:w-full" aria-label="Tipo de estudio" valor={cat} onCambiar={setCat} opciones={CATEGORIAS_ARCHIVO.map(([v, t]) => ({ valor: v, etiqueta: t }))} />
          <Boton variante="soft" icono="upload" ocupado={subiendo} onClick={() => inp.current?.click()}>Subir PDF o foto</Boton>
          <input ref={inp} type="file" hidden accept="application/pdf,image/*" onChange={(e) => void subir(e.target.files)} /></>}
      </div>}
      <ModalVisor archivo={ver} cerrar={() => setVer(null)} />
    </div>
  );
}
