import { useState } from 'react';
import { Boton, Icono, Modal, toast } from '@/kit';
import { enviar } from '../api';
import { err } from '../util';
import { leerImport } from './excel';
import { TEXTO } from '@/components/ecognia/tonos';
import { CAJA } from '../clases';
import { ZonaArchivo } from '../ZonaArchivo';

/** Importar cambios desde Excel o CSV: lee el archivo aquí, muestra cuántas filas trae y aplica con un resumen de errores. */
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
      <div className="flex min-w-0 flex-col gap-4">
        {!res && <ZonaArchivo icono="file-spreadsheet" acepta=".xlsx,.csv" elegir={(f) => void elegir(f)} titulo={nombre || 'Arrastra el .xlsx o .csv o toca para elegirlo'}
          detalle={filas ? `${filas.length} fila(s) con datos` : 'Máx. 5 MB · columnas: id, codigo, nombre, categoria, subcategoria, unidad, precio, estatus'} />}
        {res && <div className={CAJA}><b><Icono n={res.errores ? 'triangle-alert' : 'circle-check'} className={res.errores ? TEXTO.aviso : TEXTO.ok} /> {res.msg}</b>
          {res.detalle_errores.length > 0 && <ul className="m-0 pl-4 text-sm">{res.detalle_errores.map((d) => <li key={d}>{d}</li>)}</ul>}</div>}
      </div>
    </Modal>
  );
}
