import { useEffect, useState, type MutableRefObject } from 'react';
import { MODOS_IA, proveedorIa, type EstadoIaPacs, type ModoIaPacs, type RevisionIaPacs, type SeccionInforme, type SugerenciaIaPacs, type TextosInforme, type UsoIaPacs } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, Tarjeta, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { cn } from '@/lib/utils';
import { Textarea } from '@/components/ui/textarea';
import { api } from '@/lib/api';
import type { SeccionRef } from '../hoja/tipos';
import { VerCambios } from './VerCambios';
import { Revision } from './Revision';
import { ChatIa } from './Chat';
import { MemoriaIa } from './MemoriaIa';
import { useChatIa } from './useChatIa';

/**
 * Asistente de IA del informe, un solo panel al lado de la hoja (ia-inf-2 y plan de mejoras de la IA, ronda 2):
 * - «Redactar»: qué estudio y cómo salió, o un hallazgo con sus medidas y su lado → borrador de las secciones;
 * - «Revisar»: lee lo escrito y señala lado, medidas, seguimiento, contradicciones y ortografía;
 * - «Chat»: preguntas sobre el estudio, con la respuesta por partes.
 * Lo que propone se ve primero («Ver cambios») y solo entra con «Insertar». Muestra cuántas consultas quedan hoy y solo aparece
 * mientras el informe se puede editar.
 */
type Editores = MutableRefObject<Partial<Record<SeccionInforme, SeccionRef | null>>>;
interface P { estudio: { id: number; modalidad: string; tipo: string }; editores: Editores; textos: () => TextosInforme; alCambiar: () => void; clase?: string }
type Pestana = 'redactar' | 'revisar' | 'chat';
const BOTON: Record<ModoIaPacs, string> = { redactar: 'Redactar borrador', hallazgo: 'Redactar con el hallazgo', revisar: 'Revisar el informe' };
const TIPOS = MODOS_IA.filter((x) => x.k !== 'revisar');

export function AsistenteIa({ estudio, editores, textos, alCambiar, clase }: P) {
  const estudioId = estudio.id, [est, setEst] = useState<EstadoIaPacs | null>(null), [ver, setVer] = useState<Pestana>('redactar'), [tipo, setTipo] = useState<ModoIaPacs>('redactar'), [pedido, setPedido] = useState('');
  const [sug, setSug] = useState<SugerenciaIaPacs | null>(null), [rev, setRev] = useState<RevisionIaPacs | null>(null);
  const [pidiendo, setPidiendo] = useState(false), [falloPedir, setFalloPedir] = useState(''), [mem, setMem] = useState(false), [pregunta, setPregunta] = useState('');
  const ponerUso = (u: UsoIaPacs) => setEst((e) => (e ? { ...e, ...u } : e));
  const chat = useChatIa({ estudioId, textos, ponerUso, abierto: ver === 'chat' });
  useEffect(() => { void api<EstadoIaPacs>('/api/pacs/ia_estado', { cache: 'no-store' }).then(setEst).catch(() => setEst(null)); }, []);
  if (!est) return null;
  const motivo = !est.activa ? 'El asistente de IA está apagado (Retención, recordatorios e IA).' : !est.configurada ? 'Falta la clave del proveedor en Configuración › Inteligencia › IA y APIs.'
    : est.restantes <= 0 ? `Se alcanzó el límite de hoy (${est.limite}). Se repone a medianoche.` : '';
  const listo = !motivo, modo: ModoIaPacs = ver === 'revisar' ? 'revisar' : tipo, m = MODOS_IA.find((x) => x.k === modo)!;
  const pedir = async () => {
    if (modo === 'hallazgo' && !pedido.trim()) { toast('warn', 'Describe el hallazgo: qué, dónde, medidas y lado.'); return; }
    setPidiendo(true); setFalloPedir('');
    try {
      const cuerpo = JSON.stringify({ estudio_id: estudioId, contexto: textos(), modo, pedido: pedido.trim() });
      if (modo === 'revisar') { const r = await api<RevisionIaPacs>('/api/pacs/ia_revisar', { method: 'POST', body: cuerpo }); ponerUso(r.uso); setRev(r); }
      else { const r = await api<SugerenciaIaPacs>('/api/pacs/ia_sugerir', { method: 'POST', body: cuerpo }); ponerUso(r.uso); setSug(r); }
    } catch (e) { setFalloPedir((e as Error).message); } finally { setPidiendo(false); }
  };
  const aplicar = (k: SeccionInforme, html: string) => { editores.current[k]?.cargar(html); alCambiar(); };
  return (
    <Tarjeta libre clase={cn('grid min-w-0 grid-cols-1 gap-6 p-4 sm:p-6', clase)} aria-label="Asistente de IA">
      <header className="flex items-center gap-4">
        <div className="grid min-w-0 flex-1 gap-1">
          <b className="text-sm">Asistente de IA</b>
          <small className="text-xs text-muted-foreground">{motivo || <><b>{est.restantes}</b> de {est.limite} consultas hoy · {proveedorIa(est.proveedor).t}</>}</small>
        </div>
        <BotonIcono icono="brain" etiqueta="Lo que recuerdo" onClick={() => setMem(true)} />
      </header>
      <Alternar className="max-w-full justify-self-start *:shrink-0" etiqueta="Qué hace la IA" valor={ver} onCambiar={(v) => { setVer(v as Pestana); setFalloPedir(''); }}
        opciones={[{ valor: 'redactar', etiqueta: 'Redactar' }, { valor: 'revisar', etiqueta: 'Revisar' }, { valor: 'chat', etiqueta: 'Chat' }]} />
      {ver === 'chat' ? <ChatIa chat={chat} estudio={estudio} textos={textos} aplicar={aplicar} motivo={motivo} txt={pregunta} setTxt={setPregunta}
        repartir={(t) => setSug({ textos: t, uso: est, proveedor: est.proveedor })} /> : <>
        {ver === 'revisar'
          ? <p className="m-0 text-sm text-muted-foreground">Lee lo que escribiste y señala el lado, las medidas que no cuadran, el seguimiento que falta, contradicciones y ortografía. No cambia nada sin tu permiso.</p>
          : <div className="grid gap-4">
            <Alternar className="max-w-full justify-self-start *:shrink-0" etiqueta="Qué redacta" valor={tipo} onCambiar={(v) => setTipo(v as ModoIaPacs)} opciones={TIPOS.map((x) => ({ valor: x.k, etiqueta: x.k === 'redactar' ? 'Informe' : x.t }))} />
            <label className="grid gap-2"><span className="text-xs font-bold">{m.ayuda}{modo === 'redactar' && <span className="font-normal text-muted-foreground"> (opcional)</span>}</span>
              <Textarea value={pedido} maxLength={2000} rows={3} placeholder={`Ej.: ${m.ejemplo}`} onChange={(ev) => setPedido(ev.target.value)}
                onKeyDown={(ev) => { if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey) && listo && !pidiendo) { ev.preventDefault(); void pedir(); } }} /></label>
          </div>}
        {falloPedir && <Aviso tono="peligro" titulo="No hubo respuesta">{falloPedir}</Aviso>}
        <div className="grid justify-items-start gap-2">
          <Boton variante="soft" icono={m.icono} className="max-xs:w-full" ocupado={pidiendo} disabled={!listo} onClick={() => void pedir()}>{falloPedir ? 'Intentar de nuevo' : BOTON[modo]}</Boton>
          {ver === 'redactar' && <small className="text-xs text-muted-foreground">Verás los cambios antes de que entren al informe. Las medidas que falten quedan como campos.</small>}
        </div>
      </>}
      {sug && <VerCambios s={sug} actuales={textos()} onCerrar={() => setSug(null)} aplicar={aplicar} />}
      {rev && <Revision r={rev} editores={editores.current} onCerrar={() => setRev(null)} alCambiar={alCambiar} />}
      <MemoriaIa abierto={mem} onCerrar={() => setMem(false)} estudioId={estudioId} textos={textos} ponerUso={ponerUso} listo={listo} />
    </Tarjeta>
  );
}
