/**
 * Al arrancar la API: aplica las migraciones de sql/pg/ que falten (las mismas del botón «Aplicar» de /base-datos).
 * Sin esto, después de un despliegue que agrega tablas (p. ej. las sesiones), nadie podría iniciar sesión para aplicarlas.
 * Cada migración corre una sola vez y en su transacción; si algo falla, se anota y la API arranca igual.
 */
export async function aplicarAlArrancar() {
  try {
    const { pgConfigurado } = await import('./lib/pg');
    if (!pgConfigurado()) return;
    const { aplicarEsquema } = await import('./modulos/basedatos/esquema');
    const r = await aplicarEsquema();
    if (r.aplicadas.length) console.log(`[migraciones] aplicadas: ${r.aplicadas.join(', ')}`);
    r.avisos.forEach((a) => console.warn(`[migraciones] ${a}`));
  } catch (e) {
    console.error('[migraciones] no se pudieron aplicar al arrancar:', (e as Error).message);
  }
}

/** seg-claves: cifra las claves de Configuraciones que sigan legibles en la base. Si falla, se leen como antes. */
export async function protegerAlArrancar() {
  try {
    const { pgConfigurado } = await import('./lib/pg');
    if (!pgConfigurado()) return;
    const { protegerClaves } = await import('./modulos/configuracion/proteger');
    const n = await protegerClaves();
    if (n) console.log(`[claves] cifradas en la base: ${n}`);
  } catch (e) {
    console.error('[claves] no se pudieron cifrar al arrancar:', (e as Error).message);
  }
}

/** Auditoría de seguridad (1-ene-2027): sin DOSFA_CLAVE, los secretos de la verificación en dos pasos se guardan sin cifrar. */
export async function avisarClavesFaltantes() {
  const { env } = await import('./lib/env');
  if (process.env.NODE_ENV === 'production' && !env().DOSFA_CLAVE) console.warn('[claves] falta DOSFA_CLAVE en el servidor (docs/despliegue-smarterasp.md)');
}

/** fin-5c1: cada minuto revisa la cola de envío de e-CF a la DGII (pendientes, reintentos y TrackId por consultar). */
export function iniciarColaEcf() {
  const t = setInterval(() => {
    void (async () => {
      const { pgConfigurado } = await import('./lib/pg');
      if (!pgConfigurado()) return;
      const { procesarCola } = await import('./modulos/fiscal/ecf/envio');
      await procesarCola();
    })().catch((e: Error) => console.warn('[ecf] cola:', e.message));
  }, 60_000);
  t.unref?.();
}

/** res-1: el respaldo diario de la base (desde las 2 a. m.; si el servidor dormía, en cuanto despierte). */
export async function iniciarRespaldosDiarios() {
  const { iniciarRespaldos } = await import('./modulos/respaldos/programado');
  iniciarRespaldos();
}
