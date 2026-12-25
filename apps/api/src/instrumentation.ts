/** Al arrancar la API (solo en Node, nunca en el runtime edge): migraciones pendientes de sql/pg/, la cola del e-CF y el respaldo diario (instrumentation-node.ts). */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { aplicarAlArrancar, iniciarColaEcf, iniciarRespaldosDiarios } = await import('./instrumentation-node');
    await aplicarAlArrancar();
    iniciarColaEcf();
    await iniciarRespaldosDiarios();
  }
}
