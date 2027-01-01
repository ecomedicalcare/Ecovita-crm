/** IA ronda 5 · Reservar, cambiar, cancelar y esperar dentro de WhatsApp e Instagram. Con la agenda de mentira; datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConfigReserva } from '@ecovita/shared';
import { citaPorChatSchema } from '@ecovita/shared';

const m = vi.hoisted(() => ({ reservar: vi.fn(), guardarChat: vi.fn(), espera: vi.fn(), sel: vi.fn(), fila: vi.fn(), bloqueo: vi.fn(), accion: vi.fn(), Falla: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } }, semana: vi.fn(), horas: vi.fn(), permitir: vi.fn(), contestar: vi.fn() }));
vi.mock('@/lib/pg', () => ({ sel: m.sel, ej: vi.fn(async () => 1), uno: vi.fn(async () => null), num: vi.fn(async () => 0), tx: vi.fn() }));
vi.mock('@/lib/http', () => ({ HttpError: m.Falla }));
vi.mock('@/lib/limites', () => ({ permitir: m.permitir }));
vi.mock('@/lib/env', () => ({ env: () => ({ APP_URL: 'https://clinica.ejemplo/' }) }));
vi.mock('../src/modulos/agenda/web/reserva', () => ({ reservar: m.reservar }));
vi.mock('../src/modulos/agenda/web/reservaV2', () => ({ guardarChat: m.guardarChat }));
vi.mock('../src/modulos/agenda/web/esperaWeb', () => ({ esperaDesdeWeb: m.espera }));
vi.mock('../src/modulos/agenda/web/enlace', () => ({ enlaceCita: (n: number) => `https://clinica.ejemplo/mi-cita?c=${n}`, tokenCita: (n: number) => `t${n}` }));
vi.mock('../src/modulos/agenda/web/miCita', () => ({ filaCita: m.fila, motivoBloqueo: m.bloqueo, leerMiCita: vi.fn(async () => ({ item: 4, dias: { min: 0, max: 60 } })), horasMiCita: m.horas }));
vi.mock('../src/modulos/agenda/web/miCitaAcciones', () => ({ accionMiCita: m.accion }));
vi.mock('../src/modulos/agenda/web/publico', () => ({ semanaReserva: m.semana, configReserva: vi.fn(), horasReserva: vi.fn() }));
vi.mock('../src/modulos/recepcion/responder', async () => ({ contestar: m.contestar, arsDe: (c: ConfigReserva, t: string) => c.ars.find((a) => t.toLowerCase().includes(a.nombre.toLowerCase())) }));
vi.mock('../src/modulos/conversaciones/bandeja', () => ({ ES_SU_TELEFONO: () => 'true', personasChat: vi.fn() }));
const HttpError = m.Falla;
const { atenderCita, empezarMiCita, pideAlgo } = await import('../src/modulos/conversaciones/citas');
const { leerAccion } = await import('../src/modulos/conversaciones/formato');
const { esDejar, esPregunta, mismoNombre, nombreDe, telefonoEscrito, vigente } = await import('../src/modulos/conversaciones/pasos');

const CFG = { servicios: [{ id: 4, nombre: 'Mamografía', precio: 2500, duracion: 30, preparacion: 'No use desodorante.' }], ars: [{ id: 1, nombre: 'Humano' }], clinica: { nombre: 'Clínica', direccion: 'Calle 1' } } as unknown as ConfigReserva;
const chat = (x: object = {}) => ({ id: 9, canal: 'whatsapp', contacto: '18095550147', nombre: 'Ana Ficticia', contexto: {}, ...x }) as never;
type Chat = { contexto: { cita?: unknown } };
/** Un mensaje: lo que tocó (id) o escribió. Guarda el estado como lo hace `atender`. */
async function di(c: never, dicho: string, boton = false) {
  const a = boton ? leerAccion(dicho)! : { que: 'texto' as const, texto: dicho };
  const r = await atenderCita(CFG, c, { texto: dicho, boton: boton ? dicho : null, adjunto: false } as never, a);
  if (r) (c as Chat).contexto = { ...(c as Chat).contexto, ...r.ctx, cita: r.cita ?? undefined } as never;
  return r;
}
const HORA = 'h:4:2027-01-11:09:00', ids = (r: { m: { opciones: { id: string }[] } } | null) => r!.m.opciones.map((o) => o.id);
beforeEach(() => {
  Object.values(m).forEach((f) => { if ('mockReset' in f) f.mockReset(); });
  m.permitir.mockResolvedValue(true); m.sel.mockResolvedValue([]); m.bloqueo.mockResolvedValue(''); m.reservar.mockImplementation(async (_r, o) => ({ id: 55, estado: o.estado }));
  m.espera.mockResolvedValue({ ok: true, msg: 'Listo. Le avisaremos si se libera un horario.' });
  m.fila.mockResolvedValue({ id: 7, servicio: 'Mamografía', inicio: '2027-01-11 09:00:00' });
  m.contestar.mockResolvedValue({ r: { texto: 'Estas horas:', opciones: [], turnos: [{ fecha: '2027-01-12', horas: ['10:00'] }], contexto: { item: 4, fecha: '', turno: '' } } });
});

describe('reservar por WhatsApp', () => {
  it('nombre, seguro, resumen y confirmar: nada se crea antes', async () => {
    const c = chat();
    expect((await di(c, HORA, true))!.m.texto).toMatch(/A nombre de quién/);
    expect((await di(c, 'Me llamo Rosa Ficticia'))!.m.texto).toMatch(/seguro/);
    const r = await di(c, 'humano');
    expect(r!.m.texto).toMatch(/Mamografía[\s\S]*Rosa Ficticia[\s\S]*555-0147[\s\S]*Humano[\s\S]*privacidad/);
    expect(m.reservar).not.toHaveBeenCalled();
    const fin = await di(c, 'c:ok:4:2027-01-11:09:00', true);
    expect(fin).toMatchObject({ cita: null, m: { enlace: { url: expect.stringContaining('/mi-cita') } } });
    expect(fin!.m.texto).toMatch(/confirmada[\s\S]*desodorante[\s\S]*Calle 1/);
    expect(m.reservar.mock.calls[0]!.slice(0, 2)).toMatchObject([{ nombre: 'Rosa Ficticia', telefono: '8095550147', fecha: '2027-01-11', hora: '09:00', item_id: 4 }, { estado: 'confirmada', canal: 'recepcionista' }]);
  });
  it('un botón viejo no confirma otra hora, ni tocarlo dos veces crea dos citas', async () => {
    const c = chat();
    await di(c, HORA, true); await di(c, 'c:yo', true); await di(c, 'c:sin', true);
    await di(c, 'h:4:2027-01-12:10:00', true);
    expect((await di(c, 'c:ok:4:2027-01-11:09:00', true))!.m.texto).toMatch(/mensaje anterior[\s\S]*12 de enero/);
    expect(m.reservar).not.toHaveBeenCalled();
    await di(c, 'sí');
    expect((await di(c, 'c:ok:4:2027-01-12:10:00', true))!.m.texto).toMatch(/ya venció/);
    expect(m.reservar).toHaveBeenCalledTimes(1);
  });
  it('si la hora se ocupó, enseña otras y no pierde lo escrito', async () => {
    const c = chat();
    await di(c, HORA, true); await di(c, 'Rosa Ficticia'); await di(c, 'no');
    m.reservar.mockRejectedValueOnce(new HttpError(422, 'ocupada', 'ocupada'));
    const r = await di(c, 'sí');
    expect(r).toMatchObject({ cita: { paso: 'hora', nombre: 'Rosa Ficticia', ars: 0 } });
    expect((await di(c, 'h:4:2027-01-12:10:00', true))!.cita!.paso).toBe('resumen');
  });
  it('con demasiadas citas o por encima del cupo, pasa a una persona', async () => {
    for (const fallo of ['repetida', 'cupo']) {
      const c = chat();
      await di(c, HORA, true); await di(c, 'Rosa Ficticia'); await di(c, 'no');
      if (fallo === 'cupo') m.permitir.mockResolvedValueOnce(false); else m.reservar.mockRejectedValueOnce(new HttpError(422, 'x', 'repetida'));
      expect(await di(c, 'sí')).toMatchObject({ persona: true, cita: null });
    }
  });
  it('una pregunta en medio la contestan las reglas; «salir» la deja', async () => {
    const c = chat();
    await di(c, HORA, true);
    expect(await di(c, '¿Cuánto cuesta?')).toBeNull();
    expect((await di(c, 'salir'))!.m.texto).toMatch(/no reservé nada/);
    expect(await di(c, 'Rosa Ficticia')).toBeNull();
  });
});

it('por Instagram pide el teléfono y la cita queda pendiente', async () => {
  const c = chat({ canal: 'instagram', contacto: '178900001', nombre: 'ana.fic' });
  await di(c, HORA, true);
  expect((await di(c, 'Rosa Ficticia'))!.cita!.paso).toBe('tel');
  expect((await di(c, '555'))!.m.texto).toMatch(/10 dígitos/);
  await di(c, '809 555 0199'); await di(c, 'c:sin', true); await di(c, 'sí');
  expect(m.reservar.mock.calls[0]!.slice(0, 2)).toMatchObject([{ telefono: '8095550199' }, { estado: 'pendiente' }]);
});
it('quien esconde su teléfono en WhatsApp no queda como verificado ni ve citas', async () => {
  const c = chat({ contacto: 'DO.123' });
  expect(empezarMiCita(c)).toBeNull();
  await di(c, HORA, true); await di(c, 'Rosa Ficticia'); await di(c, '8095550147'); await di(c, 'c:sin', true); await di(c, 'sí');
  expect(m.reservar.mock.calls[0]![1].estado).toBe('pendiente');
});

describe('cambiar o cancelar', () => {
  const con = (cita: object) => chat({ contexto: { cita: { en: Date.now(), item: 0, fecha: '', hora: '', ...cita } } });
  const MIA = { paso: 'mia', ids: [7], id: 7 };
  it('sin el nombre correcto no dice si hay cita', async () => {
    m.sel.mockResolvedValue([{ id: 7, nombre: 'Rosa Ficticia', completo: '', fecha: '2027-01-11', hora: '09:00', servicio: 'Mamografía' }]);
    const malo = await di(con({ paso: 'dato' }), 'Pedro Inventado');
    m.sel.mockResolvedValue([]);
    expect((await di(con({ paso: 'dato' }), 'Rosa Ficticia'))!.m).toEqual(malo!.m);
  });
  it('con el nombre, cancela solo después de confirmar', async () => {
    m.sel.mockResolvedValue([{ id: 7, nombre: 'Rosa Ficticia', completo: '', fecha: '2027-01-11', hora: '09:00', servicio: 'Mamografía' }]);
    const c = con({ paso: 'dato' });
    expect(ids(await di(c, 'rosa ficticia'))).toEqual(['c:mi:cambiar:7', 'c:mi:cancelar:7', 'c:mi:igual:7']);
    await di(c, 'c:mi:cancelar:7', true);
    expect(m.accion).not.toHaveBeenCalled();
    await di(c, 'c:mi:si:7:x', true);
    expect(m.accion).toHaveBeenCalledWith({ c: 't7', accion: 'cancelar' }, '', expect.any(String), 'el chat de WhatsApp');
  });
  it('no toca una cita que no comprobó, ni con un botón inventado', async () => {
    for (const id of ['c:mi:si:8:x', 'c:mi:ver:8', 'c:mi:cancelar:8', 'c:mi:si:7:x']) await di(con(MIA), id, true);
    for (const id of ['c:mi:cancelar:7', 'c:mi:si:7:x', 'c:mi:ver:7']) await di(chat(), id, true);
    await di(con({ paso: 'dato' }), 'c:mi:ver:7', true);
    expect(m.accion).not.toHaveBeenCalled();
  });
  it('cambia de hora: elige, confirma y se mueve', async () => {
    m.semana.mockResolvedValue({ dias: [{ fecha: '2027-01-12', libres: 1 }] }); m.horas.mockResolvedValue({ horas: [{ hora: '10:00', libre: true }, { hora: '11:00', libre: false }] });
    const c = con(MIA);
    expect(ids(await di(c, 'c:mi:cambiar:7', true))[0]).toBe('c:mi:h:7:2027-01-12:10:00');
    await di(c, 'c:mi:h:7:2027-01-12:10:00', true);
    expect(m.accion).not.toHaveBeenCalled();
    await di(c, 'sí');
    expect(m.accion.mock.calls[0]![0]).toEqual({ c: 't7', accion: 'cambiar', fecha: '2027-01-12', hora: '10:00' });
  });
  it('bloqueada, al tope de cambios o con muchos intentos: una persona', async () => {
    m.bloqueo.mockResolvedValueOnce('ya facturada');
    expect(await di(con(MIA), 'c:mi:cancelar:7', true)).toMatchObject({ persona: true });
    m.accion.mockRejectedValueOnce(new HttpError(429, 'x', 'limite'));
    expect(await di(con({ ...MIA, paso: 'cancelar' }), 'sí')).toMatchObject({ persona: true });
    m.permitir.mockResolvedValueOnce(false);
    expect(await di(con({ paso: 'dato' }), 'Rosa Ficticia')).toMatchObject({ persona: true });
  });
});

it('lista de espera: con el nombre basta, y con el turno que pidió', async () => {
  const c = chat({ contexto: { item: 4, turno: 'manana' } });
  await di(c, 'c:espera', true);
  expect((await di(c, 'Rosa Ficticia'))!.m.texto).toMatch(/Le avisaremos/);
  expect(m.espera.mock.calls[0]![0]).toEqual({ nombre: 'Rosa Ficticia', telefono: '8095550147', item: 4, preferencia: 'manana' });
});

describe('lo que entiende', () => {
  it('un nombre no se confunde con un pedido, ni al revés', () => {
    const nombres = ['Dolores Pérez', 'María Dolores Cruz', 'Rosario Santos', 'Mercedes de la Cruz', 'Altagracia Peña', 'Domingo Martes', 'Consuelo Rubio', 'Luz Mañana', 'Ángel Salud', 'Milagros Abril', 'Modesto Lugo', 'Julio Medina', 'Salvador Prieto', 'Socorro Méndez', 'Esperanza Gracia', 'Amparo Bueno', 'Juan Plaza', 'Caridad Hora', 'Clara Calle'];
    expect(nombres.filter(pideAlgo)).toEqual([]);
    for (const t of ['Póngame en la lista de espera', 'Cambiar mi cita', 'Hablar con una persona', 'los precios por favor']) expect(pideAlgo(t), t).toBe(true);
  });
  it.each([['Me llamo Ana Pérez', 'Ana Pérez'], ['a nombre de José de la Cruz.', 'José de la Cruz'], ['Ana', null], ['Ana 123', null], ['quiero otra cita', null], ['<b>Ana</b> Pérez', null]])('nombre: %s', (t, n) => expect(nombreDe(t)).toBe(n));
  it.each([['Ana Perez', 'Ana Pérez Ruiz', true], ['ana maria perez ruiz', 'Ana Pérez', true], ['Ana', 'Ana Pérez', false], ['Ana Gómez', 'Ana Pérez', false], ['Ana Ana', 'Ana Pérez', false]])('mismo nombre: %s y %s', (a, b, r) => expect(mismoNombre(a, b)).toBe(r));
  it('teléfono, salir, preguntas y vencimiento', () => {
    expect([telefonoEscrito('+1 (809) 555-0100'), telefonoEscrito('5550100')]).toEqual(['8095550100', null]);
    expect([esDejar('ya no'), esDejar('Cancelar'), esDejar('no quiero que me toque un lunes por la tarde')]).toEqual([true, true, false]);
    expect([esPregunta('¿y el precio?'), esPregunta('Ana Pérez')]).toEqual([true, false]);
    const e = { paso: 'mia' as const, en: 0, item: 0, fecha: '', hora: '' };
    expect([vigente(e, 31 * 60_000), vigente({ ...e, paso: 'nombre' }, 31 * 60_000)?.paso]).toEqual([null, 'nombre']);
  });
  it('el formulario de la página pide lo mínimo', () => {
    const bien = { item: 4, fecha: '2027-01-11', hora: '09:00', nombre: 'Ana Pérez', telefono: '(809) 555-0100', acepta: true };
    expect(citaPorChatSchema.parse(bien)).toMatchObject({ telefono: '8095550100', email: '', ars_id: 0, idioma: 'es' });
    for (const x of [{ nombre: 'Ana' }, { telefono: '555' }, { email: 'x' }, { acepta: 'true' }, { hora: '25:00' }, { nombre: 'Ana 123' }]) expect(citaPorChatSchema.safeParse({ ...bien, ...x }).success).toBe(false);
  });
});
