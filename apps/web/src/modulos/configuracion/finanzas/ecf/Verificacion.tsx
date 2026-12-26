import { useState } from 'react';
import type { EstadoEcf, VerificacionEcf } from '@ecovita/shared';
import { Boton, Icono, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { AYUDA } from '../../clases';
import { RESULTADO, fondoTono, type Tono } from './clases';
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
    <div className="flex min-w-0 flex-wrap items-center gap-3 [&_small]:text-xs [&_small]:text-muted-foreground">
      <Boton variante="primary" icono="send" ocupado={oc} disabled={oc || pendientes > 0} onClick={() => void correr()}>{r ? 'Probar de nuevo' : 'Probar conexión con la DGII'}</Boton>
      {pendientes > 0 ? <span className="text-xs text-destructive-texto">Guarda los cambios antes de verificar.</span>
        : r && <small>{`Última: ${fh(r.fecha)}${r.por ? ` · ${r.por}` : ''} · ${r.conector === 'directo' ? 'directo DGII' : 'proveedor'} · ${r.ambiente}`}{!e.vigente && r.ok ? ' · cambió la configuración: verifica de nuevo' : ''}</small>}
    </div>
    {oc && <p className={AYUDA}><Icono n="loader" /> Comprobando… la autenticación con la DGII puede tardar unos segundos.</p>}
    {r && <ol className="m-0 grid w-full list-none gap-2 p-0" aria-label="Resultado de la verificación">{r.pasos.map((x) => { const t: Tono = x.ok === true ? 'ok' : x.ok === null ? 'ojo' : 'mal'; return (
      <li key={x.clave} className={cn('flex min-w-0 items-start gap-3 rounded-xl border px-3 py-2', t === 'mal' ? 'border-destructive/35' : 'border-border')}>
        <span className={cn('grid size-6.5 flex-none place-items-center rounded-full text-white [&_svg]:size-3.5', fondoTono(t))}><Icono n={x.ok === true ? 'check' : x.ok === null ? 'triangle-alert' : 'x'} /></span>
        <span className="grid min-w-0 flex-1 [&_small]:text-xs [&_small]:wrap-anywhere [&_small]:text-muted-foreground"><b>{x.titulo}</b><small>{x.detalle}</small></span><em className="text-2xs whitespace-nowrap text-muted-foreground not-italic">{x.ms ? `${x.ms} ms` : ''}</em></li>); })}</ol>}
    {r && <p className={cn(RESULTADO, r.ok ? 'text-ok-texto' : 'text-destructive-texto')}><Icono n={r.ok ? 'badge-check' : 'circle-x'} />
      {r.ok ? 'Verificación correcta: la configuración funciona sin errores.' : `${r.pasos.filter((x) => x.ok === false).length} paso(s) con error. Corrige lo indicado y prueba de nuevo.`}</p>}
  </>;
}
