import { useEffect, useState } from 'react';
import type { Ars, LoteArs } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';
import { Boton, BotonEnlace, Cargando, Fecha, Panel, Seleccion, Vacio, confirmar, nf, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { MONTO, NOTA, RENGLON, RENGLONES, TEXTO } from './clases';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { PagoLote } from './PagoLote';

/**
 * fin-9c · Reclamaciones a la ARS por lote: la lista de lotes (con su factura y NCF) y «Nuevo lote»: la ARS, el rango de fechas,
 * la relación por paciente de lo que entra (vista previa) y «Emitir el lote», que hace UNA factura a la ARS con su NCF.
 * Anular esa factura (en Ventas) devuelve los reclamos a «por reclamar».
 */
const ESTADO: Record<LoteArs['estado'], [string, Tono]> = { emitido: ['Emitido', 'info'], enviado: ['Enviado', 'aviso'], pagado: ['Pagado', 'ok'], anulado: ['Anulado', 'neutro'] };
const mes = () => { const h = new Date(), y = h.getFullYear(), m = h.getMonth(); return [new Date(y, m - 1, 1), new Date(y, m, 0)].map((d) => d.toISOString().slice(0, 10)); };

export function Lotes({ abierto, ars, editable, onCerrar }: { abierto: boolean; ars: Ars[]; editable: boolean; onCerrar: () => void }) {
  const { datos, recargar } = useConsulta(api.claveLotes, api.lotes, { activa: abierto });
  const [n, setN] = useState<{ ars: number; desde: string; hasta: string } | null>(null), [prev, setPrev] = useState<api.FilaLote[] | null>(null);
  const [ver, setVer] = useState<{ lote: LoteArs; filas: api.FilaLote[]; pagar?: boolean } | null>(null), [ocupado, setOcupado] = useState(false);
  useEffect(() => { setPrev(null); }, [n?.ars, n?.desde, n?.hasta]);
  const previa = async () => { if (!n) return; try { setPrev(await api.detalleLote(n)); } catch (e) { toast('error', (e as Error).message); } };
  const emitir = async () => {
    if (!n) return;
    setOcupado(true);
    try { toast('ok', (await api.crearLote(n.ars, n.desde, n.hasta)).mensaje, { ms: 8000 }); setN(null); recargar(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const abrirLote = async (l: LoteArs, pagar = false) => { try { setVer({ lote: l, filas: await api.detalleLote({ lote: l.publicId ?? l.id }), pagar }); } catch (e) { toast('error', (e as Error).message); } };
  // fin-9e: la factura en PDF y la relación por paciente al correo de la ARS (Carlos, 28-nov); el lote pasa a «enviado»
  const enviar = async (l: LoteArs) => {
    const r = await confirmar({ title: `¿Enviar la reclamación ${l.numero}?`, text: `A ${l.ars}, con la factura ${l.factura} en PDF y la relación de los ${l.reclamos} paciente(s).`, icon: 'question',
      input: 'email', inputLabel: 'Correo de la ARS', inputValue: ars.find((a) => a.id === l.ars_id)?.correo ?? '', inputPlaceholder: 'reclamaciones@ars.com.do', confirmButtonText: 'Enviar',
      inputValidator: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v ?? '').trim()) ? null : 'Escribe un correo válido.') });
    if (!r.isConfirmed) return;
    setOcupado(true);
    try {
      const pdf = l.documento_id ? await (await import('../ventas/api')).pdfBase64(l.documentoPublicId ?? l.documento_id).catch(() => null) : null;
      toast('ok', (await api.enviarLote(l.publicId ?? l.id, String(r.value).trim(), pdf)).mensaje, { ms: 8000 }); recargar();
    } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const total = (prev ?? []).reduce((s, f) => s + f.monto, 0);
  const tabla = (fs: api.FilaLote[]) => (
    <ul className={RENGLONES}>{fs.map((f) => <li key={f.id} className={RENGLON}><span className={TEXTO}><b>{f.paciente}</b><small>{f.fecha} · {f.estudio}{f.autorizacion ? ` · aut. ${f.autorizacion}` : ''}{f.afiliado ? ` · afiliado ${f.afiliado}` : ''}</small></span>
      <b className={MONTO}>RD$ {nf(f.monto, 2)}{f.glosa > 0 && <small className="font-normal text-muted-foreground"> · glosa RD$ {nf(f.glosa, 2)} ({f.glosa_motivo})</small>}</b></li>)}</ul>);
  return (
    <Panel abierto={abierto} onCerrar={() => { setN(null); setVer(null); onCerrar(); }} antetitulo="Seguros (ARS)" iconoAntetitulo="shield-plus" nombre="Reclamaciones"
      meta={<small>Una factura con NCF por ARS y período, con la relación de cada paciente.</small>}
      pie={editable && !n && !ver ? <Boton variante="primary" icono="plus" onClick={() => { const [d, h] = mes(); setN({ ars: ars.find((a) => a.activa)?.id ?? 0, desde: d!, hasta: h! }); }}>Nuevo lote</Boton>
        : n ? <><Boton onClick={() => setN(null)}>Cancelar</Boton><Boton variante="primary" icono="file-text" ocupado={ocupado} disabled={!prev?.length} onClick={() => void emitir()}>Emitir el lote{prev?.length ? ` (RD$ ${nf(total, 2)})` : ''}</Boton></>
          : ver && !ver.pagar ? <Boton onClick={() => setVer(null)}>Volver</Boton> : undefined}>
      {n ? (
        <div className="grid gap-4">
          <div className="grid grid-cols-sg-lote gap-2">
            <Seleccion etiqueta="ARS" valor={String(n.ars)} onCambiar={(v) => setN({ ...n, ars: Number(v) })}
              opciones={ars.filter((a) => a.activa).map((a) => ({ valor: String(a.id), etiqueta: `${a.nombre}${a.rnc ? '' : ' (falta el RNC)'}` }))} />
            <Fecha etiqueta="Desde" valor={n.desde} max={n.hasta} onCambiar={(v) => setN({ ...n, desde: v })} />
            <Fecha etiqueta="Hasta" valor={n.hasta} min={n.desde} onCambiar={(v) => setN({ ...n, hasta: v })} />
          </div>
          <div><Boton icono="list" onClick={() => void previa()}>Ver lo que entra</Boton></div>
          {prev && (prev.length ? <><p className={NOTA}>{prev.length} reclamo(s) por reclamar · RD$ {nf(total, 2)}</p>{tabla(prev)}</>
            : <Aviso tono="info">No hay reclamos por reclamar de esa ARS en esas fechas.</Aviso>)}
        </div>
      ) : ver?.pagar ? <PagoLote lote={ver.lote} filas={ver.filas} onCancelar={() => setVer(null)} onListo={() => { setVer(null); recargar(); }} />
      : ver ? (
        <div className="grid gap-4"><h4 className="m-0 text-base font-bold text-foreground">{ver.lote.numero} · {ver.lote.ars}</h4>
          <p className={NOTA}>Del {ver.lote.desde} al {ver.lote.hasta} · factura {ver.lote.factura} · NCF {ver.lote.ncf || '—'}{ver.lote.estado === 'pagado' ? ` · pagado RD$ ${nf(ver.lote.pagado, 2)}${ver.lote.glosado ? ` · glosado RD$ ${nf(ver.lote.glosado, 2)}` : ''}` : ''}</p>{tabla(ver.filas)}</div>
      ) : !datos ? <Cargando n={3} /> : !datos.length ? <Vacio icono="files" titulo="Todavía no hay lotes" detalle="Con «Nuevo lote» se le factura a la ARS lo que cubrió." /> : (
        <ul className={RENGLONES}>{datos.map((l) => (
          <li key={l.id} className={cn(RENGLON, l.estado === 'anulado' && 'opacity-55')}>
            <span className={TEXTO}><b>{l.numero} · {l.ars}</b><small>{l.desde} — {l.hasta} · {l.reclamos} reclamo(s) · {l.factura}{l.ncf ? ` · NCF ${l.ncf}` : ''}</small></span>
            <b className={MONTO}>RD$ {nf(l.monto, 2)}</b><Insignia tono={ESTADO[l.estado][1]}>{ESTADO[l.estado][0]}</Insignia>
            <Boton tamano="sm" icono="list" onClick={() => void abrirLote(l)}>Relación</Boton>
            {editable && ['emitido', 'enviado'].includes(l.estado) && <Boton tamano="sm" icono="send" disabled={ocupado} onClick={() => void enviar(l)}>{l.estado === 'enviado' ? 'Reenviar' : 'Enviar'}</Boton>}
            {editable && ['emitido', 'enviado'].includes(l.estado) && <Boton tamano="sm" variante="soft" icono="hand-coins" onClick={() => void abrirLote(l, true)}>Registrar pago</Boton>}
            {l.documento_id && <BotonEnlace tamano="sm" variante="ghost" icono="receipt" href={`/ventas/${l.documentoPublicId ?? l.documento_id}`}>Factura</BotonEnlace>}
          </li>))}</ul>)}
    </Panel>
  );
}
