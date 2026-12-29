import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contarNuevas, leerFechaNovedad, leerNovedades } from '../src/novedades';

// Novedades (Carlos, 29-dic-2026): docs/novedades.md es lo que lee la clínica; si una línea no sigue el formato, el CI falla
const MD = `# Novedades
> nota que se ignora
## En camino
- Mejora · Eco: misma voz siempre.

## 2-ene-2027
- Nuevo · Agenda: algo nuevo
  que sigue en otra línea.
- Arreglo · Caja: algo arreglado.

## 29-dic-2026
- Mejora · Todo Ecognia: más rápido.
`;

describe('leerNovedades', () => {
  it('lee días, tipos, dónde, líneas que continúan y «En camino»', () => {
    const r = leerNovedades(MD);
    expect(r.errores).toEqual([]);
    expect(r.dias.map((d) => d.fecha)).toEqual(['2027-01-02', '2026-12-29']);
    expect(r.dias[0]!.items[0]).toEqual({ tipo: 'nuevo', donde: 'Agenda', texto: 'algo nuevo que sigue en otra línea.' });
    expect(r.dias[0]!.items[1]!.tipo).toBe('arreglo');
    expect(r.enCamino).toEqual([{ tipo: 'mejora', donde: 'Eco', texto: 'misma voz siempre.' }]);
  });
  it('señala lo que no sigue el formato', () => {
    const r = leerNovedades('## 30-feb\n- Nuevo: sin dónde\n## 1-ene-2027\n- Algo suelto');
    expect(r.errores).toHaveLength(3);
  });
  it('convierte la fecha del título', () => {
    expect(leerFechaNovedad('9-dic-2026')).toEqual({ fecha: '2026-12-09', titulo: '9 de diciembre de 2026' });
    expect(leerFechaNovedad('13–16-dic-2026')).toBeNull();
  });
});

describe('contarNuevas', () => {
  const { dias } = leerNovedades(MD);
  it('cuenta lo publicado después de lo visto', () => {
    expect(contarNuevas(dias, '2026-12-29')).toBe(2);
    expect(contarNuevas(dias, '2027-01-02')).toBe(0);
  });
  it('quien nunca entró ve como nuevo solo el último día', () => expect(contarNuevas(dias, null)).toBe(2));
});

describe('docs/novedades.md', () => {
  const r = leerNovedades(readFileSync(new URL('../../../docs/novedades.md', import.meta.url), 'utf8'));
  it('sigue el formato en todas sus líneas', () => expect(r.errores).toEqual([]));
  it('tiene días sin repetir y ninguno vacío', () => {
    expect(new Set(r.dias.map((d) => d.fecha)).size).toBe(r.dias.length);
    for (const d of r.dias) expect(d.items.length, d.titulo).toBeGreaterThan(0);
  });
  it('no deja códigos internos a la vista (rondas, PR, migraciones)', () => {
    const textos = [...r.enCamino, ...r.dias.flatMap((d) => d.items)].map((i) => i.texto).join('\n');
    expect(textos).not.toMatch(/#\d{2,}|\bmigraci[oó]n \d+|\((?:[a-z]+-)+[a-z0-9]+\)/i);
  });
});
