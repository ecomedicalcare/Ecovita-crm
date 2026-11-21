import { ej } from '@/lib/pg';
import { cfgTexto, recargarConfig } from '../../acceso/config';

/**
 * Ajustes de retención y recordatorios de PACS (claves pacs_purga_* y pacs_recordatorio_dias de configuracion_clinica,
 * las mismas del CRM). Se normalizan como pacsPurgaNormalizar: 12–240 meses, lote 1–100, «proteger el último» encendido.
 */
export const DEF: Record<string, string> = {
  pacs_purga_activa: '0', pacs_purga_meses: '60', pacs_purga_base: 'firma', pacs_purga_cancelados: '0', pacs_purga_sin_informe: '0',
  pacs_purga_proteger_ultimo: '1', pacs_purga_lote: '25', pacs_purga_responsable: '0', pacs_recordatorio_dias: '3', pacs_recordatorio_activo: '0',
  pacs_ia_activa: '1', pacs_ia_limite_diario: '20',
};
export interface Purga { activa: boolean; meses: number; base: 'firma' | 'estudio'; cancelados: boolean; sin_inf: boolean; proteger: boolean; lote: number; responsable: number }
const si = (v: unknown) => v === true || v === 1 || v === '1' || v === 'true';
const ent = (v: unknown, a: number, b: number, d: number) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : d; };

export function normalizar(c: Record<string, unknown>): Purga {
  return { activa: si(c.pacs_purga_activa), meses: ent(c.pacs_purga_meses, 12, 240, 60), base: c.pacs_purga_base === 'estudio' ? 'estudio' : 'firma', cancelados: si(c.pacs_purga_cancelados),
    sin_inf: si(c.pacs_purga_sin_informe), proteger: c.pacs_purga_proteger_ultimo === undefined ? true : si(c.pacs_purga_proteger_ultimo), lote: ent(c.pacs_purga_lote, 1, 100, 25),
    responsable: ent(c.pacs_purga_responsable, 0, 1e12, 0) };
}
export async function leerAjustes(): Promise<Record<string, string>> {
  return Object.fromEntries(await Promise.all(Object.entries(DEF).map(async ([k, d]) => [k, (await cfgTexto(k, d)) || d])));
}
export async function ponerCfg(valores: Record<string, string>) {
  for (const [k, v] of Object.entries(valores)) await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en) VALUES (:k, :v, 'string', 'pacs', now())
    ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now()`, { k, v });
  recargarConfig();
}
