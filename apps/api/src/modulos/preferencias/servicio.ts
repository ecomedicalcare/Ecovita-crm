import { resumenError } from '@/lib/http';
import { PREFERENCIAS_DEFECTO, sanearPreferencias, type Preferencias } from '@ecovita/shared';
import { ej, uno } from '@/lib/pg';
import { cfg, recargarConfig } from '../acceso/config';

/**
 * Preferencias de aspecto del usuario = crmPrefsUsuario() / crmPrefsGuardar() de includes/crm-prefs.php, en
 * seguridad.usuario_preferencias (jsonb).
 */

/** Nunca rompe la página: ante cualquier error, los valores por defecto. */
export async function leerPreferencias(usuarioId: number): Promise<Preferencias> {
  try {
    const fila = await uno<{ prefs: unknown }>('SELECT prefs FROM seguridad.usuario_preferencias WHERE usuario_id = :u', { u: usuarioId });
    // Quien todavía no personalizó nada recibe el tema de la clínica (si el superadministrador guardó uno)
    return fila ? sanearPreferencias(fila.prefs) : (await temaClinica()) ?? { ...PREFERENCIAS_DEFECTO };
  } catch (e) {
    console.error('[preferencias] lectura', resumenError(e));
    return { ...PREFERENCIAS_DEFECTO };
  }
}

export async function guardarPreferencias(usuarioId: number, entrada: unknown): Promise<Preferencias> {
  const prefs = sanearPreferencias(entrada);
  await ej(
    `INSERT INTO seguridad.usuario_preferencias (usuario_id, prefs) VALUES (:u, :p::jsonb)
     ON CONFLICT (usuario_id) DO UPDATE SET prefs = EXCLUDED.prefs, actualizado_en = now()`,
    { u: usuarioId, p: JSON.stringify(prefs) },
  );
  return prefs;
}

/** Tema de la clínica (Personalizar): la apariencia que el superadministrador guardó para todos; null si no hay. */
export async function temaClinica(): Promise<Preferencias | null> {
  const v = await cfg('tema_clinica', null).catch(() => null);
  if (!v) return null;
  try { return sanearPreferencias(typeof v === 'string' ? JSON.parse(v) : v); } catch { return null; }
}

/** Guarda (o quita, con null) el tema de la clínica. La ruta exige superadministrador. */
export async function guardarTemaClinica(usuarioId: number, entrada: unknown): Promise<Preferencias | null> {
  const prefs = entrada ? sanearPreferencias(entrada) : null;
  await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en, actualizado_por) VALUES ('tema_clinica', :v, 'json', 'apariencia', now(), :u)
    ON CONFLICT (clave) DO UPDATE SET valor = EXCLUDED.valor, actualizado_en = now(), actualizado_por = EXCLUDED.actualizado_por`, { v: prefs ? JSON.stringify(prefs) : '', u: usuarioId });
  await ej(`INSERT INTO sistema.auditoria (usuario_id, accion, modulo, descripcion) VALUES (:u, :a, 'apariencia', :d)`,
    { u: usuarioId, a: prefs ? 'tema_clinica_guardar' : 'tema_clinica_quitar', d: prefs ? 'Guardó su apariencia como tema de la clínica' : 'Quitó el tema de la clínica' });
  recargarConfig();
  return prefs;
}
