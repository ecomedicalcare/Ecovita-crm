/** Al arrancar la API (solo en Node, nunca en el runtime edge): migraciones pendientes de sql/pg/ y la cola del e-CF (instrumentation-node.ts). */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { aplicarAlArrancar, iniciarColaEcf } = await import('./instrumentation-node');
    await aplicarAlArrancar();
    iniciarColaEcf();
  }
}
