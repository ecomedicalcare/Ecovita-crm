import { useEffect, useRef, useState } from 'react';
import { archivosDelModo, planAdjuntosPacs, type CanalEnvioPacs, type LoteEnvioPacs, type ModoImagenesPacs, type RespEnvioPacs } from '@ecovita/shared';
import { Alternar, Boton, Icono, Modal, Vacio, toast } from '@/kit';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import * as papi from '../api';

/**
 * Envío por lote (enviar_informe_lote del CRM, mejorado): los estudios elegidos se agrupan por paciente y cada uno recibe
 * UN correo con todos sus informes (y las imágenes del modo elegido; pacs-e1). Se ve antes quién no tiene correo o teléfono; se envía de a uno, con
 * avance, y al final el resumen. WhatsApp por lote solo con la API configurada (no se abren decenas de ventanas).
 */
const LISTA_ENV = 'scroll-fino m-0 grid max-h-88 list-none gap-2 overflow-auto p-0';
const NOTA = 'm-0 flex items-start gap-2 text-sm text-muted-foreground [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:flex-none';
interface P { ids: number[]; onCerrar: () => void; cambio: () => void }
type Res = { nombre: string; ok: boolean; msg: string };

export function EnviarLote({ ids, onCerrar, cambio }: P) {
  const [d, setD] = useState<LoteEnvioPacs | null>(null), [error, setError] = useState(''), [canal, setCanal] = useState<CanalEnvioPacs>('email'), [modo, setModo] = useState<ModoImagenesPacs>('collages');
  const [hecho, setHecho] = useState<Res[] | null>(null), [n, setN] = useState(-1), enCurso = useRef(false);
  useEffect(() => { api<LoteEnvioPacs>(`/api/pacs/lote_envio?ids=${ids.join(',')}`, { cache: 'no-store' }).then((x) => { setD(x); setModo(x.modoImagenes); }).catch((e) => setError((e as Error).message)); }, [ids]);
  const puede = (p: LoteEnvioPacs['pacientes'][number]) => (canal === 'whatsapp' ? !!p.telefono : canal === 'email' ? !!p.email : !!(p.email || p.telefono));
  const listos = d?.pacientes.filter(puede) ?? [], faltan = (d?.pacientes.length ?? 0) - listos.length;
  async function enviar() {
    // BTN-1 (pacs-e1): un solo lote a la vez; el doble clic mandaba dos correos por paciente
    if (enCurso.current) return;
    enCurso.current = true; setN(0);
    try { await enviarLote(); } finally { enCurso.current = false; }
  }
  async function enviarLote() {
    const res: Res[] = [];
    const [{ bytesPdf }, { aBase64 }] = await Promise.all([import('../pdf/archivo'), import('../../docmed/pdf/bytes')]);
    for (const [i, p] of listos.entries()) {
      setN(i);
      try {
        const c: CanalEnvioPacs = canal === 'ambos' ? (p.email && p.telefono ? 'ambos' : p.email ? 'email' : 'whatsapp') : canal;
        const adjuntos = c === 'whatsapp' ? [] : await Promise.all(p.estudios.map(async (e) => { const r = await bytesPdf(e.id); return { b64: aBase64(r.bytes), nombre: r.nombre }; }));
        // pacs-e1: si las de un paciente pasan del tope, van por el enlace seguro y el resumen lo dice (nunca en silencio)
        const pesa = adjuntos.reduce((n, a) => n + a.b64.length * 0.75, 0), lista = p.estudios.flatMap((e) => archivosDelModo(e, modo));
        const por_enlace = !planAdjuntosPacs(pesa, lista, d!.maxMb).cabe;
        const r = await api<RespEnvioPacs>('/api/pacs/enviar', { method: 'POST', body: JSON.stringify({ estudios: p.estudios.map((e) => e.id), canal: c, adjuntos, modo, por_enlace }) });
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
      {error ? <Vacio error icono="circle-x" titulo="No se puede enviar" detalle={error} />
        : !d ? <div className="grid gap-2" aria-busy="true"><Skeleton className="h-10" /><Skeleton className="h-24" /></div>
        : hecho ? <ul className={LISTA_ENV}>{hecho.map((r) => <li key={r.nombre} className="flex min-w-0 items-start gap-2 rounded-lg bg-muted p-2 text-sm">
          <Icono n={r.ok ? 'circle-check' : 'circle-x'} className={cn('mt-0.5 size-4 flex-none', r.ok ? 'text-ok-texto' : 'text-destructive-texto')} /><span className="grid min-w-0"><b>{r.nombre}</b><small className="text-muted-foreground">{r.msg}</small></span></li>)}</ul>
        : <div className="grid gap-6">
          {d.whatsappApi ? <Alternar etiqueta="Canal" valor={canal} onCambiar={(v) => setCanal(v as CanalEnvioPacs)} opciones={[{ valor: 'email', etiqueta: 'Correo', icono: 'mail' },
            { valor: 'whatsapp', etiqueta: 'WhatsApp', icono: 'message-circle' }, { valor: 'ambos', etiqueta: 'Ambos', icono: 'send' }]} />
            : <p className={NOTA}><Icono n="mail" /> Se envía por correo. WhatsApp por lote necesita la API configurada; desde cada estudio se puede enviar uno por uno.</p>}
          <p className="m-0 text-sm"><b>{total}</b> {total === 1 ? 'informe' : 'informes'} para <b>{listos.length}</b> {listos.length === 1 ? 'paciente' : 'pacientes'}
            {d.omitidos > 0 && <span className="text-muted-foreground"> · {d.omitidos} sin informe firmado se omiten</span>}{faltan > 0 && <span className="text-muted-foreground"> · {faltan} sin {canal === 'whatsapp' ? 'teléfono' : 'correo'}</span>}</p>
          <ul className={LISTA_ENV}>{d.pacientes.map((p) => <li key={p.id} className={cn('flex min-w-0 justify-between gap-2 rounded-lg bg-muted p-2 text-sm', !puede(p) && 'opacity-55')}>
            <span className="grid min-w-0"><b>{p.nombre}</b><small className="break-words text-muted-foreground">{p.estudios.map((e) => e.numero).join(', ')}</small></span>
            <small className="break-words text-muted-foreground">{canal === 'whatsapp' ? p.telefono || 'Sin teléfono' : p.email || 'Sin correo'}</small></li>)}</ul>
          {canal !== 'whatsapp' && <div className="grid min-w-0 grid-cols-1 gap-2">
            <Alternar etiqueta="Imágenes que acompañan el informe" valor={modo} onCambiar={(v) => setModo(v as ModoImagenesPacs)} opciones={[{ valor: 'collages', etiqueta: 'Collages', icono: 'layout-grid' },
              { valor: 'imagenes', etiqueta: 'Todas las imágenes', icono: 'images' }, { valor: 'ninguna', etiqueta: 'Solo el informe', icono: 'file-text' }]} />
            <small className="text-xs text-muted-foreground">A calidad original. Si las de un paciente pasan de {d.maxMb} MB, van por el enlace seguro del correo y el resumen lo indica.</small></div>}
        </div>}
    </Modal>
  );
}
