import { useState } from 'react';
import { ESTADOS_NOMINA_RECIBIDA } from '@ecovita/shared';
import { Boton, Icono, Vacio, fecha, nf, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import { CAMPOS, aFilas, descargarPlantilla, leerNomina, mapaInicial, type CampoNomina } from '../empresas/ficha/nomina-excel';
import { CAJA, SECCION_TITULO } from '../empresas/clases';
import { claveNominas, enviarNomina, nominas } from './api';

type Archivo = Awaited<ReturnType<typeof leerNomina>> & { nombre: string };
const TONO: Record<string, string> = { aviso: 'warn', ok: 'ok', neutro: '' };

/**
 * Subir la nómina desde el portal (empresas-7): la misma plantilla y el mismo lector del CRM (el Excel se lee aquí, en el
 * navegador), se eligen las columnas y se envía. Queda «por revisar» hasta que la clínica la aplica o la descarta.
 */
export function NominaPortal({ empresa }: { empresa: string }) {
  const { datos: l } = useConsulta(claveNominas, nominas);
  const [arch, setArch] = useState<Archivo | null>(null), [mapa, setMapa] = useState<Record<CampoNomina, number> | null>(null), [ocupado, setOcupado] = useState(false);
  const elegir = async (f: File | undefined) => {
    if (!f) return;
    try { const a = { ...(await leerNomina(f)), nombre: f.name }; setArch(a); setMapa(mapaInicial(a.cabecera, {})); } catch (e) { toast('error', (e as Error).message); }
  };
  const enviar = async () => {
    if (!arch || !mapa) return;
    if (mapa.documento < 0 || mapa.nombres < 0) return toast('error', 'Elige al menos las columnas de cédula o pasaporte y de nombres.');
    setOcupado(true);
    try { toast('ok', (await enviarNomina({ archivo: arch.nombre, filas: aFilas(arch.filas, arch.inicio, mapa) })).mensaje); setArch(null); setMapa(null); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <div className="ck-apilado">
      <section className="ck-card ck-apilado p-4" aria-labelledby="portal-nomina">
        <h2 id="portal-nomina" className="m-0 flex items-center gap-2 text-base font-bold"><Icono n="file-spreadsheet" /> Enviar la nómina actualizada</h2>
        <p className="m-0 text-sm text-muted-foreground">Sube el Excel (.xlsx) o CSV con tus empleados. La clínica revisa los nuevos, los cambios y las bajas antes de aplicarlos.</p>
        <div className="flex flex-wrap items-center gap-2">
          <label className={cn(CAJA, 'min-w-0 flex-1 basis-60 cursor-pointer border-dashed hover:border-marca focus-within:ring-3 focus-within:ring-ring/50')}>
            <Icono n="file-spreadsheet" /><span className="min-w-0 flex-1 truncate text-sm">{arch ? <b>{arch.nombre} · {nf(arch.filas.length)} filas</b> : 'Elige el .xlsx o .csv de la nómina'}</span>
            <input type="file" accept=".xlsx,.csv" className="sr-only" onChange={(e) => { void elegir(e.target.files?.[0]); e.target.value = ''; }} /></label>
          <Boton variante="ghost" icono="download" onClick={() => void descargarPlantilla(empresa)}>Plantilla</Boton>
        </div>
        {arch && mapa && <fieldset className="m-0 min-w-0 border-0 p-0">
          <legend className="pb-2 text-xs font-extrabold tracking-wider text-muted-foreground uppercase">Columnas del archivo</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {CAMPOS.map(([k, t]) => <label key={k} className="ck-field m-0 min-w-0"><span className="ck-label">{t}</span>
              <select className="ck-select w-full min-w-0" value={mapa[k]} onChange={(e) => setMapa({ ...mapa, [k]: Number(e.target.value) })}>
                <option value={-1}>— No viene —</option>{arch.cabecera.map((c, i) => <option key={i} value={i}>{c || `Columna ${i + 1}`}</option>)}</select></label>)}
          </div>
        </fieldset>}
        {arch && <div className="flex flex-wrap justify-end gap-2">
          <Boton onClick={() => { setArch(null); setMapa(null); }}>Cancelar</Boton>
          <Boton variante="primary" icono="send" ocupado={ocupado} onClick={() => void enviar()}>Enviar {nf(arch.filas.length)} empleados</Boton>
        </div>}
      </section>
      <section className="ck-card ck-apilado p-4" aria-label="Nóminas enviadas">
        <h2 className={SECCION_TITULO}><Icono n="history" /> Nóminas enviadas</h2>
        {!l ? <div className="eco-esqueleto" aria-busy="true"><i /></div>
          : !l.length ? <Vacio icono="inbox" titulo="Todavía no has enviado una nómina" />
          : <ul className="m-0 grid list-none gap-1.5 p-0">{l.map((n) => { const e = ESTADOS_NOMINA_RECIBIDA.find(([c]) => c === n.estado)!;
              return <li key={n.id} className={cn(CAJA, 'flex-wrap text-sm')}><Icono n="file-spreadsheet" />
                <span className="min-w-0 flex-1 basis-48 wrap-anywhere"><b>{n.archivo || 'Nómina'}</b> · {nf(n.total)} {n.total === 1 ? 'empleado' : 'empleados'} · {fecha(n.fecha)}</span>
                <span className={`ck-tag${TONO[e[2]] ? ` ck-tag--${TONO[e[2]]}` : ''}`}>{e[1]}</span></li>; })}</ul>}
      </section>
    </div>
  );
}
