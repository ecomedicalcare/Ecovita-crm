import { useEffect, useState } from 'react';
import { proveedorIa, type EstadoIaPacs } from '@ecovita/shared';
import { Boton, CampoNumero, Icono, Interruptor, toast } from '@/kit';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

/**
 * «Asistente del informe (IA)» de Configuración › PACS (pacs_ia_activa y pacs_ia_limite_diario de Configuración › IA y
 * APIs del CRM). El proveedor, la clave y el modelo son los de Configuración › IA y APIs (compartidos con Evaluación
 * médica); aquí se ven y se puede verificar la conexión.
 */
export function AjustesIa({ v, set }: { v: Record<string, string>; set: (k: string, x: string) => void }) {
  const [est, setEst] = useState<EstadoIaPacs | null>(null), [prueba, setPrueba] = useState<{ ok: boolean; msg: string } | null>(null), [ocupado, setOcupado] = useState(false);
  useEffect(() => { void api<EstadoIaPacs>('/api/pacs/ia_estado', { cache: 'no-store' }).then(setEst).catch(() => setEst(null)); }, []);
  const verificar = async () => { setOcupado(true); try { setPrueba(await api<{ ok: boolean; msg: string }>('/api/pacs/ia_verificar', { method: 'POST', body: '{}' })); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); } };
  return (
    <>
      <Interruptor checked={v.pacs_ia_activa !== '0'} onChange={(e) => set('pacs_ia_activa', e.target.checked ? '1' : '0')}
        etiqueta={<>Asistente de IA en el informe <small className="text-muted-foreground">· «Sugerir con IA» y «Chat con IA»</small></>} />
      <CampoNumero etiqueta="Consultas por médico al día" className="max-w-xs" unidad="al día" min={1} max={1000} valor={v.pacs_ia_limite_diario ?? ''}
        onCambiar={(x) => set('pacs_ia_limite_diario', x)} ayuda="Sugerencias y mensajes; se reinicia a medianoche." />
      <p className="m-0 flex items-start gap-2 text-xs text-muted-foreground [&>svg]:mt-0.5 [&>svg]:size-3.5 [&>svg]:flex-none"><Icono n="shield-check" /> La IA recibe el tipo de estudio, la indicación, la edad, el sexo y lo que el médico escribió. Los nombres, cédulas y teléfonos que aparezcan se tapan antes de salir. Nunca recibe las imágenes.</p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <small className="text-muted-foreground">{est ? <>Proveedor: <b>{proveedorIa(est.proveedor).t}</b> · modelo <b>{est.modelo}</b> · {est.configurada ? 'clave configurada' : 'sin clave'} (Configuración › Inteligencia › IA y APIs)</> : '…'}</small>
        <Boton variante="soft" icono="plug" ocupado={ocupado} onClick={() => void verificar()}>Verificar conexión</Boton>
      </div>
      {prueba && <p className={cn('m-0 flex items-center gap-2 text-xs [&>svg]:size-3.5', prueba.ok ? 'text-ok-texto' : 'text-destructive-texto')} role="status"><Icono n={prueba.ok ? 'circle-check' : 'circle-x'} /> {prueba.msg}</p>}
    </>
  );
}
