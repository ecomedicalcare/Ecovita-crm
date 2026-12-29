import { beforeEach, describe, expect, it, vi } from 'vitest';

// eco-19 (Carlos, 29-dic-2026: «al abrir usa una voz y luego otra, no usa la voz configurada»)
const g = vi.hoisted(() => ({ leerGratis: vi.fn(async () => true), rinde: vi.fn(() => true), leerEquipo: vi.fn(async () => true), cache: undefined as unknown, pedir: vi.fn() }));
vi.mock('../src/marco/eco/voz/gratis', () => ({ leerGratis: g.leerGratis, rinde: g.rinde, calentar: vi.fn(), olvidar: vi.fn(), puedeEnVivo: () => true }));
vi.mock('../src/marco/eco/voz/equipo', () => ({ leerEquipo: g.leerEquipo, callarEquipo: vi.fn(), vozLocal: () => ({ lang: 'es-ES' }) }));
vi.mock('../src/marco/eco/voz/audio', () => ({ desbloquear: vi.fn(), pararAudio: vi.fn(), sonar: vi.fn(async () => true) }));
vi.mock('../src/marco/eco/voz/medidor', () => ({ esperarVoz: vi.fn(), soltarVoz: vi.fn() }));
vi.mock('../src/marco/eco/voz/avance', () => ({ sinAvance: vi.fn() }));
vi.mock('../src/marco/eco/api', () => ({ bajarAudio: vi.fn() }));
vi.mock('../src/marco/eco/identidad', () => ({ CLAVE_IDENTIDAD: '/api/eco/identidad', pedirIdentidad: g.pedir }));
vi.mock('@/lib/consulta', () => ({ leerConsulta: () => g.cache, precargar: vi.fn() }));
vi.mock('@/kit', () => ({ toast: vi.fn() }));

const { leer } = await import('../src/marco/eco/voz');
const configurada = { nombre: 'Eco', motor: 'gratis', gratis: 'ef_dora', velocidad: 1, pronunciacion: [] };
const decir = () => new Promise<boolean>((r) => void leer({ texto: 'Hola' }, r));

describe('eco-19 · Eco habla siempre con la voz configurada', () => {
  beforeEach(() => { vi.clearAllMocks(); g.cache = undefined; g.pedir.mockResolvedValue(configurada); g.rinde.mockReturnValue(true); });

  it('si la configuración aún no llegó, la espera en vez de usar la voz de fábrica', async () => {
    expect(await decir()).toBe(true);
    expect(g.pedir).toHaveBeenCalledOnce();
    expect(g.leerGratis).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ voz: 'ef_dora' }));
  });

  it('en una computadora que puede hacer la voz, la espera y no pasa a la del equipo', async () => {
    g.cache = configurada;
    await decir();
    expect(g.leerGratis).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ unica: true }));
    expect(g.leerEquipo).not.toHaveBeenCalled();
  });

  it('en un equipo que no puede (celular), la voz del equipo sigue de respaldo', async () => {
    g.cache = configurada;
    g.rinde.mockReturnValue(false);
    g.leerGratis.mockResolvedValueOnce(false);
    await decir();
    expect(g.leerGratis).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ unica: false }));
    expect(g.leerEquipo).toHaveBeenCalledOnce();
  });
});
