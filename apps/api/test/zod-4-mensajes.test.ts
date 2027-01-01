/** Los mensajes por defecto de Zod 4 salen en inglés: `validar` de Nómina los pasa a español (CON-010). */
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string) { super(m); } } }));

import { validar } from '../src/modulos/nomina/comun';

const e = z.object({ nombre: z.string().max(3), tipo: z.enum(['a', 'b']).default('a'), n: z.number().min(1).default(1), id: z.number().min(1, 'Elige uno.').default(1) }).strict();
const msg = (x: unknown) => { try { validar(e, x); return ''; } catch (r) { return (r as Error).message; } };

describe('validar', () => {
  it('nunca enseña un mensaje en inglés', () => {
    expect(msg({})).toBe('Este campo es obligatorio.');
    expect(msg({ nombre: 'x', tipo: 'c' })).toBe('Elige una opción válida: a, b.');
    for (const x of [{ nombre: 5 }, { nombre: 'largo' }, { nombre: 'x', n: 0 }, { nombre: 'x', otro: 1 }]) expect(msg(x)).toBe('Revisa este dato: no tiene el formato esperado.');
  });
  it('respeta el mensaje propio del esquema', () => expect(msg({ nombre: 'x', id: 0 })).toBe('Elige uno.'));
});
