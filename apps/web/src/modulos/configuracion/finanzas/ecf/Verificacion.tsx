import { useState } from 'react';
import type { EstadoEcf, VerificacionEcf } from '@ecovita/shared';
import { Boton, Icono, toast } from '@/kit';
import * as api from './api';

/**
 * Paso 5: «Verificar» corre todas las comprobaciones en el servidor y muestra cada una con su resultado (✓ correcto,
 * ! aviso que no impide activar, ✗ error con lo que hay que corregir) y el tiempo que tomó. Queda en el historial.
 */
const fh = (f: string) => new Date(f).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' });

export function Verificacion({ e, pendientes, recargar }: { e: EstadoEcf; pendientes: number; recargar: () => void }) {
  const [oc, setOc] = useState(false), [v, setV] = useState<VerificacionEcf | null>(null);
  const r = v ?? e.ultima;
  const correr = async () => {
    setOc(true);
    try { const x = await api.verificar(); setV(x); toast(x.ok ? 'ok' : 'warn', x.ok ? 'Todo correcto: ya puedes activar la facturación electrónica.' : 'Hay pasos con error: corrígelos y verifica de nuevo.'); recargar(); }
    catch (x) { toast('error', (x as Error).message); } finally { setOc(false); }
  };
  return <>
    <div className="ecf-verif__cab">
      <Boton variante="primary" icono="send" ocupado={oc} disabled={oc || pendientes > 0} onClick={() => void correr()}>{r ? 'Probar de nuevo' : 'Probar conexión con la DGII'}</Boton>
      {pendientes > 0 ? <small className="vt-mal">Guarda los cambios antes de verificar.</small>
        : r && <small>{`Última: ${fh(r.fecha)}${r.por ? ` · ${r.por}` : ''} · ${r.conector === 'directo' ? 'directo DGII' : 'proveedor'} · ${r.ambiente}`}{!e.vigente && r.ok ? ' · cambió la configuración: verifica de nuevo' : ''}</small>}
    </div>
    {oc && <p className="ck-hint"><Icono n="loader" /> Comprobando… la autenticación con la DGII puede tardar unos segundos.</p>}
    {r && <ol className="ecf-pasos" aria-label="Resultado de la verificación">{r.pasos.map((x) => (
      <li key={x.clave} className={x.ok === true ? 'ecf-ok' : x.ok === null ? 'ecf-ojo' : 'ecf-mal'}>
        <span className="ecf-pasos__ico"><Icono n={x.ok === true ? 'check' : x.ok === null ? 'triangle-alert' : 'x'} /></span>
        <span><b>{x.titulo}</b><small>{x.detalle}</small></span><em>{x.ms ? `${x.ms} ms` : ''}</em></li>))}</ol>}
    {r && <p className={`ecf-resultado ${r.ok ? 'ecf-ok' : 'ecf-mal'}`}><Icono n={r.ok ? 'badge-check' : 'circle-x'} />
      {r.ok ? 'Verificación correcta: la configuración funciona sin errores.' : `${r.pasos.filter((x) => x.ok === false).length} paso(s) con error. Corrige lo indicado y prueba de nuevo.`}</p>}
  </>;
}
