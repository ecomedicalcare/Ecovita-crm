import { useRef, useState } from 'react';
import type { ImportVad } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Interruptor, Modal, Seleccion, nf, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { COLOR, SUB, conK } from './clases';
import { importar } from './api';
import { excelVad, leerArchivo } from './xlsx';

/**
 * Importar Excel/CSV (vademecum.js · Import + vademecum-import.php): plantilla, arrastrar el archivo, VISTA PREVIA (no se
 * guarda nada) con nuevos / a actualizar / duplicados / errores y una muestra; luego importar todo o nada.
 */
interface Props { abierto: boolean; onCerrar: () => void; centro: string; alTerminar: () => void }
const guardar = (b: Blob, n: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = n; a.click(); window.setTimeout(() => URL.revokeObjectURL(a.href), 1500); };

export function ModalImportar({ abierto, onCerrar, centro, alTerminar }: Props) {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [filas, setFilas] = useState<string[][] | null>(null);
  const [modo, setModo] = useState('saltar'), [activar, setActivar] = useState(true);
  const [prev, setPrev] = useState<ImportVad | null>(null), [hecho, setHecho] = useState<ImportVad | null>(null), [ocupado, setOcupado] = useState(false);
  const [sobre, setSobre] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const reiniciar = () => { setArchivo(null); setFilas(null); setPrev(null); setHecho(null); };
  const elegir = async (f: File | undefined) => {
    if (!f) return;
    if (!/\.(xlsx|csv)$/i.test(f.name)) return toast('warn', 'Formato no permitido. Usa .xlsx o .csv.');
    if (f.size > 5 * 1024 * 1024) return toast('warn', 'El archivo supera el límite de 5 MB.');
    setPrev(null); setHecho(null); setArchivo(f);
    try { setFilas(await leerArchivo(f)); } catch (e) { setArchivo(null); toast('error', e instanceof Error ? e.message : 'No se pudo leer el archivo.'); }
  };
  const correr = async (previsualizar: boolean) => {
    if (!filas) return;
    setOcupado(true);
    try {
      const r = await importar({ filas, previsualizar, duplicados: modo, activar });
      if (previsualizar) setPrev(r); else { setHecho(r); setPrev(null); toast('ok', r.msg ?? 'Importación completa.'); alTerminar(); }
    } catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo importar.'); } finally { setOcupado(false); }
  };
  const res = hecho ?? prev;
  const cerrar = () => { reiniciar(); onCerrar(); };
  return (
    <Modal abierto={abierto} onCerrar={cerrar} icono="file-up" titulo="Importar medicamentos" subtitulo="Desde Excel (.xlsx) o CSV, con vista previa antes de guardar"
      pie={<><Boton variante="ghost" onClick={cerrar}>Cerrar</Boton>
        {!hecho && (prev ? <Boton variante="primary" icono="upload" ocupado={ocupado} disabled={!prev.nuevos && !prev.actualizar} onClick={() => void correr(false)}>Importar {nf(prev.nuevos + prev.actualizar)}</Boton>
          : <Boton variante="primary" icono="eye" ocupado={ocupado} disabled={!filas} onClick={() => void correr(true)}>Vista previa</Boton>)}</>}>
      <div className="flex flex-col gap-4">
        <ol className="m-0 grid gap-1 pl-5 text-sm">
          <li><b>Descarga la plantilla</b> (o usa un Excel exportado desde aquí). <Boton variante="ghost" tamano="sm" icono="download" onClick={() => void excelVad(null, false, centro).then((x) => guardar(x.blob, x.nombre))}>Plantilla Excel</Boton></li>
          <li><b>Llena una fila por medicamento.</b> Basta con la columna <code>nombre_comercial</code>; también se aceptan CSV con «;» o «,».</li>
          <li><b>Súbela y revisa la vista previa</b> antes de importar.</li>
        </ol>
        <label className={cn('grid cursor-pointer justify-items-center gap-1 rounded-lg border-2 border-dashed p-6 text-center outline-none focus-visible:ring-3 focus-visible:ring-ring/50 animable:transition-colors hover:border-primary', sobre ? 'border-primary bg-primary/8' : 'border-primary/40')} tabIndex={0} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setSobre(true); }} onDragLeave={() => setSobre(false)} onDrop={(e) => { e.preventDefault(); setSobre(false); void elegir(e.dataTransfer.files[0]); }}>
          <input ref={input} type="file" accept=".xlsx,.csv" hidden onChange={(e) => { void elegir(e.target.files?.[0]); e.target.value = ''; }} />
          <span className="grid size-12 place-items-center rounded-lg bg-primary/12 text-primary dark:text-primary-claro [&>svg]:size-6" aria-hidden="true"><Icono n="file-spreadsheet" /></span><b>Arrastra el archivo aquí o toca para elegirlo</b><small className={SUB}>.xlsx o .csv · máximo 5 MB</small>
        </label>
        {archivo && <div className="flex items-center gap-2 rounded-md bg-muted py-2 pr-2 pl-3 text-sm [&>svg]:size-4 [&>svg]:text-ok-texto"><Icono n="file-check-2" /> <b>{archivo.name}</b> <small className={SUB}>{(archivo.size / 1024).toFixed(0)} KB · {filas ? `${nf(filas.length)} filas leídas` : 'leyendo…'}</small>
          <BotonIcono icono="x" etiqueta="Quitar archivo" className="ml-auto" onClick={reiniciar} /></div>}
        <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-contenido-accion">
          <Seleccion etiqueta="Si un medicamento ya existe" valor={modo} onCambiar={(v) => { setModo(v); setPrev(null); }}
            opciones={[{ valor: 'saltar', etiqueta: 'Saltarlo (no tocar el existente)' }, { valor: 'actualizar', etiqueta: 'Actualizarlo con los datos del archivo' }]} />
          <Interruptor checked={activar} onChange={(e) => { setActivar(e.target.checked); setPrev(null); }} etiqueta={<span>Activar los importados</span>} />
        </div>
        {res && <div className="grid gap-2">
          <div className="grid grid-cols-3 gap-2 text-center md:grid-cols-5 [&>div]:grid [&>div]:rounded-md [&>div]:bg-k/9 [&>div]:p-2 [&_b]:text-lg [&_b]:text-k [&_span]:text-xs [&_span]:text-muted-foreground">
            <div style={conK(COLOR.gris)}><b>{nf(res.filas)}</b><span>filas leídas</span></div>
            <div style={conK(COLOR.ok)}><b>{nf(hecho ? hecho.insertados ?? 0 : res.nuevos)}</b><span>{hecho ? 'nuevos guardados' : 'nuevos'}</span></div>
            <div style={conK(COLOR.info)}><b>{nf(hecho ? hecho.actualizados ?? 0 : res.actualizar)}</b><span>{hecho ? 'actualizados' : 'a actualizar'}</span></div>
            <div style={conK(COLOR.aviso)}><b>{nf(res.duplicados)}</b><span>ya existen (se saltan)</span></div>
            <div style={conK(COLOR.peligro)}><b>{nf(res.errores)}</b><span>con error</span></div>
          </div>
          {res.errores > 0 && <details className="text-sm"><summary className="flex min-h-12 cursor-pointer items-center gap-2 font-semibold text-destructive-texto [&>svg]:size-4"><Icono n="triangle-alert" /> {nf(res.errores)} fila{res.errores === 1 ? '' : 's'} con problemas</summary><ul className="scroll-oculto mt-1 max-h-36 overflow-auto pl-5">{res.detalle_errores.map((x) => <li key={x}>{x}</li>)}</ul></details>}
          {prev?.muestra && prev.muestra.length > 0 && <div className="scroll-oculto overflow-x-auto"><table className="w-full border-collapse text-sm [&_td]:border-b [&_td]:border-border [&_td]:p-2 [&_th]:border-b [&_th]:border-border [&_th]:p-2 [&_th]:text-left [&_th]:text-xs [&_th]:text-muted-foreground [&_th]:uppercase"><thead><tr><th>Fila</th><th>Medicamento</th><th>Principio activo</th><th>Categoría</th><th>Estado</th></tr></thead>
            <tbody>{prev.muestra.map((x) => <tr key={x.fila}><td>{x.fila}</td><td><b>{x.nombre}</b> {x.concentracion}{x.controlado && <Insignia tono="peligro" className="ml-1">Controlado</Insignia>}</td><td>{x.principio || '—'}</td><td>{x.categoria || '—'}</td>
              <td><Insignia tono={x.estado === 'nuevo' ? 'ok' : x.estado === 'actualizar' ? 'info' : 'aviso'}>{x.estado === 'nuevo' ? 'Nuevo' : x.estado === 'actualizar' ? 'Actualizar' : 'Ya existe'}</Insignia></td></tr>)}</tbody></table>
            {prev.filas > 10 && <p className={cn(SUB, 'mt-2')}>Se muestran las primeras 10 filas.</p>}</div>}
        </div>}
      </div>
    </Modal>
  );
}
