import { QueryTypes } from 'sequelize';
import { PREFERENCIAS_DEFECTO, sanearPreferencias, type Preferencias } from '@ecovita/shared';
import { sequelize } from '@/lib/db';

/**
 * Preferencias de aspecto del usuario = crmPrefsUsuario() / crmPrefsGuardar() de includes/crm-prefs.php, sobre la
 * misma tabla usuario_preferencias. La tabla se crea sola la primera vez, igual que en el CRM (sql/002 es la misma).
 */
let tablaLista = false;
async function asegurarTabla() {
  if (tablaLista) return;
  await sequelize().query(`CREATE TABLE IF NOT EXISTS usuario_preferencias (
      usuario_id INT UNSIGNED NOT NULL PRIMARY KEY,
      prefs      TEXT NOT NULL,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  tablaLista = true;
}

/** Nunca rompe la página: ante cualquier error, los valores por defecto. */
export async function leerPreferencias(usuarioId: number): Promise<Preferencias> {
  try {
    await asegurarTabla();
    const [fila] = await sequelize().query<{ prefs: string }>('SELECT prefs FROM usuario_preferencias WHERE usuario_id = :u', {
      type: QueryTypes.SELECT,
      replacements: { u: usuarioId },
    });
    return fila ? sanearPreferencias(JSON.parse(fila.prefs) as unknown) : { ...PREFERENCIAS_DEFECTO };
  } catch (e) {
    console.error('[preferencias] lectura', e);
    return { ...PREFERENCIAS_DEFECTO };
  }
}

export async function guardarPreferencias(usuarioId: number, entrada: unknown): Promise<Preferencias> {
  const prefs = sanearPreferencias(entrada);
  await asegurarTabla();
  await sequelize().query(
    'INSERT INTO usuario_preferencias (usuario_id, prefs) VALUES (:u, :p) ON DUPLICATE KEY UPDATE prefs = VALUES(prefs)',
    { replacements: { u: usuarioId, p: JSON.stringify(prefs) } },
  );
  return prefs;
}
