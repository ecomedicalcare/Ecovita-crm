import { useEffect, useState, type MutableRefObject } from 'react';
import type { EstadoIaPacs, SeccionInforme, SugerenciaIaPacs, TextosInforme, UsoIaPacs } from '@ecovita/shared';
import { Boton, Icono, toast } from '@/kit';
import { api } from '@/lib/api';
import type { EditorPacsRef } from '../editor/EditorPacs';
import { Sugerencia } from './Sugerencia';
import { ChatIa } from './Chat';

/**
 * Asistente de IA del informe (botones «Sugerir con IA» y «Chat con IA» del CRM): sugiere un borrador de las 4
 * secciones a partir del estudio y de lo ya escrito, o conversa sobre el caso (la conversación queda guardada en el
 * estudio). Muestra cuántas consultas quedan hoy. Solo aparece mientras el informe se puede editar.
 */
type Editores = MutableRefObject<Partial<Record<SeccionInforme, EditorPacsRef | null>>>;
interface P { estudioId: number; editores: Editores; textos: () => TextosInforme; alCambiar: () => void }

export function AsistenteIa({ estudioId, editores, textos, alCambiar }: P) {
  const [est, setEst] = useState<EstadoIaPacs | null>(null), [sug, setSug] = useState<SugerenciaIaPacs | null>(null);
  const [pidiendo, setPidiendo] = useState(false), [chat, setChat] = useState(false);
  useEffect(() => { void api<EstadoIaPacs>('/api/pacs/ia_estado', { cache: 'no-store' }).then(setEst).catch(() => setEst(null)); }, []);
  if (!est) return null;
  const ponerUso = (u: UsoIaPacs) => setEst((e) => (e ? { ...e, ...u } : e));
  const listo = est.activa && est.configurada && est.restantes > 0;
  const motivo = !est.activa ? 'El asistente de IA está apagado (Retención, recordatorios e IA).' : !est.configurada ? 'Falta la clave del proveedor en Configuraciones › IA y APIs.'
    : est.restantes <= 0 ? `Se alcanzó el límite de hoy (${est.limite}). Se repone a las 00:00.` : '';
  const sugerir = async () => {
    setPidiendo(true);
    try { const r = await api<SugerenciaIaPacs>('/api/pacs/ia_sugerir', { method: 'POST', body: JSON.stringify({ estudio_id: estudioId, contexto: textos() }) }); ponerUso(r.uso); setSug(r); }
    catch (e) { toast('error', (e as Error).message); } finally { setPidiendo(false); }
  };
  const aplicar = (k: SeccionInforme, html: string) => { editores.current[k]?.cargar(html); alCambiar(); };
  return (
    <section className="ck-card flex flex-wrap items-center gap-4 p-4 sm:p-6" aria-label="Asistente de IA">
      <span className="grid size-10 flex-none place-items-center rounded-md bg-muted text-muted-foreground [&>svg]:size-5" aria-hidden="true"><Icono n="sparkles" /></span>
      <div className="grid min-w-48 flex-1 basis-56 gap-1">
        <b className="text-sm">Asistente de IA</b>
        <small className="text-xs text-muted-foreground">{motivo || <>Borrador con IA o conversa sobre el caso · <b>{est.restantes}</b> de {est.limite} consultas hoy · {est.proveedor === 'gemini' ? 'Gemini' : 'Claude'}</>}</small>
      </div>
      <div className="flex flex-wrap gap-2 max-xs:w-full max-xs:[&>*]:flex-1">
        <Boton variante="soft" icono="wand-sparkles" ocupado={pidiendo} disabled={!listo} onClick={() => void sugerir()} title="Genera un borrador de las 4 secciones con lo que ya escribiste">Sugerir con IA</Boton>
        <Boton variante="ghost" icono="message-circle" disabled={!est.activa || !est.configurada} onClick={() => setChat(true)}>Chat con IA</Boton>
      </div>
      {sug && <Sugerencia s={sug} actuales={textos()} onCerrar={() => setSug(null)} aplicar={aplicar} />}
      <ChatIa abierto={chat} onCerrar={() => setChat(false)} estudioId={estudioId} textos={textos} aplicar={aplicar} ponerUso={ponerUso} restantes={est.restantes} />
    </section>
  );
}
