import { useEffect, useState } from 'react';
import type { FilaNomina, PreviaNomina } from '@ecovita/shared';
import { Boton, Icono, Modal, toast } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';
import { useVista } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import { importar, previa } from './api-empleados';
import { CAMPOS, aFilas, descargarPlantilla, leerNomina, mapaInicial, type CampoNomina } from './nomina-excel';
import { CAJA } from '../clases';

/** Qué se hará con cada fila: etiqueta y tono de la insignia. */
const ACCION: Record<string, [string, string]> = { nuevo: ['Nuevo', 'ok'], vincular: ['Vincular', 'info'], actualizar: ['Actualizar', 'info'], mover: ['De otra empresa', 'warn'], omitir: ['Se omite', 'danger'] };
type Archivo = Awaited<ReturnType<typeof leerNomina>> & { nombre: string };
/** empresas-7: nómina enviada por la empresa desde el portal, ya en filas. */
export interface Recibida { id: number; archivo: string; filas: FilaNomina[] }

/**
 * Importar la nómina (empresas-3, plan-empresas §6): plantilla, subir el .xlsx o .csv, emparejar columnas (se recuerda por
 * empresa), vista previa con lo que falla en rojo y lo dudoso en ámbar, y la importación en un lote que se puede deshacer.
 * empresas-7: con `recibida` (la nómina que la empresa subió al portal) salta al paso de revisar y, al importar, queda aplicada.
 */
export function ModalNomina({ empresa, nombre, abierto, onCerrar, recibida = null }: {
  empresa: number; nombre: string; abierto: boolean; onCerrar: () => void; recibida?: Recibida | null;
}) {
  const [arch, setArch] = useState<Archivo | null>(null);
  const [mapa, setMapa] = useState<Record<CampoNomina, number> | null>(null);
  const [recordado, recordar] = useVista<Partial<Record<CampoNomina, string>>>(`emp-nomina-${empresa}`, {});
  const [rev, setRev] = useState<PreviaNomina | null>(null);
  const [bajas, setBajas] = useState(false);
  const [mover, setMover] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const cerrar = () => { setArch(null); setMapa(null); setRev(null); setBajas(false); setMover(false); onCerrar(); };
  const elegir = async (f: File | undefined) => {
    if (!f) return;
    try { const a = { ...(await leerNomina(f)), nombre: f.name }; setArch(a); setMapa(mapaInicial(a.cabecera, recordado)); setRev(null); }
    catch (e) { toast('error', (e as Error).message); }
  };
  const filas = () => (recibida ? recibida.filas : arch && mapa ? aFilas(arch.filas, arch.inicio, mapa) : []);
  const revisar = async () => {
    if (!recibida) {
      if (!arch || !mapa) return;
      if (mapa.documento < 0 || mapa.nombres < 0) return toast('error', 'Elige al menos las columnas de cédula o pasaporte y de nombres.');
      recordar(Object.fromEntries(CAMPOS.filter(([k]) => mapa[k] >= 0).map(([k]) => [k, arch.cabecera[mapa[k]]!])));
    }
    setOcupado(true);
    try { setRev(await previa(empresa, filas())); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  useEffect(() => { if (abierto && recibida) void revisar(); }, [abierto, recibida?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const confirmar = async () => {
    if (!recibida && (!arch || !mapa)) return;
    setOcupado(true);
    try { toast('ok', (await importar(empresa, { filas: filas(), archivo: recibida?.archivo || arch!.nombre, bajas, mover, recibida: recibida?.id })).mensaje); cerrar(); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const aplicar = rev ? rev.resumen.nuevo + rev.resumen.vincular + rev.resumen.actualizar + (mover ? rev.resumen.mover : 0) : 0;
  const pie = <>
    <Boton onClick={cerrar}>Cancelar</Boton>
    {(arch || recibida) && !rev && <Boton variante="primary" icono="list-checks" ocupado={ocupado} onClick={() => void revisar()}>Revisar {recibida?.filas.length ?? arch?.filas.length} filas</Boton>}
    {rev && <>{!recibida && <Boton icono="arrow-left" onClick={() => setRev(null)}>Columnas</Boton>}
      <Boton variante="primary" icono="upload" ocupado={ocupado} disabled={!aplicar && !(bajas && rev.bajas)} onClick={() => void confirmar()}>Importar {aplicar}</Boton></>}
  </>;
  return (
    <Modal abierto={abierto} onCerrar={cerrar} tamano="lg" icono="file-spreadsheet" titulo={recibida ? 'Revisar la nómina recibida' : 'Importar la nómina'} pie={pie}
      subtitulo={`${recibida ? `«${recibida.archivo || 'Nómina'}», enviada por la empresa desde el portal. ` : ''}Quien ya es paciente se vincula por su cédula o pasaporte: no se crea otro. Todo el lote se puede deshacer.`}>
      <div className="ck-apilado">
        {recibida && !rev && <p className="m-0 text-sm text-muted-foreground" aria-busy="true">Revisando {recibida.filas.length} filas…</p>}
        {!recibida && !rev && <div className="flex flex-wrap items-center gap-2">
          <label className={cn(CAJA, 'min-w-0 flex-1 basis-60 cursor-pointer border-dashed hover:border-marca focus-within:ring-3 focus-within:ring-ring/50')}>
            <Icono n="file-spreadsheet" /><span className="min-w-0 flex-1 truncate text-sm">{arch ? <b>{arch.nombre} · {arch.filas.length} filas</b> : 'Elige el .xlsx o .csv de la nómina'}</span>
            <input type="file" accept=".xlsx,.csv" className="sr-only" onChange={(e) => void elegir(e.target.files?.[0])} /></label>
          <Boton variante="ghost" icono="download" onClick={() => void descargarPlantilla(nombre)}>Plantilla</Boton>
        </div>}
        {arch && mapa && !rev && <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className="pb-2 text-xs font-extrabold tracking-wider text-muted-foreground uppercase">Columnas del archivo</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {CAMPOS.map(([k, t]) => <label key={k} className="ck-field m-0 min-w-0"><span className="ck-label">{t}</span>
              <select className="ck-select w-full min-w-0" value={mapa[k]} onChange={(e) => setMapa({ ...mapa, [k]: Number(e.target.value) })}>
                <option value={-1}>— No viene —</option>{arch.cabecera.map((c, i) => <option key={i} value={i}>{c || `Columna ${i + 1}`}</option>)}</select></label>)}
          </div>
        </fieldset>}
        {rev && <>
          <div className="flex flex-wrap gap-1.5">{Object.entries(rev.resumen).filter(([, n]) => n).map(([k, n]) =>
            <span key={k} className={`ck-tag ck-tag--${ACCION[k]![1]}`}>{ACCION[k]![0]}: {n}</span>)}
            {rev.bajas > 0 && <span className="ck-tag">No vienen en el archivo: {rev.bajas}</span>}</div>
          {rev.resumen.mover > 0 && <Casilla checked={mover} onCheckedChange={(v) => setMover(v === true)}
            etiqueta={`Pasar a esta empresa los ${rev.resumen.mover} que hoy son de otra`} />}
          {rev.bajas > 0 && <Casilla checked={bajas} onCheckedChange={(v) => setBajas(v === true)}
            etiqueta={`Marcar «ya no labora» a los ${rev.bajas} empleados activos que no vienen en el archivo`} />}
          <ul className="m-0 grid max-h-96 list-none gap-1.5 overflow-y-auto p-0">
            {rev.filas.filter((f) => f.errores.length || f.avisos.length || f.accion === 'mover').map((f) => (
              <li key={f.fila} className={cn(CAJA, 'items-start text-sm')}>
                <span className="font-mono text-xs text-muted-foreground">#{f.fila}</span>
                <span className="grid min-w-0 flex-1 gap-0.5"><b className="wrap-anywhere">{f.nombre}{f.documento && ` · ${f.documento}`}</b>
                  {f.errores.map((x) => <small key={x} className="text-destructive-texto">{x}</small>)}
                  {f.avisos.map((x) => <small key={x} className="text-aviso-texto">{x}</small>)}</span>
                <span className={`ck-tag ck-tag--${ACCION[f.accion]![1]}`}>{ACCION[f.accion]![0]}</span>
              </li>))}
          </ul>
          {rev.filas.every((f) => !f.errores.length && !f.avisos.length && f.accion !== 'mover') && <p className="m-0 text-sm text-muted-foreground">Todas las filas están bien.</p>}
        </>}
      </div>
    </Modal>
  );
}
