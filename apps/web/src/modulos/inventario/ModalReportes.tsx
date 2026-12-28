import { useEffect, useState } from 'react';
import type { OpcionesInv, TipoRepInv } from '@ecovita/shared';
import { Boton, Campo, Fecha, Icono, Modal, Seleccion, toast } from '@/kit';
import { CajaIcono } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { CASILLA, ELEGIBLE, ELEGIDA, FORM, NOTA, REJILLA_2, REJILLA_4, SUB } from './clases';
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
  const todas = (ops: string[]) => [{ valor: '', etiqueta: 'Todas' }, ...ops.map((o) => ({ valor: o, etiqueta: o }))];
  const sel = (k: 'categoria' | 'area' | 'ubicacion', l: string, ops: string[]) => <Seleccion etiqueta={l} valor={f[k]} onCambiar={(v) => poner(k, v)} opciones={todas(ops)} />;
  return (
    <Modal sinAvisoCambios abierto={!!pedido} onCerrar={onCerrar} tamano="lg" icono="file-chart-column" titulo="Reportes del inventario" subtitulo="PDF tamaño carta con el membrete del centro. Elige el reporte y, si quieres, acótalo."
      pie={<><Boton variante="ghost" onClick={onCerrar}>Cerrar</Boton><Boton variante="ghost" icono="download" ocupado={ocupado === 'bajar'} disabled={!!ocupado} onClick={() => void ir('bajar')}>Descargar PDF</Boton>
        <Boton variante="primary" icono="eye" ocupado={ocupado === 'ver'} disabled={!!ocupado} onClick={() => void ir('ver')}>Ver e imprimir</Boton></>}>
      <div className={FORM}>
        <div className="grid grid-cols-iv-tarjetas gap-2" role="radiogroup" aria-label="Reporte">{REPS.filter(([t]) => puede(t)).map(([t, ico, c]) => (
          <button key={t} type="button" role="radio" aria-checked={tipo === t} className={cn(ELEGIBLE, tipo === t && ELEGIDA)} onClick={() => setTipo(t)}>
            <CajaIcono icono={ico} color={c} /><span className="grid min-w-0"><b className="text-sm">{TITULOS[t][0].charAt(0) + TITULOS[t][0].slice(1).toLowerCase()}</b><small className={SUB}>{TITULOS[t][1]}</small></span></button>))}</div>
        <div className={REJILLA_4}>
          <Seleccion etiqueta="Almacén" valor={f.almacen ? String(f.almacen) : ''} onCambiar={(v) => poner('almacen', Number(v) || 0)}
            opciones={[{ valor: '', etiqueta: 'Todos' }, ...op.almacenes.map((a) => ({ valor: String(a.id), etiqueta: a.nombre }))]} />
          {sel('categoria', 'Categoría', op.categorias)}{sel('area', 'Área', op.areas)}{tipo === 'conteo' ? sel('ubicacion', 'Ubicación', op.ubicaciones)
          : <Campo etiqueta="Buscar" value={f.q} maxLength={80} placeholder="Nombre o código" onChange={(e) => poner('q', e.target.value)} />}</div>
        {fechas && <div className={REJILLA_2}><Fecha etiqueta="Desde" valor={f.desde} max={f.hasta} onCambiar={(v) => poner('desde', v)} />
          <Fecha etiqueta="Hasta" valor={f.hasta} min={f.desde} onCambiar={(v) => poner('hasta', v)} /></div>}
        {tipo === 'conteo' && <label className={CASILLA}><input type="checkbox" checked={f.ciego} onChange={(e) => poner('ciego', e.target.checked)} /> <span><b>Conteo ciego</b><small>La hoja no muestra lo que dice el sistema: el conteo es más honesto</small></span></label>}
        {!op.perm.exportar && <p className={NOTA}><Icono n="lock" /> Los reportes valorizados piden el permiso «Exportar e imprimir reportes».</p>}
      </div>
    </Modal>
  );
}
