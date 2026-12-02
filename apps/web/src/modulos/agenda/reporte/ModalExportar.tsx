import { EXP } from '../clasesPaneles';
import { useEffect, useState } from 'react';
import type { OpcionesAgenda } from '@ecovita/shared';
import { Alternar, Boton, Icono, Modal, toast } from '@/kit';
import { api, ErrorApi } from '@/lib/api';
import type { FiltrosAgenda } from '../api';
import { COLUMNAS, csvCitas, pdfCitas, type ColExport, type DatosExport } from './pdfCitas';
import '@/kit/estilos/modulos/agenda.css';

/**
 * «Exportar o imprimir» (menú Exportar de agenda.php): rango de fechas (por defecto lo que se ve en el calendario) con los
 * filtros activos; PDF con orientación y columnas a elegir (exportar-pdf.php), Excel (CSV) y «Imprimir vista actual»
 * vertical u horizontal. La elección de columnas se recuerda en este navegador.
 */
interface Props { abierto: boolean; onCerrar: () => void; f: FiltrosAgenda; desde: string; hasta: string; vista: string; op: OpcionesAgenda | undefined }
const LLAVE = 'ag-export-cols';
const colsIniciales = (): ColExport[] => { try { const c = JSON.parse(localStorage.getItem(LLAVE) ?? 'null') as ColExport[] | null; if (c?.length) return c; } catch { /* nada */ } return COLUMNAS.filter((c) => c[4]).map((c) => c[0]); };
const ESTADOS: Record<string, string> = { pendiente: 'Pendientes', confirmada: 'Confirmadas', completada: 'Completadas', cancelada: 'Canceladas', no_show: 'No se presentaron' };

export function ModalExportar({ abierto, onCerrar, f, desde, hasta, vista, op }: Props) {
  const [d, setD] = useState(desde); const [h, setH] = useState(hasta);
  const [cols, setCols] = useState<ColExport[]>(colsIniciales);
  const [horiz, setHoriz] = useState(true);
  const [ocupado, setOcupado] = useState<'' | 'pdf' | 'csv'>('');
  useEffect(() => { if (abierto) { setD(desde); setH(hasta); } }, [abierto, desde, hasta]);
  const poner = (c: ColExport) => setCols((x) => { const n = x.includes(c) ? x.filter((y) => y !== c) : [...x, c]; try { localStorage.setItem(LLAVE, JSON.stringify(n)); } catch { /* nada */ } return n; });
  const filtros = [f.estado && `Estado: ${ESTADOS[f.estado] ?? f.estado}`, f.buscar && `Buscar: ${f.buscar}`,
    f.medico && `Médico: ${op?.medicos.find((m) => m.id === f.medico)?.nombre ?? f.medico}`, f.origen && `Origen: ${f.origen === 'web' ? 'Web' : 'Admin'}`, `Desde: ${d}`, `Hasta: ${h}`].filter(Boolean) as string[];
  const traer = () => api<DatosExport>(`/api/agenda/exportar?${new URLSearchParams({ desde: d, hasta: h, estado: f.estado, buscar: f.buscar, medico: String(f.medico || ''), origen: f.origen })}`, { cache: 'no-store' });
  const exportar = async (tipo: 'pdf' | 'csv') => {
    if (!cols.length) return toast('warn', 'Selecciona al menos una columna.');
    if (!d || !h || h < d) return toast('warn', 'Revisa el rango de fechas.');
    setOcupado(tipo);
    try {
      const datos = await traer();
      if (tipo === 'pdf') await pdfCitas(datos, COLUMNAS.map((c) => c[0]).filter((c) => cols.includes(c)), horiz, filtros); else csvCitas(datos, COLUMNAS.map((c) => c[0]).filter((c) => cols.includes(c)));
      toast('ok', `${tipo === 'pdf' ? 'PDF' : 'CSV'} generado: ${datos.citas.length} cita${datos.citas.length === 1 ? '' : 's'}.`);
    } catch (e) { toast('error', e instanceof ErrorApi ? e.message : 'No se pudo exportar.'); } finally { setOcupado(''); }
  };
  const imprimirVista = (o: 'portrait' | 'landscape') => {
    onCerrar();
    const st = document.createElement('style'); st.id = 'agPrintOrientation'; st.textContent = `@page { size: A4 ${o}; margin: 12mm; }`;
    document.head.appendChild(st); document.documentElement.classList.add('ag-imprimiendo');
    const limpiar = () => { st.remove(); document.documentElement.classList.remove('ag-imprimiendo'); removeEventListener('afterprint', limpiar); };
    addEventListener('afterprint', limpiar);
    setTimeout(() => window.print(), 350);
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Exportar o imprimir" subtitulo="Las citas del rango con los filtros activos del calendario" icono="download" tamano="lg">
      <div className={EXP.raiz}>
        <section className={EXP.seccion}>
          <h4><Icono n="calendar-range" /> Rango de fechas</h4>
          <div className={EXP.rango}><label className="ck-label">Desde<input type="date" className="ck-input" value={d} onChange={(e) => setD(e.target.value)} /></label>
            <label className="ck-label">Hasta<input type="date" className="ck-input" value={h} min={d} onChange={(e) => setH(e.target.value)} /></label></div>
          <p className="ck-hint">{filtros.length > 2 ? `Filtros activos: ${filtros.slice(0, -2).join(' · ')}` : 'Sin filtros: salen todas las citas del rango.'}</p>
        </section>
        <section className={EXP.seccion}>
          <h4><Icono n="table" /> Columnas a incluir</h4>
          <div className={EXP.columnas}>{COLUMNAS.map(([k, l]) => <label key={k} className={EXP.columna(cols.includes(k))}><input type="checkbox" checked={cols.includes(k)} onChange={() => poner(k)} /> {l}</label>)}</div>
          <div className={EXP.fila}><Alternar etiqueta="Orientación del PDF" valor={horiz ? 'h' : 'v'} onCambiar={(v) => setHoriz(v === 'h')} opciones={[{ valor: 'h', etiqueta: 'Horizontal' }, { valor: 'v', etiqueta: 'Vertical' }]} />
            <span className={EXP.acciones}>
              <Boton variante="primary" icono="file-text" ocupado={ocupado === 'pdf'} onClick={() => void exportar('pdf')}>Exportar a PDF</Boton>
              <Boton variante="soft" icono="sheet" ocupado={ocupado === 'csv'} onClick={() => void exportar('csv')}>Excel (CSV)</Boton></span></div>
        </section>
        <section className={EXP.seccion}>
          <h4><Icono n="printer" /> Imprimir vista actual ({vista})</h4>
          <div className={EXP.acciones}><Boton variante="ghost" icono="file-text" onClick={() => imprimirVista('portrait')}>Vertical</Boton>
            <Boton variante="ghost" icono="file-text" className="is-h" onClick={() => imprimirVista('landscape')}>Horizontal</Boton></div>
          <p className="ck-hint">Imprime la vista Día, Semana, Mes, Año, Lista o Sala que tengas abierta ahora mismo.</p>
        </section>
      </div>
    </Modal>
  );
}
