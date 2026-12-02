import { AVISO } from './clasesPaneles';
import { useState } from 'react';
import { useAuth } from '@/auth/AuthContext';
import { Boton, Icono, toast } from '@/kit';
import { api } from '@/lib/api';
import { invalidar, useConsulta } from '@/lib/consulta';
import { dinero } from './util';
import '@/kit/estilos/modulos/agenda.css';

/**
 * flu-1 / H4 · «Por revisar»: citas cobradas cuya factura quedó a medias (no se emitió, quedó en borrador o emitida sin
 * cobrar). «Completar facturas» emite lo que falte y cobra solo el saldo (nunca dos veces). Solo lo ve quien puede facturar;
 * si no hay nada, no aparece. Usa el mismo aviso que el de insumos.
 */
interface Fila { id: number; nombre: string; monto: number; motivo: string }
const CLAVE = '/api/agenda/por_revisar';

export function AvisoFacturas() {
  const { puede } = useAuth(), ok = puede('puede_crear_facturas'), [busy, setBusy] = useState(false);
  const { datos, recargar } = useConsulta(ok ? CLAVE : '', () => api<{ rows: Fila[] }>(CLAVE, { cache: 'no-store' }), { activa: ok, mantener: true, cadaMs: 120_000 });
  const l = datos?.rows ?? [];
  if (!ok || !l.length) return null;
  const completar = async () => {
    setBusy(true);
    try {
      const r = await api<{ msg: string; quedan: number; completadas: number }>('/api/agenda/completar_facturas', { method: 'POST', body: '{}' });
      toast(r.quedan ? (r.completadas ? 'warn' : 'error') : 'ok', r.msg);
      invalidar(CLAVE); recargar();
    } catch (e) { toast('error', (e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className={AVISO.raiz} role="status">
      <span className={AVISO.icono}><Icono n="receipt-text" /></span>
      <div className={AVISO.texto}><b>Por revisar: {l.length} {l.length === 1 ? 'cita cobrada con la factura a medias' : 'citas cobradas con la factura a medias'}</b>
        <span>{l.slice(0, 3).map((x) => `#${x.id} ${x.nombre} (${dinero(x.monto)}): ${x.motivo}`).join(' · ')}{l.length > 3 ? ` · y ${l.length - 3} más` : ''}</span></div>
      <Boton variante="ghost" tamano="sm" icono="refresh-cw" ocupado={busy} onClick={() => void completar()}>Completar facturas</Boton>
    </div>
  );
}
