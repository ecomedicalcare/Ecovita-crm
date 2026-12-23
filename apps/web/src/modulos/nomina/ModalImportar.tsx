import { useState } from 'react';
import type { FilaEmpleado, ResultadoImportacion } from '@ecovita/shared';
import { Apilado, Boton, Modal, toast, ZonaArchivo } from '@/kit';
import { importar } from './api';
import { APOYO } from './clases';
import { Insignia } from '@/components/ecognia/Insignias';

/**
 * Importar empleados desde Excel o CSV (nom-1): plantilla, elegir el archivo (se reconocen las columnas por su nombre),
 * importar y ver qué filas se omitieron y por qué. Empareja por cédula o pasaporte: no duplica a nadie. El salario de quien
 * ya tiene uno no se toca (los cambios van por el historial, con su motivo).
 */
const excel = () => import('./importar-excel');
type Leido = { nombre: string; filas: FilaEmpleado[]; reconocidas: string[]; faltan: string[] };

export function ModalImportar({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const [arch, setArch] = useState<Leido | null>(null);
  const [res, setRes] = useState<ResultadoImportacion | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const cerrar = () => { setArch(null); setRes(null); onCerrar(); };
  const elegir = async (f: File | undefined) => {
    if (!f) return;
    try { setArch({ nombre: f.name, ...(await (await excel()).leerEmpleados(f)) }); setRes(null); } catch (e) { toast('error', (e as Error).message); }
  };
  const subir = async () => {
    if (!arch) return;
    setOcupado(true);
    try { const r = await importar(arch.nombre, arch.filas); toast(r.omitidos.length ? 'warn' : 'ok', r.mensaje); setRes(r); setArch(null); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={abierto} onCerrar={cerrar} tamano="lg" icono="file-spreadsheet" titulo="Importar empleados"
      subtitulo="Por cédula o pasaporte: el que ya existe se actualiza y el nuevo se crea."
      pie={<><Boton onClick={cerrar}>{res ? 'Listo' : 'Cancelar'}</Boton>
        {arch && <Boton variante="primary" icono="upload" ocupado={ocupado} onClick={() => void subir()}>Importar {arch.filas.length}</Boton>}</>}>
      <Apilado>
        {!res && <div className="flex flex-wrap items-center gap-2">
          <ZonaArchivo clase="flex-1 basis-60" icono="file-spreadsheet" accept=".xlsx,.csv" texto="Elige el .xlsx o .csv con los empleados"
            elegido={arch ? `${arch.nombre} · ${arch.filas.length} filas` : undefined} onArchivo={(x) => void elegir(x)} />
          <Boton icono="download" onClick={() => void excel().then((m) => m.descargarPlantilla()).catch((e: Error) => toast('error', e.message))}>Plantilla</Boton>
        </div>}
        {arch && <p className={APOYO}>Columnas reconocidas: {arch.reconocidas.join(', ')}.{arch.faltan.length > 0 && ` No vienen: ${arch.faltan.join(', ')}.`}</p>}
        {res && <>
          <div className="flex flex-wrap gap-2"><Insignia tono="ok">Nuevos: {res.nuevos}</Insignia>
            <Insignia tono="info">Actualizados: {res.actualizados}</Insignia>
            {res.omitidos.length > 0 && <Insignia tono="peligro">Omitidos: {res.omitidos.length}</Insignia>}</div>
          {res.omitidos.length > 0 && <ul className="m-0 grid max-h-96 list-none gap-2 overflow-y-auto p-0 text-sm">
            {res.omitidos.map((o) => <li key={o.fila} className="flex gap-2"><b className="tabular-nums">Fila {o.fila}</b><span>{o.motivo}</span></li>)}</ul>}
        </>}
      </Apilado>
    </Modal>
  );
}
