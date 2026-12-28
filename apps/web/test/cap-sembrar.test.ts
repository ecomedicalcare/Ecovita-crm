/** cap-2 (docs/plan-capacidad.md): una petición que llena varias claves (LAT-005) y cambios en el sitio (LAT-018). */
import { describe, expect, it } from 'vitest';
import { editarConsultas, leerConsulta, precargar, sembrar } from '../src/lib/consulta';

describe('sembrar', () => {
  it('pide una vez y deja cada parte en su clave', async () => {
    let n = 0;
    const pedido = async () => { n++; return { '/x/a': 1, '/x/b': 2 }; };
    expect(sembrar(['/x/a', '/x/b'], pedido)).toBe(true);
    await new Promise((r) => setTimeout(r, 0));
    expect(leerConsulta('/x/a')).toBe(1);
    expect(leerConsulta('/x/b')).toBe(2);
    // Ya están al día: no vuelve a pedir
    expect(sembrar(['/x/a', '/x/b'], pedido)).toBe(false);
    expect(n).toBe(1);
  });
  it('no pide si falta menos del mínimo de claves', () => {
    precargar('/y/a', async () => 'listo');
    expect(sembrar(['/y/a', '/y/b'], async () => ({}), 2)).toBe(false);
  });
  it('si falla, no deja la clave con error ni cargando para siempre', async () => {
    sembrar(['/z/a', '/z/b'], async () => { throw new Error('red'); });
    await new Promise((r) => setTimeout(r, 0));
    expect(leerConsulta('/z/a')).toBeUndefined();
  });
});

describe('editarConsultas', () => {
  it('cambia la fila en todas las claves del prefijo', async () => {
    sembrar(['/e/1', '/e/2'], async () => ({ '/e/1': { filas: [{ id: 1, v: 'a' }] }, '/e/2': { filas: [{ id: 2, v: 'b' }] } }));
    await new Promise((r) => setTimeout(r, 0));
    editarConsultas<{ filas: { id: number; v: string }[] }>('/e/', (d) => (d.filas.some((f) => f.id === 1) ? { filas: d.filas.map((f) => (f.id === 1 ? { ...f, v: 'z' } : f)) } : undefined));
    expect(leerConsulta('/e/1')).toEqual({ filas: [{ id: 1, v: 'z' }] });
    expect(leerConsulta('/e/2')).toEqual({ filas: [{ id: 2, v: 'b' }] });
  });
});
