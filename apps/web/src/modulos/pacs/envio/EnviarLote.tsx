import { useEffect, useState } from 'react';
import type { CanalEnvioPacs, LoteEnvioPacs, RespEnvioPacs } from '@ecovita/shared';
import { Alternar, Boton, Icono, Interruptor, Modal, toast } from '@/kit';
import { api } from '@/lib/api';
import * as papi from '../api';
import './envio.css';

/**
 * Envío por lote (enviar_informe_lote del CRM, mejorado): los estudios elegidos se agrupan por paciente y cada uno recibe
 * UN correo con todos sus informes (y collages). Se ve antes quién no tiene correo o teléfono; se envía de a uno, con
 * avance, y al final el resumen. WhatsApp por lote solo con la API configurada (no se abren decenas de ventanas).
 */
interface P { ids: number[]; onCerrar: () => void; cambio: () => void }
type Res = { nombre: string; ok: boolean; msg: string };

export function EnviarLote({ ids, onCerrar, cambio }: P) {
  const [d, setD] = useState<LoteEnvioPacs | null>(null), [error, setError] = useState(''), [canal, setCanal] = useState<CanalEnvioPacs>('email'), [cols, setCols] = useState(true);
  const [hecho, setHecho] = useState<Res[] | null>(null), [n, setN] = useState(-1);
  useEffect(() => { api<LoteEnvioPacs>(`/api/pacs/lote_envio?ids=${ids.join(',')}`, { cache: 'no-store' }).then((x) => { setD(x); setCols(x.adjuntarCollages); }).catch((e) => setError((e as Error).message)); }, [ids]);
  const puede = (p: LoteEnvioPacs['pacientes'][number]) => (canal === 'whatsapp' ? !!p.telefono : canal === 'email' ? !!p.email : !!(p.email || p.telefono));
  const listos = d?.pacientes.filter(puede) ?? [], faltan = (d?.pacientes.length ?? 0) - listos.length;
  async function enviar() {
    const res: Res[] = [];
    const [{ bytesPdf }, { aBase64 }] = await Promise.all([import('../pdf/archivo'), import('../../docmed/pdf/bytes')]);
    for (const [i, p] of listos.entries()) {
      setN(i);
      try {
        const c: CanalEnvioPacs = canal === 'ambos' ? (p.email && p.telefono ? 'ambos' : p.email ? 'email' : 'whatsapp') : canal;
        const adjuntos = c === 'whatsapp' ? [] : await Promise.all(p.estudios.map(async (e) => { const r = await bytesPdf(e.id); return { b64: aBase64(r.bytes), nombre: r.nombre }; }));
        const r = await api<RespEnvioPacs>('/api/pacs/enviar', { method: 'POST', body: JSON.stringify({ estudios: p.estudios.map((e) => e.id), canal: c, adjuntos, collages: cols }) });
        res.push({ nombre: p.nombre, ok: true, msg: [r.msg, ...r.avisos].join(' · ') });
      } catch (e) { res.push({ nombre: p.nombre, ok: false, msg: (e as Error).message }); }
    }
    setN(-1); setHecho(res); papi.refrescar(); cambio();
    const ok = res.filter((r) => r.ok).length; toast(ok === res.length ? 'ok' : 'warn', `${ok} de ${res.length} ${res.length === 1 ? 'paciente' : 'pacientes'} recibieron sus informes.`);
  }
  const enviando = n >= 0, total = listos.reduce((s, p) => s + p.estudios.length, 0);
  return (
    <Modal abierto onCerrar={() => !enviando && onCerrar()} titulo="Enviar informes" subtitulo="Cada paciente recibe un solo envío con todos sus informes elegidos." icono="send" tamano="lg"
      pie={hecho ? <Boton onClick={onCerrar}>Listo</Boton> : <><Boton variante="ghost" disabled={enviando} onClick={onCerrar}>Cancelar</Boton>
        <Boton variante="primary" icono="send" ocupado={enviando} disabled={!listos.length} onClick={() => void enviar()}>{enviando ? `Enviando ${n + 1} de ${listos.length}…` : `Enviar a ${listos.length} ${listos.length === 1 ? 'paciente' : 'pacientes'}`}</Boton></>}>
      {error ? <div className="ck-empty ck-empty--err"><div className="ck-empty__s">{error}</div></div> : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>
        : hecho ? <ul className="pxe__res">{hecho.map((r) => <li key={r.nombre} className={r.ok ? 'is-ok' : 'is-err'}><Icono n={r.ok ? 'circle-check' : 'circle-x'} /><b>{r.nombre}</b><small>{r.msg}</small></li>)}</ul>
        : <div className="ck-apilado pxe">
          {d.whatsappApi ? <Alternar etiqueta="Canal" valor={canal} onCambiar={(v) => setCanal(v as CanalEnvioPacs)} opciones={[{ valor: 'email', etiqueta: 'Correo', icono: 'mail' },
            { valor: 'whatsapp', etiqueta: 'WhatsApp', icono: 'message-circle' }, { valor: 'ambos', etiqueta: 'Ambos', icono: 'send' }]} />
            : <p className="ck-hint"><Icono n="mail" /> Se envía por correo. WhatsApp por lote necesita la API configurada; desde cada estudio se puede enviar uno por uno.</p>}
          <p className="pxe__resumen"><b>{total}</b> {total === 1 ? 'informe' : 'informes'} para <b>{listos.length}</b> {listos.length === 1 ? 'paciente' : 'pacientes'}
            {d.omitidos > 0 && <span className="ck-muted"> · {d.omitidos} sin informe firmado se omiten</span>}{faltan > 0 && <span className="ck-muted"> · {faltan} sin {canal === 'whatsapp' ? 'teléfono' : 'correo'}</span>}</p>
          <ul className="pxe__pacs">{d.pacientes.map((p) => <li key={p.id} className={puede(p) ? '' : 'is-off'}>
            <span><b>{p.nombre}</b><small>{p.estudios.map((e) => e.numero).join(', ')}</small></span>
            <small>{canal === 'whatsapp' ? p.telefono || 'Sin teléfono' : p.email || 'Sin correo'}</small></li>)}</ul>
          {canal !== 'whatsapp' && <Interruptor checked={cols} onChange={(e) => setCols(e.target.checked)} etiqueta="Adjuntar los collages a calidad original" />}
        </div>}
    </Modal>
  );
}
