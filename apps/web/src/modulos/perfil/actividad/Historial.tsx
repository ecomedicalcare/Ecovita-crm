import { useState } from 'react';
import type { HistorialPerfil } from '@ecovita/shared';
import { Insignia } from '@/components/ecognia/Insignias';
import { Boton, Cargando, Fecha, Icono, Paginacion, Seleccion, Vacio, toast } from '@/kit';
import { ErrorApi } from '@/lib/api';
import { useConsulta, useVista } from '@/lib/consulta';
import { exportarHistorial, leerHistorial, type Filtros } from '../api';
import { useBasePerfil } from '../base';
import { fechaHora } from '../formato';
import { Caja, FILA_TXT, ICONO_FILA, LISTA } from '../piezas';

/** Historial de actividad (últimos 200) con filtros por módulo y fechas; exportar a CSV y Excel con esos filtros. */
const ICONOS: [string, string][] = [
  ['login', 'log-in'], ['logout', 'log-out'], ['crear', 'plus'], ['editar', 'pencil'], ['eliminar', 'trash-2'],
  ['ver', 'eye'], ['exportar', 'download'], ['restaurar', 'rotate-ccw'], ['password', 'key-round'], ['2fa', 'smartphone'],
];
const POR_PAGINA = 25;
const iconoAccion = (a: string) => ICONOS.find(([k]) => a.toLowerCase().includes(k))?.[1] ?? 'clipboard-list';

export function Historial() {
  const base = useBasePerfil();
  const [f, setF] = useVista<Filtros>(`${base}/historial`, { modulo: '', desde: '', hasta: '' });
  const h = useConsulta<HistorialPerfil>(`${base}/historial?${f.modulo}|${f.desde}|${f.hasta}`, () => leerHistorial(base, f), { mantener: true }).datos ?? null;
  const [pag, setPag] = useState(1);
  const [exportando, setExportando] = useState<'' | 'csv' | 'xls'>('');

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
  // De 25 en 25 con la paginación del kit (Parte B · M1): 200 filas seguidas hacían la página interminable
  const total = h?.registros.length ?? 0, paginas = Math.max(1, Math.ceil(total / POR_PAGINA)), p = Math.min(pag, paginas);
  const visibles = h?.registros.slice((p - 1) * POR_PAGINA, p * POR_PAGINA) ?? [];

  return (
    <Caja icono="history" titulo="Historial de actividad"
      ayuda={h ? `${h.registros.length} registro(s)${h.registros.length === 200 ? ' · se muestran los 200 más recientes' : ''}` : 'Cargando…'}>
      <div className="flex flex-wrap items-end gap-2 *:min-w-0">
        <Seleccion etiqueta="Módulo" className="min-w-40 flex-1" valor={f.modulo} onCambiar={(v) => (setF({ ...f, modulo: v }), setPag(1))}
          opciones={[{ valor: '', etiqueta: 'Todos' }, ...(h?.modulos ?? []).map((m) => ({ valor: m, etiqueta: m }))]} />
        <Fecha etiqueta="Desde" className="min-w-36 flex-1" valor={f.desde} max={f.hasta || undefined} onCambiar={(v) => (setF({ ...f, desde: v }), setPag(1))} />
        <Fecha etiqueta="Hasta" className="min-w-36 flex-1" valor={f.hasta} min={f.desde || undefined} onCambiar={(v) => (setF({ ...f, hasta: v }), setPag(1))} />
        <div className="flex flex-wrap gap-2">
          {hayFiltros && <Boton icono="x" onClick={() => setF({ modulo: '', desde: '', hasta: '' })}>Limpiar</Boton>}
          <Boton icono="file-text" ocupado={exportando === 'csv'} disabled={!h?.registros.length} onClick={() => void exportar('csv')}>CSV</Boton>
          <Boton icono="file-spreadsheet" ocupado={exportando === 'xls'} disabled={!h?.registros.length} onClick={() => void exportar('xls')}>Excel</Boton>
        </div>
      </div>
      {!h ? <Cargando n={3} /> : h.registros.length === 0 ? (
        <Vacio icono="history" titulo={hayFiltros ? 'Nada con esos filtros' : 'Sin actividad registrada'} detalle={hayFiltros ? 'Cambia el módulo o las fechas.' : undefined} />
      ) : (
        <ul className={LISTA}>
          {visibles.map((r) => (
            <li key={r.id}>
              <span className={ICONO_FILA}><Icono n={iconoAccion(r.accion)} /></span>
              <span className={FILA_TXT}>
                <b>{r.descripcion || r.accion}</b>
                <small className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  {r.modulo && <Insignia>{r.modulo}</Insignia>} {r.accion} · {fechaHora(r.fecha)}{r.ip ? ` · ${r.ip}` : ''}
                </small>
              </span>
            </li>
          ))}
        </ul>
      )}
      {total > POR_PAGINA && <Paginacion pagina={p} paginas={paginas} total={total} desde={(p - 1) * POR_PAGINA + 1} hasta={(p - 1) * POR_PAGINA + visibles.length} onIr={setPag} />}
    </Caja>
  );
}
