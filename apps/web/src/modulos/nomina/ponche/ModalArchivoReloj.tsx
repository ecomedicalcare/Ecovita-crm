import { useEffect, useMemo, useState } from 'react';
import {
  FORMATOS_FECHA, MAPEO_ZKTECO, NOMBRE_FORMATO, leerArchivoReloj, mapeoArchivoSchema, partirArchivo, type MapeoArchivo, type RelojFila, type ResultadoIngreso,
} from '@ecovita/shared';
import { Alternar, Apilado, Boton, Campo, CampoControl, Celda, Modal, nf, Tabla, toast, ZonaArchivo } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Casilla } from '@/components/ecognia/Chips';

import { APOYO, CAMPOS } from '../clases';
import { importarReloj } from './api';

/**
 * Subir el archivo de cualquier reloj (pon-3a, R1): el «attlog.dat» de ZKTeco sale solo; para otro formato se dice qué
 * columna es cada cosa, una sola vez por reloj (se recuerda). Se ve una muestra antes de subir. Lo repetido no se duplica (R5).
 */
const SEPARADORES = { auto: 'Detectar solo', tab: 'Tabulador', coma: 'Coma', punto_coma: 'Punto y coma' } as const;
const esZk = (m: MapeoArchivo) => (Object.keys(MAPEO_ZKTECO) as (keyof MapeoArchivo)[]).every((k) => m[k] === MAPEO_ZKTECO[k]);

export function ModalArchivoReloj({ r, onCerrar }: { r: RelojFila | null; onCerrar: () => void }) {
  const [archivo, setArchivo] = useState<{ nombre: string; texto: string } | null>(null);
  const [m, setM] = useState<MapeoArchivo>(MAPEO_ZKTECO);
  const [formato, setFormato] = useState('zk');
  const [ocupado, setOcupado] = useState(false);
  const [hecho, setHecho] = useState<ResultadoIngreso | null>(null);
  useEffect(() => {
    if (!r) return;
    const base = r.columnas ?? MAPEO_ZKTECO;
    setArchivo(null); setHecho(null); setM(base); setFormato(esZk(base) ? 'zk' : 'otro');
  }, [r]);
  const muestra = useMemo(() => (archivo ? partirArchivo(archivo.texto, m.separador).slice(0, 3) : []), [archivo, m.separador]);
  const leido = useMemo(() => (archivo ? leerArchivoReloj(archivo.texto, m) : null), [archivo, m]);
  if (!r) return null;
  const elegir = async (f: File) => {
    if (f.size > 8_000_000) { toast('error', 'El archivo pasa de 8 MB: súbalo por partes.'); return; }
    setHecho(null); setArchivo({ nombre: f.name, texto: await f.text() });
  };
  const subir = async () => {
    const x = mapeoArchivoSchema.safeParse(m);
    if (!x.success || !leido?.filas.length) { toast('error', 'No hay marcas que se entiendan: revise las columnas.'); return; }
    setOcupado(true);
    try { const res = await importarReloj(r.id, leido.filas, x.data); setHecho(res); toast('ok', res.mensaje); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const col = (k: 'codigo' | 'fecha' | 'hora' | 'tipo', opcional = false) => (e: { target: { value: string } }) =>
    setM({ ...m, [k]: e.target.value === '' && opcional ? null : Number(e.target.value) });
  const ancho = Math.max(1, ...muestra.map((f) => f.length));
  return (
    <Modal abierto onCerrar={onCerrar} icono="file-up" tamano="lg" titulo={`Subir archivo de ${r.nombre}`}
      pie={hecho ? <Boton variante="primary" onClick={onCerrar}>Listo</Boton>
        : <><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="upload" ocupado={ocupado} onClick={() => void subir()}>Subir marcas</Boton></>}>
      <Apilado>
        <p className={APOYO}>El archivo que baja el reloj por memoria USB o con su programa (TXT o CSV). Si en Excel, guárdelo como CSV.</p>
        <ZonaArchivo texto="Elegir el archivo del reloj" elegido={archivo?.nombre} accept=".dat,.txt,.csv,.tsv,text/plain,text/csv" icono="file-up" onArchivo={(f) => void elegir(f)} />
        <Alternar etiqueta="Formato del archivo" valor={formato} opciones={[{ valor: 'zk', etiqueta: 'ZKTeco (attlog.dat)' }, { valor: 'otro', etiqueta: 'Otro formato' }]}
          onCambiar={(v) => { setFormato(v); if (v === 'zk') setM(MAPEO_ZKTECO); }} />
        {formato === 'otro' && <>
          <div className={CAMPOS}>
            <CampoControl etiqueta="Columna del código *"><Campo claseEntrada="tabular-nums" type="number" min={1} max={30} value={m.codigo} onChange={col('codigo')} /></CampoControl>
            <CampoControl etiqueta="Columna de la fecha *"><Campo claseEntrada="tabular-nums" type="number" min={1} max={30} value={m.fecha} onChange={col('fecha')} /></CampoControl>
            <CampoControl etiqueta="Columna de la hora" ayuda="Vacía si la fecha trae la hora"><Campo claseEntrada="tabular-nums" type="number" min={1} max={30} value={m.hora ?? ''} onChange={col('hora', true)} /></CampoControl>
            <CampoControl etiqueta="Columna del tipo" ayuda="Opcional (entrada, salida…)"><Campo claseEntrada="tabular-nums" type="number" min={1} max={30} value={m.tipo ?? ''} onChange={col('tipo', true)} /></CampoControl>
            <CampoControl etiqueta="Cómo viene la fecha"><select className="ck-select w-full" value={m.formato} onChange={(e) => setM({ ...m, formato: e.target.value as MapeoArchivo['formato'] })}>
              {FORMATOS_FECHA.map((f) => <option key={f} value={f}>{NOMBRE_FORMATO[f]}</option>)}</select></CampoControl>
            <CampoControl etiqueta="Separador"><select className="ck-select w-full" value={m.separador} onChange={(e) => setM({ ...m, separador: e.target.value as MapeoArchivo['separador'] })}>
              {Object.entries(SEPARADORES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></CampoControl>
          </div>
          <Casilla etiqueta="La primera línea son los títulos" checked={m.encabezado} onCheckedChange={(v) => setM({ ...m, encabezado: v === true })} />
        </>}
        {muestra.length > 0 && <Tabla etiqueta="Muestra del archivo" acciones={false} cols={`repeat(${ancho}, minmax(max-content, 1fr))`}
          cabeceras={Array.from({ length: ancho }, (_, i) => `Columna ${i + 1}`)}>
          {muestra.map((f, i) => <div key={i} role="row" className="ck-fila">
            {Array.from({ length: ancho }, (_, j) => <Celda key={j} etiqueta={`Columna ${j + 1}`}><span className="tabular-nums whitespace-nowrap">{f[j] ?? ''}</span></Celda>)}
          </div>)}
        </Tabla>}
        {leido && !hecho && <Aviso tono={leido.filas.length ? 'info' : 'aviso'} titulo={`${nf(leido.filas.length)} marca${leido.filas.length === 1 ? '' : 's'} lista${leido.filas.length === 1 ? '' : 's'} para subir`}>
          {leido.errores.length ? `${nf(leido.errores.length)} línea${leido.errores.length === 1 ? '' : 's'} no se entiende${leido.errores.length === 1 ? '' : 'n'} (por ejemplo, la ${leido.errores[0]}): revise las columnas.` : 'Todas las líneas se entienden.'}
          {leido.filas[0] && ` Primera: código ${leido.filas[0].codigo}, ${leido.filas[0].hora}.`}
        </Aviso>}
        {hecho && <Aviso tono={hecho.sin_dueno || hecho.cerradas ? 'aviso' : 'ok'} titulo="Archivo subido">{hecho.mensaje}
          {hecho.sin_dueno > 0 && ' Las de código sin dueño esperan en «Marcas con código sin dueño».'}</Aviso>}
      </Apilado>
    </Modal>
  );
}
