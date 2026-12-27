/** Al arrancar la API (solo en Node, nunca en el runtime edge): migraciones pendientes de sql/pg/, las claves cifradas, la cola del e-CF y el respaldo diario (instrumentation-node.ts). */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { aplicarAlArrancar, protegerAlArrancar, iniciarColaEcf, iniciarRespaldosDiarios } = await import('./instrumentation-node');
    await aplicarAlArrancar();
    await protegerAlArrancar();
    iniciarColaEcf();
    await iniciarRespaldosDiarios();
  }
}
