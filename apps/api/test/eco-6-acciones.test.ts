/** eco-6 · Eco propone y espera: nada se hace sin «Sí, hazlo», cada acción pide su permiso y todo se deshace. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

type F = Record<string, unknown>;
const m = vi.hoisted(() => ({ tareas: [] as Record<string, unknown>[], citas: [] as Record<string, unknown>[], hechas: [] as unknown[][], repetida: null as unknown }));
const anota = vi.hoisted(() => (k: string, r: unknown = {}) => async (_q: unknown, i: unknown) => { m.hechas.push([k, i]); return r; });
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, msg: string, public codigo?: string) { super(msg); } } }));
vi.mock('@/lib/pg', () => ({
  sel: vi.fn(async (s: string) => (s.includes('agenda.tareas') ? m.tareas : s.includes('agenda.citas') ? m.citas.filter((c) => !s.includes("c.estado = 'pendiente'") || c.estado === 'pendiente') : [])),
  uno: vi.fn(async (s: string, p: F) => (s.includes('creado_por = :u') ? m.repetida : s.includes('agenda.tareas') ? m.tareas.find((t) => t.id === p.id) ?? null : s.includes('agenda.citas') ? m.citas.find((c) => c.id === p.id) ?? null : { id: 1 })),
  ej: vi.fn(async () => 1), tx: vi.fn(),
}));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));
vi.mock('../src/modulos/agenda/escribir', () => ({ cambiarEstado: anota('estado'), flujo: anota('flujo', { turno: 'T-03' }) }));
vi.mock('../src/modulos/agenda/guardar', () => ({ guardarCita: vi.fn(), moverCita: vi.fn(), eliminarCita: vi.fn() }));
vi.mock('../src/modulos/pacientes/guardar', () => ({ crearPaciente: vi.fn() }));
vi.mock('../src/modulos/tareas/escribir', () => ({ guardar: anota('guardar', { tarea: { id: 90 } }), completar: anota('completar', { siguiente: null }), mover: anota('mover'), eliminar: anota('eliminar') }));

vi.useFakeTimers({ now: new Date('2026-12-22T18:00:00Z') }); // martes 22, 2:00 p. m. en la clínica
const { hacer, ordenar, elegida } = await import('../src/modulos/eco/acciones');
const { leerOrden } = await import('../src/modulos/eco/ordenes');
const TODO = ['puede_ver_tareas', 'puede_eco_tareas', 'puede_ver_citas', 'puede_cambiar_estado', 'puede_eco_agenda'];
const q = (permisos = TODO) => ({ uid: 7, claims: { rol: 'usuario', permisos } }) as never, P = {} as never;
const pide = async (t: string, permisos = TODO) => (await ordenar(q(permisos), leerOrden(t, '2026-12-22 14:00:00')!)).cuerpo;
const tarea = (id: number, titulo: string, x: F = {}) => ({ id, titulo, fecha_txt: '2026-12-22', hora_txt: null, creado_por: 7, completada: false, ...x });
const cita = (id: number, hora: string, nombre: string, x: F = {}) => ({ id, hora, nombre, dia: '2026-12-22', estudio: null, estado: 'pendiente', llego: false, medico: '', ...x });
beforeEach(() => { Object.assign(m, { hechas: [], repetida: null, tareas: [tarea(1, 'Pedir guantes de látex'), tarea(2, 'Llamar al laboratorio Alfa'), tarea(3, 'Llamar al laboratorio Beta')], citas: [cita(10, '10:00', 'Ana Ficticia'), cita(11, '15:00', 'Luis Prueba'), cita(12, '15:30', 'Eva Muestra')] }); });

describe('proponer no hace nada', () => {
  it('una tarea nueva: título, día y hora a la vista', async () => {
    expect(await pide('recuérdame llamar al contador mañana a las 9')).toMatchObject({ titulo: '¿Lo hago?', propuesta: { pedido: { que: 'tarea_crear', titulo: 'Llamar al contador', fecha: '2026-12-23', hora: '09:00' }, filas: [{ valor: 'Llamar al contador' }, { valor: 'Mañana, miércoles 23/12, 9:00 a. m.' }] } });
    expect(m.hechas).toEqual([]);
  });
  it('sin día y con una hora que ya pasó, es para mañana; una fecha pasada se vuelve a preguntar', async () => {
    expect((await pide('recuérdame a las 9 llamar al contador')).propuesta?.pedido).toMatchObject({ fecha: '2026-12-23' });
    expect((await pide('recuérdame llamar al contador')).propuesta?.pedido).toMatchObject({ fecha: '2026-12-22', hora: null });
    for (const t of ['recuérdame llamar ayer', 'recuérdame hoy a las 9 am llamar', 'recuérdame llamar la semana que viene']) expect((await pide(t)).propuesta, t).toBeUndefined();
  });
  it('encuentra la tarea por sus palabras, pregunta si hay varias y no inventa', async () => {
    expect((await pide('marca como hecha la tarea de los guantes')).propuesta?.pedido).toEqual({ que: 'tarea_hecha', id: 1 });
    expect((await pide('ya hice la tarea del laboratorio')).elegir?.map((x) => x.pedido)).toEqual([{ que: 'tarea_hecha', id: 2 }, { que: 'tarea_hecha', id: 3 }]);
    expect((await pide('ya hice la tarea del laboratorio beta')).propuesta?.pedido).toEqual({ que: 'tarea_hecha', id: 3 });
    expect((await pide('completa la tarea del carro'))).toMatchObject({ texto: 'No encontré una tarea pendiente tuya con esas palabras.' });
    expect((await pide('pasa la tarea de los guantes para el lunes')).propuesta?.pedido).toEqual({ que: 'tarea_mover', id: 1, fecha: '2026-12-28', hora: null });
  });
  it('la cita, por su hora: en punto antes que y media; si hay varias, pregunta', async () => {
    expect((await pide('confirma la cita de las 3')).propuesta?.pedido).toEqual({ que: 'cita_confirmar', id: 11 });
    expect((await pide('confirma la cita de las 3 y media')).propuesta?.pedido).toEqual({ que: 'cita_confirmar', id: 12 });
    expect((await pide('confirma la próxima cita')).propuesta?.pedido).toEqual({ que: 'cita_confirmar', id: 11 });
    expect((await pide('confirma la cita')).elegir).toHaveLength(3);
    expect((await pide('llegó el paciente de las 10')).propuesta).toMatchObject({ pedido: { que: 'cita_llegada', id: 10 }, filas: [{ valor: 'Ana Ficticia' }, { valor: 'Hoy, 10:00 a. m.' }] });
    expect((await pide('confirma la cita de las 7')).propuesta).toBeUndefined();
    expect(m.hechas).toEqual([]);
  });
});

describe('permisos', () => {
  it.each([['recuérdame comprar café', 'puede_ver_tareas'], ['ya hice la tarea de los guantes', 'puede_eco_tareas'], ['confirma la cita de las 10', 'puede_cambiar_estado'], ['confirma la cita de las 10', 'puede_eco_agenda']])('«%s» sin %s: ni lo propone ni enseña nombres', async (t, falta) => {
    const r = await pide(t, TODO.filter((p) => p !== falta));
    expect(r.resultado).toBe('sin_permiso');
    expect(JSON.stringify(r)).not.toMatch(/Ficticia|guantes/);
  });
  it('hacer revisa otra vez: no basta con mandar el pedido a mano', async () => {
    await expect(hacer(q(['puede_ver_tareas']), { pedido: { que: 'cita_confirmar', id: 10 } }, P)).rejects.toThrow('no tiene permiso');
    await expect(hacer(q(['puede_ver_citas']), { deshacer: { que: 'cita_pendiente', id: 10 } }, P)).rejects.toThrow('no tiene permiso');
    expect((await elegida(q(['puede_ver_tareas']), { que: 'cita_confirmar', id: 10 })).cuerpo.resultado).toBe('sin_permiso');
    m.tareas = [tarea(5, 'Ajena', { creado_por: 99 })];
    await expect(hacer(q(), { pedido: { que: 'tarea_hecha', id: 5 } }, P)).rejects.toThrow('no es tuya');
    await expect(hacer(q(), { pedido: { que: 'cita_cobrar', id: 10 } }, P)).rejects.toThrow();
    // eco-13: cancelar pide lo mismo que la Agenda
    await expect(hacer(q(['puede_ver_citas', 'puede_eco_agenda']), { pedido: { que: 'cita_cancelar', id: 10 } }, P)).rejects.toThrow('no tiene permiso');
    await expect(hacer(q(), { pedido: { que: 'paciente_crear', nombre: 'A', apellido: 'B', telefono: '809-555-0000', cedula: '', sexo: 'F' } }, P)).rejects.toThrow('no tiene permiso');
    expect(m.hechas).toEqual([]);
  });
});

describe('hacer y deshacer', () => {
  it('crea la tarea una sola vez', async () => {
    const pedido = { que: 'tarea_crear', titulo: 'Llamar', fecha: '2026-12-23', hora: '09:00' };
    expect(await hacer(q(), { pedido }, P)).toMatchObject({ texto: 'Listo, la anoté en tus tareas. Mañana, miércoles 23/12, 9:00 a. m.', deshacer: { que: 'tarea_quitar', id: 90 } });
    m.repetida = { id: 90 };
    expect(await hacer(q(), { pedido }, P)).toMatchObject({ deshacer: { que: 'tarea_quitar', id: 90 } });
    expect(m.hechas).toEqual([['guardar', { titulo: 'Llamar', fecha: '2026-12-23', hora: '09:00' }]]);
  });
  it('mover guarda dónde estaba', async () => {
    m.tareas = [tarea(1, 'Pedir guantes', { hora_txt: '08:00' })];
    const r = await hacer(q(), { pedido: { que: 'tarea_mover', id: 1, fecha: '2026-12-28', hora: null } }, P);
    expect(r.deshacer).toEqual({ que: 'tarea_devolver', id: 1, fecha: '2026-12-22', hora: '08:00' });
    await hacer(q(), { deshacer: r.deshacer }, P);
    expect(m.hechas.at(-1)).toEqual(['mover', { id: 1, fecha: '2026-12-22', hora: '08:00' }]);
  });
  it('la cita: confirma solo si sigue pendiente, y la llegada vuelve al estado de antes', async () => {
    await hacer(q(), { pedido: { que: 'cita_confirmar', id: 10 } }, P);
    expect(m.hechas).toEqual([['estado', { id: 10, estado: 'confirmada', desde: 'pendiente' }]]);
    const r = await hacer(q(), { pedido: { que: 'cita_llegada', id: 11 } }, P);
    expect(r).toMatchObject({ texto: 'Listo, está en la sala de espera, turno T-03.', deshacer: { que: 'cita_sin_llegada', id: 11, pendiente: true } });
    await hacer(q(), { deshacer: r.deshacer }, P);
    expect(m.hechas.at(-1)).toEqual(['flujo', { id: 11, paso: 'deshacer', quita: 'llegada', volver: 'pendiente' }]);
    m.citas = [cita(10, '10:00', 'Ana Ficticia', { estado: 'cancelada' })];
    await expect(hacer(q(), { pedido: { que: 'cita_confirmar', id: 10 } }, P)).rejects.toThrow('ya no está pendiente');
  });
});
