// ESLint solo para los candados del plan CSS propio (docs/plan-css-propio.md §6, R3 y R4). No revisa el estilo del
// código: eso sigue en manos de TypeScript. Se corre con `npm run lint-css` (parte de `npm run verificar`).
import tseslint from 'typescript-eslint';
import tailwind from 'eslint-plugin-better-tailwindcss';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import { getDefaultSelectors } from 'eslint-plugin-better-tailwindcss/defaults';

const ajustes = { 'better-tailwindcss': { entryPoint: 'apps/web/src/index.css' } };
// R3: sin valores inventados (`bg-[#…]`, `p-[13px]`). Si falta un valor, se agrega a los tokens con una razón.
const sinArbitrarios = [
  'error',
  {
    restrict: [
      // Valor inventado al final de la clase: `bg-[#fff]`, `p-[13px]`, `text-[0.8rem]/5`. Las variantes como
      // `data-[state=open]:` o `[&_svg]:` sí se permiten: no inventan valores, eligen a qué elemento aplicar.
      { pattern: '^.*-\\[[^\\]]+\\](/[\\w.]+)?$', message: 'R3: sin valores arbitrarios; agrega el valor a estilos/tokens.css' },
      // Propiedad arbitraria: `[--x:1]`, `[mask:…]`.
      { pattern: '^(.*:)?\\[[^\\]]+\\]$', message: 'R3: sin propiedades arbitrarias' },
      // Variable fuera de los tokens: `p-(--algo)`. Solo se aceptan las que publica Radix en tiempo de ejecución.
      { pattern: '^.*-\\((?!--radix-)[^)]+\\)$', message: 'R3: usa un token, no una variable suelta' },
    ],
  },
];

export default [
  { ignores: ['**/dist/**', '**/node_modules/**', '**/.next/**'] },
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    // react-hooks, @typescript-eslint y jsx-a11y solo se registran para que los comentarios `eslint-disable` que ya hay en el código sean válidos.
    plugins: {
      'better-tailwindcss': tailwind,
      'react-hooks': reactHooks,
      '@typescript-eslint': tseslint.plugin,
      'jsx-a11y': jsxA11y,
    },
    settings: ajustes,
    rules: {},
  },
  // Lo nuevo (components/ y cn): solo clases que existan en nuestros tokens, sin arbitrarios ni duplicadas.
  {
    files: ['apps/web/src/components/**/*.{ts,tsx}', 'apps/web/src/lib/utils.ts'],
    rules: {
      'better-tailwindcss/no-unknown-classes': 'error',
      'better-tailwindcss/no-restricted-classes': sinArbitrarios,
      'better-tailwindcss/no-duplicate-classes': 'error',
      'better-tailwindcss/no-conflicting-classes': 'error',
    },
  },
  // Los módulos todavía usan las clases del kit viejo (ck-*): solo se prohíben los valores arbitrarios.
  {
    files: ['apps/web/src/modulos/**/*.{ts,tsx}'],
    rules: { 'better-tailwindcss/no-restricted-classes': sinArbitrarios },
  },
  // Módulos ya pasados a Tailwind (fase C): toda clase debe existir. Se ignoran las piezas del kit viejo (ck-*, crm-*,
  // eco-*, is-*). En clases.ts también se revisan las constantes en MAYÚSCULAS (ahí solo hay clases).
  {
    files: ['apps/web/src/modulos/inicio/**/*.{ts,tsx}', 'apps/web/src/modulos/usuarios/ModalPanel.tsx', 'apps/web/src/modulos/pacientes/**/*.{ts,tsx}',
      'apps/web/src/modulos/historia/**/*.{ts,tsx}', 'apps/web/src/modulos/medicos/**/*.{ts,tsx}', 'apps/web/src/modulos/ventas/**/*.{ts,tsx}',
      'apps/web/src/modulos/pos/**/*.{ts,tsx}', 'apps/web/src/modulos/inventario/**/*.{ts,tsx}', 'apps/web/src/modulos/items/**/*.{ts,tsx}',
      'apps/web/src/kit/graficas/**/*.{ts,tsx}', 'apps/web/src/kit/{Bandera,EstadoCarga,PulsoDinero,piezas-datos,piezas-interaccion,piezas-movimiento,piezas-accion}.tsx', 'apps/web/src/kit/piezas-accion-clases.ts'],
    rules: { 'better-tailwindcss/no-unknown-classes': ['error', { ignore: ['^ck-', '^crm-', '^eco-', '^is-'] }] },
  },
  {
    files: ['apps/web/src/modulos/inicio/clases.ts', 'apps/web/src/modulos/pacientes/clases.ts', 'apps/web/src/modulos/historia/clases.ts',
      'apps/web/src/modulos/medicos/clases.ts', 'apps/web/src/modulos/ventas/**/clases.ts', 'apps/web/src/modulos/pos/piezas.tsx',
      'apps/web/src/modulos/inventario/**/clases.ts', 'apps/web/src/modulos/items/**/clases.ts', 'apps/web/src/kit/graficas/clases.ts', 'apps/web/src/kit/piezas-accion-clases.ts'],
    settings: {
      'better-tailwindcss': {
        ...ajustes['better-tailwindcss'],
        selectors: [...getDefaultSelectors(), { kind: 'variable', name: '^[A-Z][A-Z0-9_]*$', match: [{ type: 'strings' }] }],
      },
    },
  },
];
