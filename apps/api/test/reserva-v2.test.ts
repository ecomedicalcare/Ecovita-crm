/** res-6 · POST de la reserva: leerReserva elige el esquema por `v: 2` y guardarV2 guarda datos y consentimientos. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LEGAL_VERSION } from '@ecovita/shared';

// Sin base: se reemplaza @/lib/pg. Datos ficticios.
const llamadas: { sql: string; p: Record<string, unknown> }[] = [];
let arsActiva: { id: number } | undefined = { id: 3 };
vi.mock('@/lib/pg', () => ({
  ej: vi.fn(async (sql: string, p: Record<string, unknown>) => void llamadas.push({ sql, p })),
  uno: vi.fn(async (sql: string, p: Record<string, unknown>) => (llamadas.push({ sql, p }), arsActiva)),
}));
vi.mock('@/lib/http', () => ({
  HttpError: class extends Error {
    constructor(
      public status: number,
      m: string,
      public codigo?: string,
    ) {
      super(m);
    }
  },
}));
const { leerReserva, guardarV2 } = await import('../src/modulos/agenda/web/reservaV2');

const v2 = {
  v: 2,
  para: 'mi',
  nombres: 'Ana María',
  apellidos: 'Pérez Ficticia',
  nacimiento: '1988-05-12',
  sexo: 'F',
  documento_tipo: 'cedula',
  documento: '00112345678',
  telefono: '(809) 555-0100',
  whatsapp: true,
  email: '',
  seguro: false,
  ars_id: 0,
  ars_afiliado: '',
  por_nombre: '',
  parentesco: '',
  mensaje: 'Nota ficticia',
  acepta_privacidad: true,
  recordatorios: false,
  fecha: '2026-12-15',
  hora: '09:00',
  item_id: 1,
  estudio: '',
};
const vieja = {
  nombre: 'Ana Ficticia',
  documento: '',
  email: 'ana@ejemplo.test',
  telefono: '8095550100',
  fecha: '2026-12-15',
  hora: '09:00',
  item_id: 1,
  estudio: '',
  mensaje: '',
};
const leidaV2 = (d: Record<string, unknown> = {}) => leerReserva({ ...v2, ...d }).v2!;

describe('res-6: leerReserva', () => {
  it('con v: 2 usa el esquema nuevo y lo lleva a la forma común', () => {
    const { r, v2: n } = leerReserva(v2);
    expect(n).not.toBeNull();
    expect(n!.telefono).toBe('8095550100');
    expect(r).toMatchObject({
      nombre: 'Ana María Pérez Ficticia',
      documento: '001-1234567-8',
      email: '',
      telefono: '8095550100',
      fecha: '2026-12-15',
      hora: '09:00',
      item_id: 1,
      mensaje: 'Nota ficticia',
    });
  });
  it('pasaporte en mayúsculas; sin documento queda vacío', () => {
    expect(leerReserva({ ...v2, documento_tipo: 'pasaporte', documento: 'rd12345' }).r.documento).toBe('RD12345');
    expect(
      leerReserva({ ...v2, para: 'otro', documento: '', por_nombre: 'Rosa Ficticia', parentesco: 'Madre' }).r.documento,
    ).toBe('');
  });
  it('sin v usa el esquema viejo y no hay datos v2', () => {
    const { r, v2: n } = leerReserva(vieja);
    expect(n).toBeNull();
    expect(r.nombre).toBe('Ana Ficticia');
  });
  it('un cuerpo v2 sin v cae en el esquema viejo y se rechaza (pide nombre y correo)', () => {
    const { v: _v, ...sinV } = v2;
    expect(() => leerReserva(sinV)).toThrow(/Errores en el formulario/);
  });
  it('v2 inválida: 422 con los mensajes de usted', () => {
    try {
      leerReserva({ ...v2, sexo: '', nombres: 'A' });
      expect.unreachable();
    } catch (e) {
      const x = e as { status: number; message: string; codigo: string };
      expect(x.status).toBe(422);
      expect(x.codigo).toBe('reserva');
      expect(x.message).toContain('Elija el sexo.');
      expect(x.message).toContain('Escriba los nombres (al menos 2 letras).');
    }
  });
});

describe('res-6: guardarV2', () => {
  beforeEach(() => {
    llamadas.length = 0;
    arsActiva = { id: 3 };
  });
  const consent = () => llamadas.filter((l) => l.sql.includes('cita_consentimientos'));
  const update = () => llamadas.find((l) => l.sql.includes('UPDATE agenda.citas'))!;

  it('inserta los dos consentimientos con su versión, IP y navegador recortado', async () => {
    await guardarV2({} as never, 41, leidaV2({ recordatorios: true }), '10.0.0.1', 'N'.repeat(400));
    const c = consent();
    expect(c.map((x) => [x.p.t, x.p.ok])).toEqual([
      ['privacidad', true],
      ['recordatorios_whatsapp', true],
    ]);
    for (const x of c) {
      expect(x.p).toMatchObject({ id: 41, ver: LEGAL_VERSION, ip: '10.0.0.1' });
      expect(String(x.p.ua)).toHaveLength(300);
      expect(x.sql).toContain('ON CONFLICT (cita_id, tipo) DO NOTHING');
    }
  });
  it('sin recordatorios guarda el consentimiento como no aceptado', async () => {
    await guardarV2({} as never, 41, leidaV2(), '', '');
    expect(consent()[1]!.p).toMatchObject({ t: 'recordatorios_whatsapp', ok: false });
  });
  it('para sí: guarda paciente y no guarda quién reserva ni ARS', async () => {
    await guardarV2({} as never, 41, leidaV2({ por_nombre: 'X Ficticia', parentesco: 'Madre' }), '', '');
    expect(llamadas.some((l) => l.sql.includes('finanzas.ars'))).toBe(false);
    expect(update().p).toMatchObject({
      id: 41,
      n: 'Ana María',
      a: 'Pérez Ficticia',
      fn: '1988-05-12',
      s: 'F',
      dt: 'cedula',
      w: true,
      para: 'mi',
      pn: null,
      pp: null,
      ars: null,
      af: null,
    });
  });
  it('para otro sin documento: guarda quién reserva y documento_tipo nulo', async () => {
    await guardarV2(
      {} as never,
      41,
      leidaV2({ para: 'otro', documento: '', por_nombre: 'Rosa Ficticia', parentesco: 'Madre' }),
      '',
      '',
    );
    expect(update().p).toMatchObject({ para: 'otro', pn: 'Rosa Ficticia', pp: 'Madre', dt: null });
  });
  it('con seguro: solo guarda una ARS activa y su afiliado', async () => {
    await guardarV2({} as never, 41, leidaV2({ seguro: true, ars_id: 3, ars_afiliado: 'AF-1' }), '', '');
    expect(update().p).toMatchObject({ ars: 3, af: 'AF-1' });
    llamadas.length = 0;
    arsActiva = undefined;
    await guardarV2({} as never, 41, leidaV2({ seguro: true, ars_id: 9, ars_afiliado: 'AF-1' }), '', '');
    expect(update().p).toMatchObject({ ars: null, af: null });
  });
});
