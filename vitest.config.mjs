// A1 (docs/plan-pruebas.md): pruebas unitarias de los cálculos (dinero, caja, ITBIS, NCF). Corren en el check «revisar».
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['packages/*/test/**/*.test.ts', 'apps/*/test/**/*.test.ts'], environment: 'node' },
});
