import { describe, expect, it, vi } from 'vitest';

/** Arreglos pequeños del Nivel 4 de la auditoría de seguridad (1-ene-2027). */
const m = vi.hoisted(() => ({ permitir: vi.fn(async (_k: string, _max: number, _s: number) => true) }));
vi.mock('../src/lib/limites', () => ({ permitir: m.permitir }));
import { topeEnvios } from '../src/lib/tope-envios';
import { pedirTapado, tapador } from '../src/modulos/pacs/ia/tapar';

const ANA = { nombres: ['Clara María', 'De los Santos'], documentos: ['001-1234567-8', 'PA 99812'] };
const r0 = { tokens: 1, entrada: 1, salida: 0 };

describe('lo que va a la IA de informes', () => {
  it('no lleva nombre, documento, teléfono ni fecha, y vuelven a su sitio en la respuesta', async () => {
    let visto = '';
    const original = 'Paciente Clara SANTOS, cédula 001-1234567-8, pasaporte PA 99812, tel. 809-555-0100, control del 12/03/2026.';
    const r = await pedirTapado(ANA, { system: 'Redacta.', turnos: [{ rol: 'user', texto: original }] }, async (x) => {
      visto = `${x.system} ${x.turnos[0]!.texto}`;
      return { ...r0, texto: x.turnos[0]!.texto };
    });
    for (const dato of ['Clara', 'SANTOS', '1234567', '99812', '555-0100', '12/03/2026']) expect(visto).not.toContain(dato);
    expect(r.texto).toBe(original);
  });
  it('deja la descripción médica como está', async () => {
    const t = 'Los riñones se ven con imagen clara; quiste de 12 x 9 mm, T1-L2, relación 3-5.';
    let sis = '';
    const r = await pedirTapado(ANA, { system: 'S', turnos: [{ rol: 'user', texto: t }] }, async (x) => { sis = x.system; return { ...r0, texto: x.turnos[0]!.texto }; });
    expect(r.texto).toBe(t);
    expect(tapador(ANA).tapar(t)).toBe(t);
    expect(sis).toBe('S');
  });
  it('sin datos del paciente no falla', () => expect(tapador({ nombres: ['', ''], documentos: ['', ''] }).tapar('Hígado normal.')).toBe('Hígado normal.'));
});

describe('tope de envíos por hora', () => {
  it('cuenta por persona y por módulo, y avisa al llegar', async () => {
    await topeEnvios(7, 'docmed');
    expect(m.permitir).toHaveBeenCalledWith('envio_docmed:7', 60, 3600);
    m.permitir.mockResolvedValueOnce(false);
    await expect(topeEnvios(7, 'pacs')).rejects.toMatchObject({ status: 429 });
  });
});
