import { ej, num, uno } from './pg';

/**
 * Límites de intentos por ventana y tokens de un solo uso, compartidos por todos los procesos de la API en PostgreSQL
 * (seguridad.limites y seguridad.tokens_gastados, migración 018; auditoría H-10). Si la migración todavía no se aplicó
 * en el servidor, se usa la memoria del proceso como antes: nunca se bloquea el acceso por falta de la tabla.
 */
const memoria = new Map<string, number[]>();
const gastadosMem = new Map<string, number>();
let limpiado = 0;

function enMemoria(clave: string, max: number, ventanaMs: number) {
  const ahora = Date.now(), l = (memoria.get(clave) ?? []).filter((t) => ahora - t < ventanaMs);
  const pasa = l.length < max;
  if (pasa) l.push(ahora);
  memoria.set(clave, l);
  if (memoria.size > 5000) memoria.clear();
  return pasa;
}

/** Limpieza ocasional de filas viejas (como mucho una vez por hora y por proceso). */
async function limpiar() {
  if (Date.now() - limpiado < 3_600_000) return;
  limpiado = Date.now();
  await ej("DELETE FROM seguridad.limites WHERE creado_en < now() - interval '1 day'").catch(() => undefined);
  await ej('DELETE FROM seguridad.tokens_gastados WHERE vence_en < now()').catch(() => undefined);
}

/** ¿Puede hacer otro intento? Cuenta el intento si pasa. clave = «qué:quién» (p. ej. «cert:203.0.113.4»). */
export async function permitir(clave: string, max: number, ventanaSeg: number): Promise<boolean> {
  const k = clave.slice(0, 200);
  try {
    const n = await num(`SELECT count(*) FROM seguridad.limites WHERE clave = :k AND creado_en > now() - make_interval(secs => :s)`, { k, s: ventanaSeg });
    if (n >= max) return false;
    // seg-eco · Se anota y se vuelve a contar: muchas peticiones a la vez pasaban juntas la primera cuenta. La que sobra se retira
    const mio = (await uno<{ id: number }>('INSERT INTO seguridad.limites (clave) VALUES (:k) RETURNING id', { k }))?.id;
    void limpiar();
    if ((await num(`SELECT count(*) FROM seguridad.limites WHERE clave = :k AND creado_en > now() - make_interval(secs => :s)`, { k, s: ventanaSeg })) <= max) return true;
    await ej('DELETE FROM seguridad.limites WHERE id = :id', { id: mio });
    return false;
  } catch {
    return enMemoria(k, max, ventanaSeg * 1000);
  }
}

/** Intentos hechos en la ventana (sin sumar uno). */
export async function intentos(clave: string, ventanaSeg: number): Promise<number> {
  try {
    return await num(`SELECT count(*) FROM seguridad.limites WHERE clave = :k AND creado_en > now() - make_interval(secs => :s)`, { k: clave.slice(0, 200), s: ventanaSeg });
  } catch {
    const ahora = Date.now();
    return (memoria.get(clave.slice(0, 200)) ?? []).filter((t) => ahora - t < ventanaSeg * 1000).length;
  }
}

/** Marca un token como usado hasta que vence (segundos de época). */
export async function gastarToken(jti: string, venceSeg: number) {
  try {
    await ej('INSERT INTO seguridad.tokens_gastados (jti, vence_en) VALUES (:j, to_timestamp(:v)) ON CONFLICT (jti) DO NOTHING', { j: jti, v: venceSeg });
  } catch {
    gastadosMem.set(jti, venceSeg * 1000);
  }
}

export async function tokenGastado(jti: string): Promise<boolean> {
  try {
    return (await num('SELECT count(*) FROM seguridad.tokens_gastados WHERE jti = :j', { j: jti })) > 0;
  } catch {
    const v = gastadosMem.get(jti);
    return v !== undefined && v > Date.now();
  }
}
