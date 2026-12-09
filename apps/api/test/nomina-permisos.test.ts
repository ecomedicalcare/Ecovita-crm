/** Nómina (plan-nomina §0.1/§0.6): la plantilla del rol admin no da salarios ni honorarios; se asignan a mano. */
import { describe, expect, it, vi } from 'vitest';

// La plantilla no toca la base: se reemplazan los módulos de la API que no hacen falta para calcularla
vi.mock('@/lib/pg', () => ({ ej: vi.fn(), sel: vi.fn(), tx: vi.fn() }));
vi.mock('@/lib/auth/estado', () => ({ olvidarEstado: vi.fn() }));
import { normalizar, plantillaBase } from '../src/modulos/usuarios/permisos';

const NOMINA = ['puede_ver_nomina', 'puede_calcular_nomina', 'puede_aprobar_nomina', 'puede_pagar_nomina', 'puede_ver_honorarios', 'puede_gestionar_ponche'];

describe('permisos de Nómina en la plantilla del rol', () => {
  it.each(['admin', 'medico', 'recepcion'])('%s no los recibe solo', (rol) => {
    const v = normalizar(plantillaBase(rol));
    for (const p of NOMINA) expect(v[p] ?? 0).toBe(0);
  });
});
