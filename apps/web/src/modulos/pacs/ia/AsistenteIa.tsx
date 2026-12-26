import { useEffect, useState, type MutableRefObject } from 'react';
import { MODOS_IA, proveedorIa, type EstadoIaPacs, type ModoIaPacs, type RevisionIaPacs, type SeccionInforme, type SugerenciaIaPacs, type TextosInforme, type UsoIaPacs } from '@ecovita/shared';
import { Alternar, Boton, Icono, Tarjeta, toast } from '@/kit';
import { Textarea } from '@/components/ui/textarea';
import { api } from '@/lib/api';
import type { SeccionRef } from '../hoja/tipos';
import { VerCambios } from './VerCambios';
import { Revision } from './Revision';
import { ChatIa } from './Chat';
import { MemoriaIa } from './MemoriaIa';

/**
 * Asistente de IA del informe (ia-inf-2, plan-informe-pacs §C1) con tres modos:
 * - «Redactar»: qué estudio y cómo salió → borrador de las 4 secciones;
 * - «Con hallazgo»: el hallazgo con sus medidas y su lado → hallazgos, impresión y recomendaciones;
 * - «Revisar»: lee lo escrito y señala lado, medidas, seguimiento, contradicciones y ortografía.
 * Lo que propone se ve primero («Ver cambios») y solo entra con «Insertar». El chat sigue al lado. Muestra cuántas
 * consultas quedan hoy y solo aparece mientras el informe se puede editar.
 */
type Editores = MutableRefObject<Partial<Record<SeccionInforme, SeccionRef | null>>>;
interface P { estudioId: number; editores: Editores; textos: () => TextosInforme; alCambiar: () => void }
const BOTON: Record<ModoIaPacs, string> = { redactar: 'Redactar borrador', hallazgo: 'Redactar con el hallazgo', revisar: 'Revisar el informe' };

export function AsistenteIa({ estudioId, editores, textos, alCambiar }: P) {
  const [est, setEst] = useState<EstadoIaPacs | null>(null), [modo, setModo] = useState<ModoIaPacs>('redactar'), [pedido, setPedido] = useState('');
  const [sug, setSug] = useState<SugerenciaIaPacs | null>(null), [rev, setRev] = useState<RevisionIaPacs | null>(null);
  const [pidiendo, setPidiendo] = useState(false), [chat, setChat] = useState(false), [mem, setMem] = useState(false);
  useEffect(() => { void api<EstadoIaPacs>('/api/pacs/ia_estado', { cache: 'no-store' }).then(setEst).catch(() => setEst(null)); }, []);
  if (!est) return null;
  const ponerUso = (u: UsoIaPacs) => setEst((e) => (e ? { ...e, ...u } : e));
  const listo = est.activa && est.configurada && est.restantes > 0;
  const motivo = !est.activa ? 'El asistente de IA está apagado (Retención, recordatorios e IA).' : !est.configurada ? 'Falta la clave del proveedor en Configuraciones › Inteligencia › IA y APIs.'
    : est.restantes <= 0 ? `Se alcanzó el límite de hoy (${est.limite}). Se repone a medianoche.` : '';
  const m = MODOS_IA.find((x) => x.k === modo)!;
  const pedir = async () => {
    if (modo === 'hallazgo' && !pedido.trim()) { toast('warn', 'Describe el hallazgo: qué, dónde, medidas y lado.'); return; }
    setPidiendo(true);
    try {
      const cuerpo = JSON.stringify({ estudio_id: estudioId, contexto: textos(), modo, pedido: pedido.trim() });
      if (modo === 'revisar') { const r = await api<RevisionIaPacs>('/api/pacs/ia_revisar', { method: 'POST', body: cuerpo }); ponerUso(r.uso); setRev(r); }
      else { const r = await api<SugerenciaIaPacs>('/api/pacs/ia_sugerir', { method: 'POST', body: cuerpo }); ponerUso(r.uso); setSug(r); }
    } catch (e) { toast('error', (e as Error).message); } finally { setPidiendo(false); }
  };
  const aplicar = (k: SeccionInforme, html: string) => { editores.current[k]?.cargar(html); alCambiar(); };
  return (
    <Tarjeta libre clase="grid gap-4 p-4 sm:p-6" aria-label="Asistente de IA">
      <header className="flex flex-wrap items-center gap-4">
        <span className="grid size-10 flex-none place-items-center rounded-md bg-muted text-muted-foreground [&>svg]:size-5" aria-hidden="true"><Icono n="sparkles" /></span>
        <div className="grid min-w-48 flex-1 basis-56 gap-1">
          <b className="text-sm">Asistente de IA</b>
          <small className="text-xs text-muted-foreground">{motivo || <><b>{est.restantes}</b> de {est.limite} consultas hoy · {proveedorIa(est.proveedor).t}</>}</small>
        </div>
        <span className="flex flex-wrap gap-2"><Boton variante="ghost" icono="brain" onClick={() => setMem(true)}>Lo que recuerdo</Boton>
          <Boton variante="ghost" icono="message-circle" disabled={!est.activa || !est.configurada} onClick={() => setChat(true)}>Chat con IA</Boton></span>
      </header>
      <div className="grid gap-2">
        <Alternar className="justify-self-start" etiqueta="Qué hace la IA" valor={modo} onCambiar={(v) => setModo(v as ModoIaPacs)} opciones={MODOS_IA.map((x) => ({ valor: x.k, etiqueta: x.t, icono: x.icono }))} />
        {modo === 'revisar'
          ? <p className="m-0 text-sm text-muted-foreground">Lee lo que escribiste y señala el lado, las medidas que no cuadran, el seguimiento que falta, contradicciones y ortografía. No cambia nada sin tu permiso.</p>
          : <label className="grid gap-2"><span className="text-xs font-bold">{m.ayuda}{modo === 'redactar' && <span className="font-normal text-muted-foreground"> (opcional)</span>}</span>
            <Textarea value={pedido} maxLength={2000} rows={2} placeholder={`Ej.: ${m.ejemplo}`} onChange={(ev) => setPedido(ev.target.value)}
              onKeyDown={(ev) => { if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey) && listo && !pidiendo) { ev.preventDefault(); void pedir(); } }} /></label>}
      </div>
      <div className="flex flex-wrap items-center gap-2 max-xs:[&>button]:w-full">
        <Boton variante="soft" icono={m.icono} ocupado={pidiendo} disabled={!listo} onClick={() => void pedir()}>{BOTON[modo]}</Boton>
        <small className="text-xs text-muted-foreground">Verás los cambios antes de que entren al informe. Las medidas que falten quedan como campos.</small>
      </div>
      {sug && <VerCambios s={sug} actuales={textos()} onCerrar={() => setSug(null)} aplicar={aplicar} />}
      {rev && <Revision r={rev} editores={editores.current} onCerrar={() => setRev(null)} alCambiar={alCambiar} />}
      <MemoriaIa abierto={mem} onCerrar={() => setMem(false)} estudioId={estudioId} textos={textos} ponerUso={ponerUso} listo={listo} />
      <ChatIa abierto={chat} onCerrar={() => setChat(false)} estudioId={estudioId} textos={textos} aplicar={aplicar} ponerUso={ponerUso} restantes={est.restantes} />
    </Tarjeta>
  );
}
