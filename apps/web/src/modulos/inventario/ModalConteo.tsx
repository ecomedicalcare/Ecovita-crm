import { useEffect, useMemo, useState } from 'react';
import type { ArticuloInv, OpcionesInv } from '@ecovita/shared';
import { Boton, Buscador, Campo, Codigo, Icono, Modal, Seleccion, confirmar, toast } from '@/kit';
import { Input } from '@/components/ui/input';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { ACCIONES, FORM, MAS, MENOS, PIE, REJILLA_4, RENGLON, RENGLON_CAB, SUB, TOTAL } from './clases';
import { conteo, enviar } from './api';
import { cant, err, rd } from './util';

/**
 * Conteo físico (ivConteoModal): se eligen categoría, área o ubicación, se imprime la hoja (ciega opcional) y se escribe lo
 * contado. E3: se guarda lo que el sistema decía al cargar la lista; si algo se movió durante el conteo, el servidor ajusta
 * contra esa foto y avisa. Las diferencias se registran como ajustes AJU-.
 */
interface Props { abierto: boolean; op: OpcionesInv; onCerrar: () => void; hoja: (f: { categoria: string; area: string; ubicacion: string; almacen: number }, ciego: boolean) => void }
interface Fila { a: ArticuloInv; esperado: number; contado: string }

export function ModalConteo({ abierto, op, onCerrar, hoja }: Props) {
  const central = op.almacenes.find((a) => a.tipo === 'central')?.id ?? 0;
  const [f, setF] = useState({ categoria: '', area: '', ubicacion: '', almacen: central }), [filas, setFilas] = useState<Fila[] | null>(null), [q, setQ] = useState('');
  const [notas, setNotas] = useState(''), [ocupado, setOcupado] = useState(false), [cargando, setCargando] = useState(false);
  useEffect(() => { if (abierto) { setFilas(null); setNotas(''); setQ(''); } }, [abierto]);
  const cambiarAlm = (id: number) => { const a = op.almacenes.find((x) => x.id === id); setF((x) => ({ ...x, almacen: id, area: a && a.tipo !== 'central' ? a.area || a.nombre : '' })); setFilas(null); };
  const cargar = async () => {
    setCargando(true);
    try { setFilas((await conteo(f)).map((a) => ({ a, esperado: a.stock_actual, contado: '' }))); } catch (x) { toast('error', err(x)); } finally { setCargando(false); }
  };
  const difs = useMemo(() => (filas ?? []).filter((x) => x.contado !== '' && Math.abs(Number(x.contado) - x.esperado) >= 0.005), [filas]);
  const contadas = (filas ?? []).filter((x) => x.contado !== '').length;
  const valor = difs.reduce((t, x) => t + (Number(x.contado) - x.esperado) * x.a.costo_unitario, 0);
  const ver = (filas ?? []).filter((x) => !q || `${x.a.nombre} ${x.a.codigo} ${x.a.ubicacion}`.toLowerCase().includes(q.toLowerCase()));
  const poner = (id: number, v: string) => setFilas((xs) => xs?.map((x) => (x.a.id === id ? { ...x, contado: v } : x)) ?? null);
  const antesDeCerrar = async () => !contadas || (await confirmar({ title: '¿Cerrar el conteo?', text: 'Se perderán las cantidades escritas.', confirmButtonText: 'Cerrar', confirmButtonColor: '#dc2626' })).isConfirmed;
  const aplicar = async () => {
    if (!contadas) return toast('warn', 'Escribe al menos una cantidad contada.');
    if (!(await confirmar({ title: difs.length ? `¿Ajustar ${difs.length} artículo(s)?` : '¿Aplicar el conteo?', html: difs.length ? `La diferencia en valor es <b>${rd(valor)}</b>. Queda como ajuste en el kardex.` : 'No hay diferencias con el sistema.',
      confirmButtonText: 'Aplicar conteo' })).isConfirmed) return;
    setOcupado(true);
    try {
      const r = await enviar<{ msg: string; cambiaron: string[] }>('aplicar_conteo', { notas, almacen_id: f.almacen, lineas: (filas ?? []).filter((x) => x.contado !== '').map((x) => ({ articulo_id: x.a.id, contado: Number(x.contado), esperado: x.esperado })) });
      setFilas(null); onCerrar(); toast(r.cambiaron?.length ? 'warn' : 'ok', r.msg);
    } catch (x) { toast('error', err(x, 'No se pudo aplicar el conteo.')); } finally { setOcupado(false); }
  };
  const sel = (k: 'categoria' | 'area', l: string, ops: string[]) => <Seleccion etiqueta={l} valor={f[k]} onCambiar={(v) => setF((x) => ({ ...x, [k]: v }))}
    opciones={[{ valor: '', etiqueta: 'Todas' }, ...ops.map((o) => ({ valor: o, etiqueta: o }))]} />;
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} antesDeCerrar={antesDeCerrar} tamano="xl" icono="clipboard-check" titulo="Conteo físico"
      subtitulo="Cuenta lo que hay en el estante y escríbelo: las diferencias se registran solas como ajustes."
      pie={<div className={PIE}><span className={TOTAL}><small>{contadas} contado(s) · {difs.length} con diferencia</small><b className={valor < 0 ? MENOS : ''}>{rd(valor)}</b></span>
        <span className={ACCIONES}><Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton>{filas && <Boton variante="primary" icono="check" ocupado={ocupado} disabled={!contadas} onClick={() => void aplicar()}>Aplicar conteo</Boton>}</span></div>}>
      <div className={FORM}>
        <div className={cn(REJILLA_4, 'items-end')}>
          <Seleccion etiqueta="Almacén que se cuenta" valor={String(f.almacen || '')} onCambiar={(v) => cambiarAlm(Number(v))} opciones={op.almacenes.map((a) => ({ valor: String(a.id), etiqueta: a.nombre }))} />
          {sel('categoria', 'Categoría', op.categorias)}{sel('area', 'Área', op.areas)}
          <Boton variante={filas ? 'ghost' : 'primary'} icono="list-checks" ocupado={cargando} onClick={() => void cargar()}>{filas ? 'Volver a cargar' : 'Cargar artículos'}</Boton>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground [&>svg]:size-4"><Icono n="printer" /> <span>Hoja para contar a mano:</span>
          <Boton variante="ghost" tamano="sm" icono="file-text" onClick={() => hoja(f, false)}>Con existencias</Boton><Boton variante="ghost" tamano="sm" icono="eye-off" onClick={() => hoja(f, true)}>Ciega (sin existencias)</Boton></div>
        {filas && (filas.length ? <>
          <Buscador valor={q} onCambiar={setQ} placeholder={`Buscar entre ${filas.length} artículo(s)…`} etiqueta="Buscar en el conteo" clase="flex-none" />
          <div className="flex max-h-conteo flex-col gap-1 overflow-y-auto" role="table" aria-label="Artículos a contar">
            <div className={cn(RENGLON, RENGLON_CAB, 'sticky top-0 z-1 grid-cols-iv-conteo-movil bg-card sm:grid-cols-iv-conteo')} role="row">
              <span role="columnheader">Artículo</span><span role="columnheader" className="max-sm:hidden">Ubicación</span><span role="columnheader">En el almacén</span><span role="columnheader">Contado</span><span role="columnheader" className="max-sm:hidden">Diferencia</span></div>
            {ver.map((x) => { const c = x.contado === '' ? null : Number(x.contado) - x.esperado;
              return (
                <div key={x.a.id} role="row" className={cn(RENGLON, 'grid-cols-iv-conteo-movil even:bg-muted sm:grid-cols-iv-conteo')}>
                  <span role="cell" className="grid min-w-0"><b className="truncate">{x.a.nombre}</b><small className={SUB}><Codigo>{x.a.codigo}</Codigo> · {x.a.unidad}</small></span>
                  <span role="cell" className={cn(SUB, 'max-sm:hidden')}>{x.a.ubicacion || '—'}</span>
                  <span role="cell" className="tabular-nums">{cant(x.esperado)}</span>
                  <span role="cell"><Input type="number" min="0" step="0.01" inputMode="decimal" value={x.contado} placeholder="—" aria-label={`Contado de ${x.a.nombre}`} onChange={(e) => poner(x.a.id, e.target.value)} /></span>
                  <span role="cell" className={cn('text-right font-extrabold tabular-nums max-sm:hidden [&>svg]:ml-auto [&>svg]:size-4', c == null ? '' : c > 0 ? MAS : c < 0 ? MENOS : 'text-ok-texto')}>{c == null ? '' : c === 0 ? <Icono n="check" /> : `${c > 0 ? '+' : ''}${cant(c)}`}</span>
                </div>); })}
          </div></> : <Vacio caso="sinResultados" titulo="No hay artículos activos con esos filtros" detalle="Elige otra categoría, área o almacén." />)}
        {filas && <Campo etiqueta="Notas del conteo" value={notas} maxLength={500} placeholder="Ej.: Conteo mensual del almacén de Tomografía" onChange={(e) => setNotas(e.target.value)} />}
      </div>
    </Modal>
  );
}
