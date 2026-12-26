/** eco-6 · Entender una orden: qué, para cuándo, y no confundirla con una pregunta. */
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/pg', () => ({ uno: vi.fn(), sel: vi.fn(async () => []), ej: vi.fn(), tx: vi.fn(), num: vi.fn() }));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error {} }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgNum: vi.fn(), cfgTexto: vi.fn(), cfg: vi.fn(), cfgBool: vi.fn() }));
vi.mock('../src/modulos/eco/semana', () => ({ semana: vi.fn() }));
vi.mock('../src/modulos/eco/datos-finanzas', () => Object.fromEntries(['comprobantes', 'disponible', 'estadoEcf', 'ganancia', 'gastado', 'itbisDe', 'porPagar', 'cobrado', 'facturado', 'porCobrar'].map((k) => [k, vi.fn()])));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));
const { leerOrden } = await import('../src/modulos/eco/ordenes');
const { TEMAS } = await import('../src/modulos/eco/guia');
// Martes 22 de diciembre de 2026, 2:00 p. m.
const AHORA = '2026-12-22 14:00:00', lee = (t: string) => leerOrden(t, AHORA);

describe('crear una tarea', () => {
  it.each([
    ['recuérdame llamar al laboratorio mañana a las 9', 'Llamar al laboratorio', '2026-12-23', '09:00'],
    ['Eco, recuérdame mañana a las 9:30 que hay que pedir guantes', 'Hay que pedir guantes', '2026-12-23', '09:30'],
    ['crea una tarea para el viernes: comprar tóner HP 85A', 'Comprar tóner HP 85A', '2026-12-25', null],
    ['créame una tarea para revisar el inventario el lunes a las 3 de la tarde', 'Revisar el inventario', '2026-12-28', '15:00'],
    ['por favor anótame una tarea: pagar la luz el 28 de diciembre', 'Pagar la luz', '2026-12-28', null],
    ['¿puedes recordarme enviar el informe a las 4?', 'Enviar el informe', null, '16:00'],
    ['recuérdame pedir 3 cajas de guantes', 'Pedir 3 cajas de guantes', null, null],
    ['recuérdame llamar a las 3 pacientes de ayer', 'Llamar a las 3 pacientes de ayer', null, null],
    ['recuérdame a las 9 llamar a Díaz', 'Llamar a Díaz', null, '09:00'],
    ['recuérdame en 3 días revisar el equipo', 'Revisar el equipo', '2026-12-25', null],
    ['recuérdame en media hora sacar las muestras', 'Sacar las muestras', '2026-12-22', '14:30'],
    ['recuérdame mañana por la mañana abrir temprano', 'Abrir temprano', '2026-12-23', null],
    ['agrega un pendiente comprar café 30/12', 'Comprar café', '2026-12-30', null],
    ['recuérdame reunión al mediodía el lunes que viene', 'Reunión', '2026-12-28', '12:00'],
    ['recuérdame cerrar la caja a las 5 y media pm', 'Cerrar la caja', null, '17:30'],
  ])('%s', (t, titulo, fecha, hora) => { expect(lee(t)).toMatchObject({ que: 'tarea_crear', resto: titulo, fecha, hora, vaga: false }); });
  it('una fecha que no es un día se pregunta', () => { expect(lee('recuérdame pagar la nómina la semana que viene')).toMatchObject({ que: 'tarea_crear', fecha: null, vaga: true }); });
  it('una fecha pasada se lee, para poder decir que ya pasó', () => { expect(lee('recuérdame llamar ayer')).toMatchObject({ fecha: '2026-12-21' }); });
});

describe('las demás', () => {
  it.each([
    ['marca como hecha la tarea de los guantes', { que: 'tarea_hecha', resto: 'de los guantes' }],
    ['marca la tarea del laboratorio como hecha', { que: 'tarea_hecha', resto: 'del laboratorio' }],
    ['ya hice la tarea del tóner', { que: 'tarea_hecha', resto: 'del toner' }],
    ['pasa la tarea de los guantes para el lunes', { que: 'tarea_mover', resto: 'de los guantes', fecha: '2026-12-28', hora: null }],
    ['mueve la tarea del laboratorio a las 4 pm', { que: 'tarea_mover', resto: 'del laboratorio', fecha: null, hora: '16:00' }],
    ['confirma la cita de las 10', { que: 'cita_confirmar', proxima: false, hora: '10:00', sinTurno: true, resto: '' }],
    ['confirma la cita de mañana a las 10:30 am', { que: 'cita_confirmar', fecha: '2026-12-23', hora: '10:30', sinTurno: false }],
    ['confírmame la próxima cita', { que: 'cita_confirmar', proxima: true, hora: null }],
    ['llegó el paciente de las 10', { que: 'cita_llegada', hora: '10:00' }],
    ['marca la llegada de la cita de las 3', { que: 'cita_llegada', hora: '15:00', sinTurno: true }],
  ])('%s', (t, o) => { expect(lee(t)).toMatchObject(o); });
});

describe('no son órdenes', () => {
  it.each(['cómo creo una tarea', 'crear una tarea', 'nueva tarea', 'crea una tarea', 'recuérdame cuántas citas hay mañana', 'recuérdame qué citas hay', 'recuérdame cómo se anula una factura', 'confirmar una cita', 'se puede confirmar una cita', 'cuantas citas hay hoy', 'anota al paciente en la lista de espera', 'cancela la cita de las 10', 'cobra la factura', 'cierra la caja', 'llegó un correo raro'])('%s', (t) => { expect(lee(t)).toBeNull(); });
  it('ninguna frase de la guía se toma por una orden', () => { expect(TEMAS.flatMap((t) => t.frases).filter((f) => lee(f))).toEqual([]); });
});
