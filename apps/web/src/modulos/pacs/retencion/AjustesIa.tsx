import { useEffect, useState } from 'react';
import type { EstadoIaPacs } from '@ecovita/shared';
import { Boton, Icono, Interruptor, toast } from '@/kit';
import { api } from '@/lib/api';
import './retencion.css';

/**
 * «Asistente radiológico (IA)» de Configuraciones › PACS (pacs_ia_activa y pacs_ia_limite_diario de Configuraciones › IA y
 * APIs del CRM). El proveedor, la clave y el modelo son los de Configuraciones › IA y APIs (compartidos con Evaluación
 * médica); aquí se ven y se puede verificar la conexión.
 */
export function AjustesIa({ v, set }: { v: Record<string, string>; set: (k: string, x: string) => void }) {
  const [est, setEst] = useState<EstadoIaPacs | null>(null), [prueba, setPrueba] = useState<{ ok: boolean; msg: string } | null>(null), [ocupado, setOcupado] = useState(false);
  useEffect(() => { void api<EstadoIaPacs>('/api/pacs/ia_estado', { cache: 'no-store' }).then(setEst).catch(() => setEst(null)); }, []);
  const verificar = async () => { setOcupado(true); try { setPrueba(await api<{ ok: boolean; msg: string }>('/api/pacs/ia_verificar', { method: 'POST', body: '{}' })); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); } };
  return (
    <>
      <Interruptor checked={v.pacs_ia_activa !== '0'} onChange={(e) => set('pacs_ia_activa', e.target.checked ? '1' : '0')}
        etiqueta={<>Asistente de IA en el informe <small className="ck-muted">· «Sugerir con IA» y «Chat con IA»</small></>} />
      <label className="ck-field pxr__dias"><span className="ck-label">Consultas por médico al día</span><span className="pxr__meses"><input className="ck-input" type="number" min={1} max={1000}
        value={v.pacs_ia_limite_diario ?? ''} onChange={(e) => set('pacs_ia_limite_diario', e.target.value)} /> sugerencias y mensajes (se reinicia a las 00:00)</span></label>
      <p className="ck-hint"><Icono n="shield-check" /> La IA recibe el tipo de estudio, la indicación, la edad, el sexo y lo que el médico escribió. Nunca el nombre, la cédula ni las imágenes.</p>
      <div className="pxr__pie">
        <small className="ck-muted">{est ? <>Proveedor: <b>{est.proveedor === 'gemini' ? 'Gemini' : 'Claude'}</b> · modelo <b>{est.modelo}</b> · {est.configurada ? 'clave configurada' : 'sin clave'} (Configuraciones › IA y APIs)</> : '…'}</small>
        <Boton variante="soft" icono="plug" ocupado={ocupado} onClick={() => void verificar()}>Verificar conexión</Boton>
      </div>
      {prueba && <p className="ck-hint" style={{ color: prueba.ok ? 'var(--ck-ok)' : 'var(--ck-danger)' }} role="status"><Icono n={prueba.ok ? 'circle-check' : 'circle-x'} /> {prueba.msg}</p>}
    </>
  );
}
