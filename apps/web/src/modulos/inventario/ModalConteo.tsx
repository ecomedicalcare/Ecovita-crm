import { useEffect, useMemo, useState } from 'react';
import type { ArticuloInv, OpcionesInv } from '@ecovita/shared';
import { Boton, Icono, Modal, confirmar, toast } from '@/kit';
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
  const sel = (k: keyof typeof f, l: string, ops: string[]) => <label className="ck-field"><span className="ck-label">{l}</span>
    <select className="ck-select" value={f[k]} onChange={(e) => setF((x) => ({ ...x, [k]: e.target.value }))}><option value="">Todas</option>{ops.map((o) => <option key={o}>{o}</option>)}</select></label>;
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} antesDeCerrar={antesDeCerrar} tamano="xl" icono="clipboard-check" titulo="Conteo físico"
      subtitulo="Cuenta lo que hay en el estante y escríbelo: las diferencias se registran solas como ajustes."
      pie={<div className="iv-pie"><span className="iv-pie__tot"><small>{contadas} contado(s) · {difs.length} con diferencia</small><b className={valor < 0 ? 'is-menos' : ''}>{rd(valor)}</b></span>
        <span className="iv-pie__r"><Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton>{filas && <Boton variante="primary" icono="check" ocupado={ocupado} disabled={!contadas} onClick={() => void aplicar()}>Aplicar conteo</Boton>}</span></div>}>
      <div className="iv-form">
        <div className="ck-grid ck-grid--4 iv-conteo-fil">
          <label className="ck-field"><span className="ck-label">Almacén que se cuenta</span><select className="ck-select" value={f.almacen} onChange={(e) => cambiarAlm(Number(e.target.value))}>
            {op.almacenes.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></label>
          {sel('categoria', 'Categoría', op.categorias)}{sel('area', 'Área', op.areas)}
          <div className="ck-field iv-conteo-btns"><span className="ck-label">&nbsp;</span><Boton variante="primary" icono="list-checks" ocupado={cargando} onClick={() => void cargar()}>{filas ? 'Volver a cargar' : 'Cargar artículos'}</Boton></div>
        </div>
        <div className="iv-conteo-hoja"><Icono n="printer" /> <span>Hoja para contar a mano:</span>
          <Boton variante="ghost" tamano="sm" icono="file-text" onClick={() => hoja(f, false)}>Con existencias</Boton><Boton variante="ghost" tamano="sm" icono="eye-off" onClick={() => hoja(f, true)}>Ciega (sin existencias)</Boton></div>
        {filas && (filas.length ? <>
          <div className="ck-search"><Icono n="search" /><input className="ck-input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Buscar entre ${filas.length} artículo(s)…`} aria-label="Buscar en el conteo" /></div>
          <div className="iv-conteo" role="table" aria-label="Artículos a contar">
            <div className="iv-conteo__f is-cab" role="row"><span>Artículo</span><span>Ubicación</span><span>En el almacén</span><span>Contado</span><span>Diferencia</span></div>
            {ver.map((x) => { const c = x.contado === '' ? null : Number(x.contado) - x.esperado;
              return (
                <div key={x.a.id} role="row" className={`iv-conteo__f${c ? (c > 0 ? ' is-mas' : ' is-menos') : x.contado !== '' ? ' is-ok' : ''}`}>
                  <span><b>{x.a.nombre}</b><small><span className="ck-code">{x.a.codigo}</span> · {x.a.unidad}</small></span><span className="ck-muted">{x.a.ubicacion || '—'}</span>
                  <span>{cant(x.esperado)}</span>
                  <input className="ck-input" type="number" min="0" step="0.01" inputMode="decimal" value={x.contado} placeholder="—" aria-label={`Contado de ${x.a.nombre}`} onChange={(e) => poner(x.a.id, e.target.value)} />
                  <span className="iv-conteo__d">{c == null ? '' : c === 0 ? <Icono n="check" /> : `${c > 0 ? '+' : ''}${cant(c)}`}</span>
                </div>); })}
          </div></> : <div className="ck-empty"><div className="ck-empty__t">No hay artículos activos con esos filtros</div></div>)}
        {filas && <label className="ck-field"><span className="ck-label">Notas del conteo</span><input className="ck-input" value={notas} maxLength={500} placeholder="Ej.: Conteo mensual del almacén de Tomografía" onChange={(e) => setNotas(e.target.value)} /></label>}
      </div>
    </Modal>
  );
}
