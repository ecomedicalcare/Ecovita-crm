import { useEffect, useState } from 'react';
import { MOTIVOS_608, esNcf, formatoNcf, numeroDeNcf, type NcfAnulado, type NcfSecuencia } from '@ecovita/shared';
import { Boton, Campo, Codigo, Icono, Modal, Seleccion, nf, toast } from '@/kit';
import * as api from '../api';
import { ANCHO, AYUDA, CAMPOS, ITEM, ITEM_TEXTO, RES_INFO, RES_MAL, SERIE } from '../clases';

/**
 * Anular NCF (fin-2): registra uno o un rango de comprobantes anulados con el motivo del formato 608 (lo arma el
 * calendario fiscal en fin-10) y la lista de los últimos anulados. El CRM no lo tenía: solo «pausaba» la secuencia.
 */
const hoy = () => new Date().toLocaleDateString('en-CA');
const fd = (f: string) => new Date(`${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' });

export function ListaAnulados({ lista }: { lista: NcfAnulado[] }) {
  if (!lista.length) return <p className={AYUDA}>Todavía no se ha anulado ningún comprobante.</p>;
  return <ul className="m-0 grid min-w-0 list-none gap-2 p-0">{lista.map((a) => (
    <li key={a.id} className={ITEM}><span className={SERIE}>{a.tipo}</span>
      <span className={ITEM_TEXTO}><Codigo clase="self-start">{a.desde_ncf === a.hasta_ncf ? a.desde_ncf : `${a.desde_ncf} – ${a.hasta_ncf}`}</Codigo>
        <small>{MOTIVOS_608.find(([k]) => k === a.motivo)?.[1] ?? a.motivo}{a.nota ? ` · ${a.nota}` : ''}{a.por ? ` · ${a.por}` : ''}</small></span>
      <em className="text-xs whitespace-nowrap text-muted-foreground not-italic">{a.cantidad > 1 ? `${nf(a.cantidad)} · ` : ''}{fd(a.fecha)}</em></li>))}</ul>;
}

export function FormAnular({ sec, onCerrar, onGuardado }: { sec: NcfSecuencia | null; onCerrar: () => void; onGuardado: () => void }) {
  const [d, setD] = useState(''), [h, setH] = useState(''), [motivo, setMotivo] = useState('04'), [fecha, setFecha] = useState(hoy()), [nota, setNota] = useState(''), [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (sec) { const n = sec.proximo ?? formatoNcf(sec.serie, sec.desde); setD(n); setH(''); setNota(''); setFecha(hoy()); } }, [sec]);
  if (!sec) return null;
  const fin = h || d, valido = esNcf(d) && esNcf(fin) && d.slice(0, 3) === fin.slice(0, 3) && numeroDeNcf(fin) >= numeroDeNcf(d), cant = valido ? numeroDeNcf(fin) - numeroDeNcf(d) + 1 : 0;
  const guardar = async () => {
    setOcupado(true);
    try { toast('ok', (await api.anularNcf({ desde: d, hasta: fin, motivo, fecha, nota })).mensaje); onGuardado(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto onCerrar={onCerrar} titulo={`Anular comprobantes ${sec.serie}`} icono="ban" subtitulo="Uno solo o un rango. Saldrán en el formato 608 del mes."
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="ban" ocupado={ocupado} disabled={!valido} onClick={() => void guardar()}>{cant > 1 ? `Anular ${nf(cant)} comprobantes` : 'Anular comprobante'}</Boton></>}>
      <div className={CAMPOS}>
        <Campo etiqueta="Desde (comprobante completo) *" claseEntrada="font-mono" value={d} onChange={(e) => setD(e.target.value.toUpperCase().trim())} />
        <Campo etiqueta="Hasta (vacío = solo uno)" claseEntrada="font-mono" value={h} placeholder={d} onChange={(e) => setH(e.target.value.toUpperCase().trim())} />
        <Seleccion etiqueta="Motivo (formato 608)" obligatorio valor={motivo} onCambiar={setMotivo} opciones={MOTIVOS_608.map(([k, t]) => ({ valor: k, etiqueta: `${k} · ${t}` }))} />
        <Campo etiqueta="Fecha *" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        <Campo etiqueta="Nota" className={ANCHO} maxLength={200} value={nota} onChange={(e) => setNota(e.target.value)} />
      </div>
      <p className={valido ? RES_INFO : RES_MAL} role="status"><Icono n={valido ? 'info' : 'triangle-alert'} />
        <span>{valido ? `Se anularán ${nf(cant)} comprobante${cant === 1 ? '' : 's'}.` : 'Escribe el comprobante completo, p. ej. B0100000045 o E310000000045, y que el final no sea menor que el inicio.'}</span></p>
    </Modal>
  );
}
