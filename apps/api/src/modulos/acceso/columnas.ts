import { QueryTypes } from 'sequelize';
import { sequelize } from '@/lib/db';

/**
 * ¿Existe la columna? = seg_col_existe() del CRM. El CRM agrega columnas con el tiempo (origen, email_verificado_en,
 * two_factor_ultimo_paso…); las consultas de acceso solo las piden si ya existen. Caché por proceso.
 */
const cache = new Map<string, boolean>();

export async function columnaExiste(tabla: string, columna: string): Promise<boolean> {
  const k = `${tabla}.${columna}`;
  const c = cache.get(k);
  if (c !== undefined) return c;
  let existe = false;
  try {
    const f = await sequelize().query(
      'SELECT 1 FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = :tabla AND column_name = :columna LIMIT 1',
      { type: QueryTypes.SELECT, replacements: { tabla, columna } },
    );
    existe = f.length > 0;
  } catch {
    existe = false;
  }
  cache.set(k, existe);
  return existe;
}

/** Columnas opcionales de admin_users, como texto para un SELECT (las que falten salen como NULL). */
export async function opcionales(columnas: string[]): Promise<string> {
  const partes = await Promise.all(columnas.map(async (c) => ((await columnaExiste('admin_users', c)) ? c : `NULL AS ${c}`)));
  return partes.join(', ');
}
