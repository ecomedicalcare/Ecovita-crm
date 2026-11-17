import { useRef, useState } from 'react';
import type { ImportVad } from '@ecovita/shared';
import { Boton, Icono, Interruptor, Modal, nf, toast } from '@/kit';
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
    <Modal abierto={abierto} onCerrar={cerrar} acento="#059669" icono="file-up" titulo="Importar medicamentos" subtitulo="Desde Excel (.xlsx) o CSV, con vista previa antes de guardar"
      pie={<><Boton variante="ghost" onClick={cerrar}>Cerrar</Boton>
        {!hecho && (prev ? <Boton variante="primary" icono="upload" ocupado={ocupado} disabled={!prev.nuevos && !prev.actualizar} onClick={() => void correr(false)}>Importar {nf(prev.nuevos + prev.actualizar)}</Boton>
          : <Boton variante="primary" icono="eye" ocupado={ocupado} disabled={!filas} onClick={() => void correr(true)}>Vista previa</Boton>)}</>}>
      <div className="vd-imp">
        <ol className="vd-pasos">
          <li><b>Descarga la plantilla</b> (o usa un Excel exportado desde aquí). <button type="button" className="vd-a" onClick={() => void excelVad(null, false, centro).then((x) => guardar(x.blob, x.nombre))}><Icono n="download" /> Plantilla Excel</button></li>
          <li><b>Llena una fila por medicamento.</b> Basta con la columna <code>nombre_comercial</code>; también se aceptan CSV con «;» o «,».</li>
          <li><b>Súbela y revisa la vista previa</b> antes de importar.</li>
        </ol>
        <label className={`vd-drop${sobre ? ' is-sobre' : ''}`} tabIndex={0} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setSobre(true); }} onDragLeave={() => setSobre(false)} onDrop={(e) => { e.preventDefault(); setSobre(false); void elegir(e.dataTransfer.files[0]); }}>
          <input ref={input} type="file" accept=".xlsx,.csv" hidden onChange={(e) => { void elegir(e.target.files?.[0]); e.target.value = ''; }} />
          <span className="vd-drop__ico"><Icono n="file-spreadsheet" /></span><b>Arrastra el archivo aquí o toca para elegirlo</b><small>.xlsx o .csv · máximo 5 MB</small>
        </label>
        {archivo && <div className="vd-file"><Icono n="file-check-2" /> <b>{archivo.name}</b> <small>{(archivo.size / 1024).toFixed(0)} KB · {filas ? `${nf(filas.length)} filas leídas` : 'leyendo…'}</small>
          <button type="button" className="ck-iconbtn" aria-label="Quitar archivo" title="Quitar archivo" onClick={reiniciar}><Icono n="x" /></button></div>}
        <div className="vd-imp-opts">
          <label className="vd-campo"><span className="ck-label">Si un medicamento ya existe</span>
            <select className="ck-select" value={modo} onChange={(e) => { setModo(e.target.value); setPrev(null); }}><option value="saltar">Saltarlo (no tocar el existente)</option><option value="actualizar">Actualizarlo con los datos del archivo</option></select></label>
          <Interruptor checked={activar} onChange={(e) => { setActivar(e.target.checked); setPrev(null); }} etiqueta={<span>Activar los importados</span>} />
        </div>
        {res && <div className="vd-imp-res">
          <div className="vd-imp-kpis">
            <div style={{ ['--k' as string]: '#64748b' }}><b>{nf(res.filas)}</b><span>filas leídas</span></div>
            <div style={{ ['--k' as string]: '#059669' }}><b>{nf(hecho ? hecho.insertados ?? 0 : res.nuevos)}</b><span>{hecho ? 'nuevos guardados' : 'nuevos'}</span></div>
            <div style={{ ['--k' as string]: '#2563eb' }}><b>{nf(hecho ? hecho.actualizados ?? 0 : res.actualizar)}</b><span>{hecho ? 'actualizados' : 'a actualizar'}</span></div>
            <div style={{ ['--k' as string]: '#d97706' }}><b>{nf(res.duplicados)}</b><span>ya existen (se saltan)</span></div>
            <div style={{ ['--k' as string]: '#dc2626' }}><b>{nf(res.errores)}</b><span>con error</span></div>
          </div>
          {res.errores > 0 && <details className="vd-imp-errs"><summary><Icono n="triangle-alert" /> {nf(res.errores)} fila{res.errores === 1 ? '' : 's'} con problemas</summary><ul>{res.detalle_errores.map((x) => <li key={x}>{x}</li>)}</ul></details>}
          {prev?.muestra && prev.muestra.length > 0 && <div className="vd-imp-tabla"><table><thead><tr><th>Fila</th><th>Medicamento</th><th>Principio activo</th><th>Categoría</th><th>Estado</th></tr></thead>
            <tbody>{prev.muestra.map((x) => <tr key={x.fila}><td>{x.fila}</td><td><b>{x.nombre}</b> {x.concentracion}{x.controlado && <span className="ck-tag ck-tag--danger">Controlado</span>}</td><td>{x.principio || '—'}</td><td>{x.categoria || '—'}</td>
              <td><span className={`ck-tag ${x.estado === 'nuevo' ? 'ck-tag--ok' : x.estado === 'actualizar' ? 'ck-tag--info' : 'ck-tag--warn'}`}>{x.estado === 'nuevo' ? 'Nuevo' : x.estado === 'actualizar' ? 'Actualizar' : 'Ya existe'}</span></td></tr>)}</tbody></table>
            {prev.filas > 10 && <p className="vd-hint">Se muestran las primeras 10 filas.</p>}</div>}
        </div>}
      </div>
    </Modal>
  );
}
