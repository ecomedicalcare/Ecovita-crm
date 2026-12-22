import { describe, expect, it } from 'vitest';
import { aplicarCambioIa, diffTexto, hayCambios } from '../src/pacs';

describe('ia-inf-2 · Ver cambios', () => {
  it('marca lo agregado y lo quitado palabra por palabra', () => {
    const d = diffTexto('Tiroides de tamaño normal y ecogenicidad homogénea.', 'Tiroides de tamaño aumentado y ecogenicidad heterogénea.');
    expect(d.filter((t) => t.t === '-').map((t) => t.v.trim())).toEqual(['normal', 'homogénea.']);
    expect(d.filter((t) => t.t === '+').map((t) => t.v.trim())).toEqual(['aumentado', 'heterogénea.']);
    expect(d.filter((t) => t.t !== '-').map((t) => t.v).join('')).toBe('Tiroides de tamaño aumentado y ecogenicidad heterogénea.');
  });
  it('sin texto previo todo es agregado; iguales no hay cambios', () => {
    expect(diffTexto('', 'Nuevo texto')).toEqual([{ t: '+', v: 'Nuevo texto' }]);
    expect(hayCambios(diffTexto('Igual.', 'Igual.'))).toBe(false);
  });
  it('con textos largos compara por oraciones', () => {
    const largo = Array.from({ length: 1600 }, (_, i) => `p${i}`).join(' ') + '.';
    const d = diffTexto(largo, `${largo} Otra oración.`);
    expect(d.filter((t) => t.t === '+').map((t) => t.v.trim())).toEqual(['Otra oración.']);
  });
});

describe('ia-inf-2 · aplicar una corrección de Revisar', () => {
  it('reemplaza el texto exacto y respeta el HTML', () => {
    expect(aplicarCambioIa('<p>Lóbulo izquierdo &amp; istmo normales.</p>', 'izquierdo & istmo', 'derecho & istmo')).toBe('<p>Lóbulo derecho &amp; istmo normales.</p>');
  });
  it('no toca atributos ni texto que no está', () => {
    expect(aplicarCambioIa('<p class="normal">Texto</p>', 'normal', 'x')).toBeNull();
    expect(aplicarCambioIa('<p>Texto</p>', 'otro', 'x')).toBeNull();
  });
});
