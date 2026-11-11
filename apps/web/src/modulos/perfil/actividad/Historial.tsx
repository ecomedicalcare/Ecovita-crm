import { useEffect, useState } from 'react';
import type { HistorialPerfil } from '@ecovita/shared';
import { Boton, Icono, Vacio, toast } from '@/kit';
import { ErrorApi } from '@/lib/api';
import { exportarHistorial, leerHistorial, type Filtros } from '../api';
import { useBasePerfil } from '../base';
import { fechaHora } from '../formato';

/** Historial de actividad (últimos 200) con filtros por módulo y fechas; exportar a CSV y Excel con esos filtros. */
const ICONOS: [string, string][] = [
  ['login', 'log-in'], ['logout', 'log-out'], ['crear', 'plus'], ['editar', 'pencil'], ['eliminar', 'trash-2'],
  ['ver', 'eye'], ['exportar', 'download'], ['restaurar', 'rotate-ccw'], ['password', 'key-round'], ['2fa', 'smartphone'],
];
const iconoAccion = (a: string) => ICONOS.find(([k]) => a.toLowerCase().includes(k))?.[1] ?? 'clipboard-list';

export function Historial({ version }: { version: number }) {
  const base = useBasePerfil();
  const [f, setF] = useState<Filtros>({ modulo: '', desde: '', hasta: '' });
  const [h, setH] = useState<HistorialPerfil | null>(null);
  const [exportando, setExportando] = useState<'' | 'csv' | 'xls'>('');

  useEffect(() => {
    const ctrl = new AbortController();
    leerHistorial(base, f, ctrl.signal).then(setH).catch(() => undefined);
    return () => ctrl.abort();
  }, [base, f, version]);

  const exportar = async (formato: 'csv' | 'xls') => {
    setExportando(formato);
    try {
      await exportarHistorial(base, f, formato);
    } catch (e) {
      toast('error', e instanceof ErrorApi ? e.message : 'No se pudo exportar.');
    }
    setExportando('');
  };
  const hayFiltros = !!(f.modulo || f.desde || f.hasta);

  return (
    <section className="ck-card eco-pf-caja">
      <div className="eco-pf-caja__head">
        <h3><Icono n="history" /> Historial de actividad</h3>
        <span className="ck-hint">{h ? `${h.registros.length} registro(s)${h.registros.length === 200 ? ' · se muestran los 200 más recientes' : ''}` : 'Cargando…'}</span>
      </div>
      <div className="eco-pf-filtros">
        <label className="ck-field">
          <span className="ck-label">Módulo</span>
          <select className="ck-input" value={f.modulo} onChange={(e) => setF({ ...f, modulo: e.target.value })}>
            <option value="">Todos</option>
            {h?.modulos.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </label>
        <label className="ck-field">
          <span className="ck-label">Desde</span>
          <input type="date" className="ck-input" value={f.desde} max={f.hasta || undefined} onChange={(e) => setF({ ...f, desde: e.target.value })} />
        </label>
        <label className="ck-field">
          <span className="ck-label">Hasta</span>
          <input type="date" className="ck-input" value={f.hasta} min={f.desde || undefined} onChange={(e) => setF({ ...f, hasta: e.target.value })} />
        </label>
        <div className="eco-pf-filtros__acc">
          {hayFiltros && <Boton icono="x" onClick={() => setF({ modulo: '', desde: '', hasta: '' })}>Limpiar</Boton>}
          <Boton icono="file-text" ocupado={exportando === 'csv'} disabled={!h?.registros.length} onClick={() => void exportar('csv')}>CSV</Boton>
          <Boton icono="file-spreadsheet" ocupado={exportando === 'xls'} disabled={!h?.registros.length} onClick={() => void exportar('xls')}>Excel</Boton>
        </div>
      </div>
      {h && h.registros.length === 0 ? (
        <Vacio icono="history" titulo={hayFiltros ? 'Nada con esos filtros' : 'Sin actividad registrada'} detalle={hayFiltros ? 'Cambia el módulo o las fechas.' : undefined} />
      ) : (
        <ul className="eco-pf-historial">
          {h?.registros.map((r) => (
            <li key={r.id}>
              <span className="eco-pf-historial__ico"><Icono n={iconoAccion(r.accion)} /></span>
              <span className="eco-pf-historial__txt">
                <b>{r.descripcion || r.accion}</b>
                <small>
                  {r.modulo && <span className="eco-pf-chip">{r.modulo}</span>} {r.accion} · {fechaHora(r.fecha)}{r.ip ? ` · ${r.ip}` : ''}
                </small>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
