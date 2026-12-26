/** eco-13 · De lo que se dijo a la cita: separar el estudio de la persona, leer lo que contesta a una pregunta y los nombres. */
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, msg: string) { super(msg); } } }));
vi.mock('@/lib/pg', () => ({ sel: vi.fn(async () => []), uno: vi.fn(async () => null), ej: vi.fn(), tx: vi.fn() }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgNum: vi.fn(async () => 30), cfgBool: vi.fn(async () => false) }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));
vi.mock('../src/modulos/agenda/guardar', () => ({ guardarCita: vi.fn(), moverCita: vi.fn(), eliminarCita: vi.fn() }));
vi.mock('../src/modulos/agenda/escribir', () => ({ cambiarEstado: vi.fn() }));
const { losQueCasan, repartir } = await import('../src/modulos/eco/acciones-crear');
const { completar } = await import('../src/modulos/eco/completar');
const { leerNumeros, separarNombre } = await import('../src/modulos/eco/ordenes-citas');

const ITEMS = ['Consulta general', 'Sonografía abdominal', 'Sonografía pélvica', 'Radiografía de tórax', 'Mapeo vascular de cuello'].map((nombre, id) => ({ id: id + 1, nombre }));
describe('qué es del estudio y qué de la persona', () => {
  it.each([
    ['una sonografía a Juan Pérez', 'sonografia', 'Juan Pérez'],
    ['para Juan de la Cruz de sonografía abdominal', 'sonografia abdominal', 'Juan de la Cruz'],
    ['a Rosa Pérez para radiografía de torax', 'radiografia torax', 'Rosa Pérez'],
    ['para Yokasta Jiménez', '', 'Yokasta Jiménez'],
    ['un mapeo de cuello a María del Carmen Díaz', 'mapeo cuello', 'María del Carmen Díaz'],
    ['sonografía pélvica', 'sonografia pelvica', ''],
  ])('%s', (t, estudio, persona) => { expect(repartir(t, ITEMS)).toEqual({ estudio, persona }); });
  it('el estudio exacto gana; si hay varios, salen todos; con una letra de menos también', () => {
    expect(losQueCasan(ITEMS, 'sonografia abdominal').map((i) => i.id)).toEqual([2]);
    expect(losQueCasan(ITEMS, 'sonografia').map((i) => i.id)).toEqual([2, 3]);
    expect(losQueCasan(ITEMS, 'radiografa de torax').map((i) => i.id)).toEqual([4]);
    expect(losQueCasan(ITEMS, 'resonancia')).toEqual([]);
  });
});

describe('lo que contesta a una pregunta de Eco', () => {
  const Q = {} as never, AHORA = '2026-12-22 14:00:00', MUEVE = { que: 'cita_mover', id: 5, fecha: null, hora: null } as const, NUEVO = { que: 'paciente_crear', nombre: 'Rosa', apellido: '', telefono: '', cedula: '', sexo: null } as const;
  const dice = (p: Parameters<typeof completar>[1], t: string, falta = true) => completar(Q, p, t, AHORA, falta);
  it.each([['el jueves a las 3', '2026-12-24', '15:00'], ['para mañana', '2026-12-23', null], ['A las 10.', null, '10:00'], ['mejor a las 4', null, '16:00'], ['las 9:30', null, '09:30'], ['al viernes', '2026-12-25', null]])('«%s» completa la fecha', async (t, fecha, hora) => {
    expect(await dice(MUEVE, t, false)).toEqual({ ...MUEVE, fecha, hora });
  });
  it('los datos del paciente, uno a uno', async () => {
    expect(await dice(NUEVO, 'Pérez Díaz')).toMatchObject({ nombre: 'Rosa', apellido: 'Pérez Díaz' });
    expect(await dice({ ...NUEVO, apellido: 'Pérez' }, 'es el 8.09, 5.5.5, 1.2.3.4')).toMatchObject({ telefono: '809-555-1234' });
    expect(await dice({ ...NUEVO, apellido: 'Pérez', telefono: '809-555-1234' }, 'mujer')).toMatchObject({ sexo: 'F' });
  });
  it('una pregunta o algo que no completa nada no se toma por respuesta', async () => {
    for (const t of ['¿cuántas citas hay?', 'cómo anulo una factura', 'citas de hoy', 'gracias']) expect(await dice(MUEVE, t), t).toBeNull();
    expect(await dice(NUEVO, 'Pérez', false)).toBeNull();
  });
});

describe('nombres y números', () => {
  it.each([['juan pérez', 'Juan', 'Pérez'], ['Ana María Pérez', 'Ana María', 'Pérez'], ['Rosa Pérez Díaz', 'Rosa', 'Pérez Díaz'], ['Juan Carlos Pérez Díaz', 'Juan Carlos', 'Pérez Díaz'], ['Pedro de la Cruz', 'Pedro', 'de la Cruz'], ['Rosa', 'Rosa', '']])('%s', (t, nombre, apellido) => { expect(separarNombre(t)).toEqual({ nombre, apellido }); });
  it('distingue el teléfono de la cédula', () => {
    expect(leerNumeros('teléfono 1 829-555-1234 y cédula 402-1234567-8')).toMatchObject({ telefono: '829-555-1234', cedula: '402-1234567-8' });
    expect(leerNumeros('tiene 35 años')).toMatchObject({ telefono: '', cedula: '' });
  });
});
