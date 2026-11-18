import { resumenError } from '@/lib/http';
import { PREFERENCIAS_DEFECTO, sanearPreferencias, type Preferencias } from '@ecovita/shared';
import { ej, uno } from '@/lib/pg';

/**
 * Preferencias de aspecto del usuario = crmPrefsUsuario() / crmPrefsGuardar() de includes/crm-prefs.php, en
 * seguridad.usuario_preferencias (jsonb).
 */

/** Nunca rompe la página: ante cualquier error, los valores por defecto. */
export async function leerPreferencias(usuarioId: number): Promise<Preferencias> {
  try {
    const fila = await uno<{ prefs: unknown }>('SELECT prefs FROM seguridad.usuario_preferencias WHERE usuario_id = :u', { u: usuarioId });
    return fila ? sanearPreferencias(fila.prefs) : { ...PREFERENCIAS_DEFECTO };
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
