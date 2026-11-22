import { useState } from 'react';
import { Boton, Icono, Modal, toast } from '@/kit';
import { enviar } from '../api';
import { err } from '../util';
import { leerImport } from './excel';

/** Importar cambios desde Excel o CSV (item-masivos-import.php): lee el archivo aquí, muestra cuántas filas trae y aplica con un resumen de errores. */
interface Res { actualizados: number; errores: number; detalle_errores: string[]; msg: string }
export function ModalImportar({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const [filas, setFilas] = useState<Record<string, string | number>[] | null>(null), [nombre, setNombre] = useState(''), [res, setRes] = useState<Res | null>(null), [ocupado, setOcupado] = useState(false);
  const cerrar = () => { setFilas(null); setNombre(''); setRes(null); onCerrar(); };
  const elegir = async (f: File | undefined) => { if (!f) return; setRes(null); try { setFilas(await leerImport(f)); setNombre(f.name); } catch (x) { toast('error', err(x, 'No se pudo leer el archivo.')); } };
  const aplicar = async () => {
    if (!filas?.length) return;
    setOcupado(true);
    try { const r = await enviar<Res>('importar', { filas }); setRes(r); toast(r.errores ? 'warn' : 'ok', r.msg); } catch (x) { toast('error', err(x)); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={abierto} onCerrar={cerrar} icono="file-up" titulo="Importar cambios desde Excel" subtitulo="Sube el archivo que exportaste (editado). Cada fila se identifica por su id o su código ITM."
      pie={res ? <Boton variante="primary" onClick={cerrar}>Listo</Boton> : <><Boton onClick={cerrar}>Cancelar</Boton>
        <Boton variante="primary" icono="upload" ocupado={ocupado} disabled={!filas?.length} onClick={() => void aplicar()}>Aplicar {filas?.length ? `${filas.length} fila(s)` : ''}</Boton></>}>
      <div className="ck-apilado">
        {!res && <label className="it-drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void elegir(e.dataTransfer.files[0]); }}>
          <input type="file" accept=".xlsx,.csv" onChange={(e) => void elegir(e.target.files?.[0])} />
          <span className="it-drop__ico"><Icono n="file-spreadsheet" /></span><span className="it-drop__t"><b>{nombre || 'Arrastra el .xlsx o .csv o toca para elegirlo'}</b>
            <small>{filas ? `${filas.length} fila(s) con datos` : 'Máx. 5 MB · columnas: id, codigo, nombre, categoria, subcategoria, unidad, precio, estatus'}</small></span></label>}
        {res && <div className="it-cl__caja"><b><Icono n={res.errores ? 'triangle-alert' : 'circle-check'} /> {res.msg}</b>
          {res.detalle_errores.length > 0 && <ul className="it-cl__rep">{res.detalle_errores.map((d) => <li key={d}>{d}</li>)}</ul>}</div>}
      </div>
    </Modal>
  );
}
