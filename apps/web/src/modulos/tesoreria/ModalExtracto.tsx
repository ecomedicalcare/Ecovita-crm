import { useEffect, useState } from 'react';
import type { Previa } from '@ecovita/shared';
import { Boton, Icono, Modal, toast } from '@/kit';
import * as api from './api';

/**
 * Importar el extracto del banco (fin-7d1): banco, fecha de corte y saldo final según el banco, y el archivo CSV (o el
 * texto copiado de la banca). Se muestra cómo se leyó (columnas encontradas y las primeras líneas) y, si alguna columna no
 * se reconoció, se elige a mano antes de importar.
 */
const hoy = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
const CAMPOS: [keyof Previa['mapa'], string][] = [['fecha', 'Fecha'], ['descripcion', 'Descripción'], ['referencia', 'Referencia'], ['monto', 'Monto (con signo)'], ['debito', 'Débito / retiro'], ['credito', 'Crédito / depósito']];

export function ModalExtracto({ bancos, banco, onCerrar }: { bancos: { id: number; nombre: string }[]; banco: number; onCerrar: (id: number | null) => void }) {
  const [f, setF] = useState({ banco_id: banco, hasta: hoy(), saldo: '', texto: '', archivo: '' }), [mapa, setMapa] = useState<Record<string, number> | undefined>();
  const [pv, setPv] = useState<Previa | null>(null), [oc, setOc] = useState(false);
  useEffect(() => {
    if (!f.texto.trim()) { setPv(null); return; }
    const t = window.setTimeout(() => { api.previa(f.texto, mapa).then(setPv).catch((e: Error) => toast('error', e.message)); }, 250);
    return () => window.clearTimeout(t);
  }, [f.texto, mapa]);
  const leer = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2_000_000) { toast('warn', 'El archivo pasa de 2 MB.'); return; }
    if (/\.xlsx?$/i.test(file.name)) { toast('warn', 'Guarda el extracto como CSV (Archivo › Guardar como › CSV) e impórtalo de nuevo.'); return; }
    const r = new FileReader(); r.onload = () => setF((x) => ({ ...x, texto: String(r.result ?? ''), archivo: file.name })); r.readAsText(file);
  };
  const ir = async () => {
    setOc(true);
    try { const r = await api.conciliar({ banco_id: f.banco_id, hasta: f.hasta, saldo_extracto: Number(f.saldo.replace(/,/g, '')) || 0, texto: f.texto, archivo: f.archivo, mapa }); toast('ok', r.mensaje); onCerrar(r.id ?? null); }
    catch (e) { toast('error', (e as Error).message); } finally { setOc(false); }
  };
  const listo = !!pv && pv.total > 0 && f.saldo.trim() !== '';
  return (
    <Modal abierto onCerrar={() => onCerrar(null)} titulo="Importar extracto bancario" subtitulo="CSV de tu banca en línea o el texto copiado" icono="upload" tamano="lg"
      pie={<><Boton variante="ghost" onClick={() => onCerrar(null)}>Cancelar</Boton><Boton variante="primary" icono="check" ocupado={oc} disabled={oc || !listo} onClick={() => void ir()}>Importar y emparejar</Boton></>}>
      <div className="ck-apilado">
        <div className="ck-grid ck-grid--3">
          <label className="ck-field"><span className="ck-lbl">Cuenta de banco</span><select className="ck-select" value={f.banco_id} onChange={(e) => setF({ ...f, banco_id: Number(e.target.value) })}>
            {bancos.map((b) => <option key={b.id} value={b.id}>{b.nombre}</option>)}</select></label>
          <label className="ck-field"><span className="ck-lbl">Fecha de corte del extracto</span><input className="ck-input" type="date" max={hoy()} value={f.hasta} onChange={(e) => setF({ ...f, hasta: e.target.value })} /></label>
          <label className="ck-field"><span className="ck-lbl">Saldo final según el banco</span><input className="ck-input vt-num" inputMode="decimal" placeholder="0.00" value={f.saldo} onChange={(e) => setF({ ...f, saldo: e.target.value.replace(/[^\d.,-]/g, '') })} /></label>
        </div>
        <label className="ck-field cc-archivo"><span className="ck-lbl">Archivo del extracto (CSV)</span>
          <input className="ck-input" type="file" accept=".csv,.txt,text/csv,text/plain" onChange={(e) => leer(e.target.files?.[0])} />
          <small className="ck-hint">{f.archivo ? `Leído: ${f.archivo}` : 'O pega abajo las líneas copiadas de la banca en línea (con su cabecera).'}</small></label>
        <label className="ck-field"><span className="ck-lbl">Contenido</span><textarea className="ck-textarea cc-texto" rows={4} value={f.texto} placeholder={'Fecha;Descripción;Referencia;Débito;Crédito\n01/11/2026;Depósito;12345;;5,000.00'}
          onChange={(e) => setF({ ...f, texto: e.target.value, archivo: '' })} /></label>
        {pv && <section className="cc-previa" aria-live="polite">
          {pv.columnas.length > 0 && <div className="cc-mapa">{CAMPOS.map(([k, l]) => <label key={k} className="ck-field"><span className="ck-lbl">{l}</span>
            <select className="ck-select" value={pv.mapa[k]} onChange={(e) => setMapa({ ...pv.mapa, ...mapa, [k]: Number(e.target.value) })}><option value={-1}>—</option>{pv.columnas.map((c, i) => <option key={i} value={i}>{c || `Columna ${i + 1}`}</option>)}</select></label>)}</div>}
          {pv.errores.map((x) => <p key={x} className="cc-err"><Icono n="triangle-alert" /> {x}</p>)}
          {pv.total > 0 && <><p className="ck-hint"><Icono n="check" /> {pv.total} líneas leídas. Las primeras:</p>
            <ul className="cc-mini">{pv.filas.map((x, i) => <li key={i}><span>{x.fecha}</span><span>{x.descripcion || '—'}</span><b className={x.monto < 0 ? 'ts-sale' : 'ts-entra'}>{api.dinero(x.monto)}</b></li>)}</ul></>}
        </section>}
      </div>
    </Modal>
  );
}
