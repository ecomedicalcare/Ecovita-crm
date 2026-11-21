import { useEffect, useState } from 'react';
import type { OpcionesInv, TipoRepInv } from '@ecovita/shared';
import { Boton, Icono, Modal, toast } from '@/kit';
import { TITULOS } from './pdf/reportes';
import { err } from './util';

/**
 * Reportes (ivRepModal del CRM): seis reportes PDF carta con el membrete del centro. La lista de compras y la hoja de conteo
 * son de trabajo diario (permiso de ver); los valorizados piden «Exportar e imprimir reportes».
 */
const REPS: [TipoRepInv, string, string][] = [['existencias', 'boxes', '#7c3aed'], ['reposicion', 'shopping-cart', '#ea580c'], ['movimientos', 'arrow-left-right', '#2563eb'],
  ['consumo', 'building-2', '#0d9488'], ['vencimientos', 'calendar-clock', '#d97706'], ['conteo', 'clipboard-check', '#64748b']];
const mesIni = () => { const d = new Date(Date.now() - 4 * 3_600_000).toISOString().slice(0, 10); return [`${d.slice(0, 8)}01`, d]; };
export interface PedidoRep { tipo?: TipoRepInv }

export function ModalReportes({ pedido, op, onCerrar }: { pedido: PedidoRep | null; op: OpcionesInv; onCerrar: () => void }) {
  const [tipo, setTipo] = useState<TipoRepInv>('existencias'), [f, setF] = useState({ categoria: '', area: '', ubicacion: '', q: '', desde: mesIni()[0]!, hasta: mesIni()[1]!, ciego: false, almacen: 0 });
  const [ocupado, setOcupado] = useState<'' | 'ver' | 'bajar'>('');
  useEffect(() => { if (pedido) setTipo(pedido.tipo ?? (op.perm.exportar ? 'existencias' : 'reposicion')); }, [pedido]); // eslint-disable-line react-hooks/exhaustive-deps
  const puede = (t: TipoRepInv) => op.perm.exportar || t === 'reposicion' || t === 'conteo', fechas = tipo === 'movimientos' || tipo === 'consumo';
  const poner = (k: keyof typeof f, v: string | boolean | number) => setF((x) => ({ ...x, [k]: v }));
  const ir = async (modo: 'ver' | 'bajar') => {
    setOcupado(modo);
    try { const m = await import('./pdf/acciones'); const x = { ...f, ...(fechas ? {} : { desde: '', hasta: '' }) }; if (modo === 'ver') await m.verReporte(tipo, x); else await m.descargarReporte(tipo, x); if (modo === 'bajar') toast('ok', 'Reporte descargado.'); }
    catch (x) { toast('error', err(x, 'No se pudo generar el reporte.')); } finally { setOcupado(''); }
  };
  const sel = (k: 'categoria' | 'area' | 'ubicacion', l: string, ops: string[]) => <label className="ck-field"><span className="ck-label">{l}</span>
    <select className="ck-select" value={f[k]} onChange={(e) => poner(k, e.target.value)}><option value="">Todas</option>{ops.map((o) => <option key={o}>{o}</option>)}</select></label>;
  return (
    <Modal abierto={!!pedido} onCerrar={onCerrar} tamano="lg" icono="file-chart-column" titulo="Reportes del inventario" subtitulo="PDF tamaño carta con el membrete del centro. Elige el reporte y, si quieres, acótalo."
      pie={<><Boton variante="ghost" onClick={onCerrar}>Cerrar</Boton><Boton variante="soft" icono="download" ocupado={ocupado === 'bajar'} disabled={!!ocupado} onClick={() => void ir('bajar')}>Descargar PDF</Boton>
        <Boton variante="primary" icono="eye" ocupado={ocupado === 'ver'} disabled={!!ocupado} onClick={() => void ir('ver')}>Ver e imprimir</Boton></>}>
      <div className="iv-form">
        <div className="iv-reps" role="radiogroup" aria-label="Reporte">{REPS.filter(([t]) => puede(t)).map(([t, ico, c]) => (
          <button key={t} type="button" role="radio" aria-checked={tipo === t} className={`iv-rep${tipo === t ? ' is-on' : ''}`} style={{ ['--k' as string]: c }} onClick={() => setTipo(t)}>
            <span className="iv-rep__ico"><Icono n={ico} /></span><span><b>{TITULOS[t][0].charAt(0) + TITULOS[t][0].slice(1).toLowerCase()}</b><small>{TITULOS[t][1]}</small></span></button>))}</div>
        <div className="ck-grid ck-grid--4"><label className="ck-field"><span className="ck-label">Almacén</span><select className="ck-select" value={f.almacen || ''} onChange={(e) => poner('almacen', Number(e.target.value) || 0)}>
          <option value="">Todos</option>{op.almacenes.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></label>{sel('categoria', 'Categoría', op.categorias)}{sel('area', 'Área', op.areas)}{tipo === 'conteo' ? sel('ubicacion', 'Ubicación', op.ubicaciones)
          : <label className="ck-field"><span className="ck-label">Buscar</span><input className="ck-input" value={f.q} maxLength={80} placeholder="Nombre o código" onChange={(e) => poner('q', e.target.value)} /></label>}</div>
        {fechas && <div className="ck-grid"><label className="ck-field"><span className="ck-label">Desde</span><input className="ck-input ck-date" type="date" value={f.desde} max={f.hasta} onChange={(e) => poner('desde', e.target.value)} /></label>
          <label className="ck-field"><span className="ck-label">Hasta</span><input className="ck-input ck-date" type="date" value={f.hasta} min={f.desde} onChange={(e) => poner('hasta', e.target.value)} /></label></div>}
        {tipo === 'conteo' && <label className="iv-check"><input type="checkbox" checked={f.ciego} onChange={(e) => poner('ciego', e.target.checked)} /> <span><b>Conteo ciego</b><small>La hoja no muestra lo que dice el sistema: el conteo es más honesto</small></span></label>}
        {!op.perm.exportar && <p className="iv-aviso"><Icono n="lock" /> Los reportes valorizados piden el permiso «Exportar e imprimir reportes».</p>}
      </div>
    </Modal>
  );
}
