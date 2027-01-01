import { describe, expect, it, vi } from 'vitest';

/** Arreglos pequeños del Nivel 4 de la auditoría de seguridad (1-ene-2027). */
const m = vi.hoisted(() => ({ permitir: vi.fn(async (_k: string, _max: number, _s: number) => true) }));
vi.mock('../src/lib/limites', () => ({ permitir: m.permitir }));
import { topeEnvios } from '../src/lib/tope-envios';
vi.mock('@/lib/pg', () => ({ sel: async () => [], uno: async () => null, ej: async () => 1 }));
import { taparClinico } from '../src/modulos/ia/tapar-clinico';

const ANA = { nombre: 'Clara María', apellido: 'De los Santos', cedula: '001-1234567-8', pasaporte: 'PA 99812' };

describe('lo que va a la IA de informes', () => {
  it('no lleva nombre, documento, teléfono ni fecha, y vuelven a su sitio en la respuesta', async () => {
    const original = 'Paciente Clara SANTOS, cédula 001-1234567-8, pasaporte PA 99812, tel. 809-555-0100, control del 12/03/2026 y del 2026-04-01.';
    const r = await taparClinico([original], [], ANA), visto = r.propios[0]!;
    for (const dato of ['Clara', 'SANTOS', '1234567', '99812', '555-0100', '12/03/2026', '2026-04-01']) expect(visto).not.toContain(dato);
    expect(r.devolver(visto)).toBe(original);
  });
  it('deja la descripción médica como está', async () => {
    const t = 'Los riñones se ven con imagen clara; quiste de 12 x 9 mm, T1-L2, relación 3-5.';
    expect((await taparClinico([t], [], ANA)).propios[0]).toBe(t);
  });
  it('sin datos del paciente no falla', async () => expect((await taparClinico(['Hígado normal.'], [], { nombre: '', apellido: '', cedula: '', pasaporte: '' })).propios[0]).toBe('Hígado normal.'));
});

describe('tope de envíos por hora', () => {
  it('cuenta por persona y por módulo, y avisa al llegar', async () => {
    await topeEnvios(7, 'docmed');
    expect(m.permitir).toHaveBeenCalledWith('envio_docmed:7', 60, 3600);
    m.permitir.mockResolvedValueOnce(false);
    await expect(topeEnvios(7, 'pacs')).rejects.toMatchObject({ status: 429 });
  });
});
