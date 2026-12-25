import { describe, expect, it } from 'vitest';
import { TIPOS_CAMPO, cambiarTipo, campoDeTipo, campoSchema, idCampo, type TipoCampoPacs } from '../src/pacs/index.js';

describe('inf-3 · constructor de campos', () => {
  it('cada tipo nuevo es un campo válido', () => {
    for (const t of Object.keys(TIPOS_CAMPO) as TipoCampoPacs[]) expect(campoSchema.safeParse(campoDeTipo(t, 'x1')).success).toBe(true);
  });
  it('cambiar de tipo conserva id, etiqueta, ayuda y obligatorio', () => {
    const c = cambiarTipo({ ...campoDeTipo('texto', 'lob'), et: 'Lóbulo', ob: true, ay: 'En cm' }, 'numero');
    expect(c).toMatchObject({ id: 'lob', t: 'numero', et: 'Lóbulo', ob: true, ay: 'En cm', v: null });
    expect(campoSchema.safeParse(c).success).toBe(true);
  });
  it('el mismo tipo no cambia nada', () => {
    const c = campoDeTipo('lista', 'a');
    expect(cambiarTipo(c, 'lista')).toBe(c);
  });
  it('idCampo no repite', () => {
    expect(idCampo([])).toBe('c1');
    expect(idCampo(['c1', 'c2', 'c4'])).toBe('c3');
  });
});
