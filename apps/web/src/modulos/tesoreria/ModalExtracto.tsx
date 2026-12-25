import { useEffect, useState } from 'react';
import type { Previa } from '@ecovita/shared';
import { Apilado, Boton, Campo, CampoArea, Fecha, Icono, Modal, Seleccion, ZonaArchivo, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { NOTA } from './clases';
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
  const leer = (file: File) => {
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
      <Apilado>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Seleccion etiqueta="Cuenta de banco" valor={String(f.banco_id)} onCambiar={(v) => setF({ ...f, banco_id: Number(v) })} opciones={bancos.map((b) => ({ valor: String(b.id), etiqueta: b.nombre }))} />
          <Fecha etiqueta="Fecha de corte del extracto" max={hoy()} valor={f.hasta} onCambiar={(v) => setF({ ...f, hasta: v })} />
          <Campo etiqueta="Saldo final según el banco" obligatorio inputMode="decimal" claseEntrada="tabular-nums" placeholder="0.00" value={f.saldo} onChange={(e) => setF({ ...f, saldo: e.target.value.replace(/[^\d.,-]/g, '') })} />
        </div>
        <ZonaArchivo texto="Elegir el archivo del extracto (CSV)" icono="file-up" accept=".csv,.txt,text/csv,text/plain" onArchivo={leer}
          elegido={f.archivo ? `Leído: ${f.archivo}` : undefined} />
        {!f.archivo && <p className={NOTA}>O pega abajo las líneas copiadas de la banca en línea (con su cabecera).</p>}
        <CampoArea etiqueta="Contenido" rows={4} claseEntrada="font-mono text-xs" value={f.texto} placeholder={'Fecha;Descripción;Referencia;Débito;Crédito\n01/11/2026;Depósito;12345;;5,000.00'}
          onChange={(e) => setF({ ...f, texto: e.target.value, archivo: '' })} />
        {pv && <section className="grid gap-2 rounded-lg border border-dashed border-border p-4" aria-live="polite">
          {pv.columnas.length > 0 && <div className="grid grid-cols-ts-mapa gap-2">{CAMPOS.map(([k, l]) => <Seleccion key={k} etiqueta={l} valor={String(pv.mapa[k])}
            onCambiar={(v) => setMapa({ ...pv.mapa, ...mapa, [k]: Number(v) })} opciones={[{ valor: '-1', etiqueta: '—' }, ...pv.columnas.map((c, i) => ({ valor: String(i), etiqueta: c || `Columna ${i + 1}` }))]} />)}</div>}
          {pv.errores.map((x) => <p key={x} className="m-0 flex items-center gap-2 text-sm text-aviso-texto"><Icono n="triangle-alert" /> {x}</p>)}
          {pv.total > 0 && <><p className={NOTA}><Icono n="check" /> {pv.total} líneas leídas. Las primeras:</p>
            <ul className="m-0 grid list-none gap-1 p-0 text-xs">{pv.filas.map((x, i) => <li key={i} className="grid grid-cols-ts-mini gap-2"><span>{x.fecha}</span><span className="truncate text-muted-foreground">{x.descripcion || '—'}</span>
              <b className={cn('tabular-nums', x.monto < 0 ? 'text-destructive-texto' : 'text-ok-texto')}>{api.dinero(x.monto)}</b></li>)}</ul></>}
        </section>}
      </Apilado>
    </Modal>
  );
}
