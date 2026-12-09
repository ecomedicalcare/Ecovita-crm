// A1 (docs/plan-pruebas.md): pruebas unitarias de los cálculos (dinero, caja, ITBIS, NCF). Corren en el check «revisar».
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // En el CI `shared` no está compilado cuando corren las pruebas: se lee su código fuente (nom-0, 9-dic-2026)
  resolve: { alias: { '@ecovita/shared': fileURLToPath(new URL('./packages/shared/src/index.ts', import.meta.url)) } },
  test: { include: ['packages/*/test/**/*.test.ts', 'apps/*/test/**/*.test.ts'], environment: 'node' },
});
