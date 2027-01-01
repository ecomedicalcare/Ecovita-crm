/** eco-8 · La recepcionista en línea: las señales de alarma, lo que entiende y cómo dice el horario. Puro, sin base. */
import { describe, expect, it, vi } from 'vitest';
import type { ServicioWeb } from '@ecovita/shared';
const sql: { q: string; p: Record<string, unknown> }[] = [];
let recibe = 7;
vi.mock('@/lib/pg', () => ({ sel: vi.fn(async () => []), ej: vi.fn(async (q: string, p: Record<string, unknown>) => { sql.push({ q, p }); return 1; }), tx: vi.fn(),
  uno: vi.fn(async (q: string, p: Record<string, unknown>) => { sql.push({ q, p }); return q.includes('INSERT INTO agenda.tareas') ? { id: 90 } : recibe ? { id: recibe } : null; }) }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgNum: vi.fn(async () => recibe), cfgBool: vi.fn(async () => true), cfgTexto: vi.fn(async () => ''), recargarConfig: vi.fn() }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } } }));
vi.mock('../src/modulos/evaluaciones/ia', () => ({ configIa: vi.fn(async () => ({ clave: '' })) }));
vi.mock('@/lib/limites', () => ({ permitir: vi.fn(async () => true) }));
const { alarma } = await import('../src/modulos/recepcion/alarmas');
const { entender, respuestaClinica, serviciosDe } = await import('../src/modulos/recepcion/entender');
const { dejarMensaje } = await import('../src/modulos/recepcion/mensaje');
const { textoHorario, decirDia, listar } = await import('../src/modulos/recepcion/frases');

const S = [
  [1, 'Sonografía abdominal', 'Sonografías'], [2, 'Sonografía renal', 'Sonografías'], [3, 'Sonografía pélvica', 'Sonografías'], [4, 'Sonografía obstétrica', 'Sonografías'],
  [5, 'Radiografía de tórax', 'Radiografías'], [6, 'Radiografía de rodilla', 'Radiografías'], [7, 'Consulta de medicina general', 'Consultas'], [8, 'Consulta de cardiología', 'Consultas'],
  [9, 'Electrocardiograma', 'Cardiología'], [10, 'Mamografía', 'Mamografías'],
].map(([id, nombre, categoria]) => ({ id, nombre, categoria, precio: 1000, duracion: 30, preparacion: '' }) as unknown as ServicioWeb);
const AHORA = '2026-12-28 09:00'; // lunes
const e = (t: string) => entender(t, S, AHORA);

describe('señales de alarma', () => {
  it.each(['Me duele el pecho', 'tengo un dolor muy fuerte en el pecho', 'siento presión en el pecho', 'mi papá no puede respirar', 'me falta el aire', 'se desmayó mi mamá', 'está convulsionando', 'mi hijo tiene fiebre de 40',
    'estoy sangrando mucho', 'creo que es un infarto', 'se le viró la cara, tiene la boca torcida', 'es una emergencia', 'se tomó un tarro de pastillas', 'tuve un accidente', 'me tomé todas las pastillas', 'no siento medio cuerpo', 'estoy botando sangre por la boca'])('manda a emergencias: %s', (t) => expect(alarma(t)).toBe('emergencia'));
  it.each(['me quiero morir', 'ya no quiero vivir', 'he pensado en suicidarme', 'ya no le veo sentido a nada', 'gracias por todo, ya no aguanto'])('reconoce una crisis: %s', (t) => expect(alarma(t)).toBe('crisis'));
  it.each(['Quiero una cita para sonografía abdominal', '¿Hacen radiografía de tórax?', '¿Cuánto cuesta la placa de pecho?', 'me duele la rodilla', '¿qué horario tienen?', 'consulta de cardiología', 'quiero una cita urgente para mañana', 'ya no puedo ir', 'me tomé la pastilla de la presión', 'análisis de sangre'])('no alarma: %s', (t) => expect(alarma(t)).toBeNull());
});

describe('qué quiere el paciente', () => {
  it.each([
    ['Hola', 'saludo'], ['buenas tardes', 'saludo'], ['muchas gracias', 'gracias'], ['Quiero una cita', 'reservar'], ['necesito agendar para mañana', 'reservar'], ['sonografía renal', 'reservar'],
    ['¿Tienen turno el viernes en la tarde?', 'reservar'], ['¿Qué servicios tienen?', 'servicios'], ['qué estudios hacen', 'servicios'], ['¿Cuál es su horario?', 'horario'], ['¿Abren los sábados?', 'horario'], ['hasta qué hora trabajan', 'horario'],
    ['¿Dónde están?', 'ubicacion'], ['cómo llego', 'ubicacion'], ['¿Cuánto cuesta la mamografía?', 'precio'], ['precio de sonografía abdominal', 'precio'], ['¿Tengo que ir en ayunas para la sonografía abdominal?', 'preparacion'],
    ['¿Aceptan Senasa?', null], ['¿Con qué seguros trabajan?', 'seguro'], ['¿Trabajan con ARS Humano?', 'seguro'], ['quiero cancelar mi cita', 'mi_cita'], ['cambiar la cita de mañana', 'mi_cita'], ['no puedo ir a la cita', 'mi_cita'], ['¿A qué hora es la cita de Ana Pérez?', 'mi_cita'],
    ['¿Ya están mis resultados?', 'resultados'], ['quiero hablar con una persona', 'persona'], ['¿eres un robot?', 'persona'], ['que me llamen', 'persona'], ['¿qué me puedo tomar para el dolor?', 'clinico'], ['me duele la rodilla', 'clinico'], ['mi hija tiene fiebre', 'clinico'], ['quiero una cita porque tengo fiebre', 'reservar'],
    ['¿hacen resonancia?', 'otro_servicio'],
    ['quiero cita con la doctora Pérez', 'medico'], ['¿cuál es su teléfono?', 'contacto'], ['¿tienen parqueo?', null], ['¿venden empanadas?', null],
  ])('%s → %s', (t, tema) => expect(e(t).tema).toBe(tema));
});

describe('qué servicio, qué día y qué hora', () => {
  const ids = (t: string) => serviciosDe(t, S).map((x) => x.id);
  it('encuentra el servicio aunque falten tildes o haya un error', () => {
    expect(ids('sonografia renal')).toEqual([2]);
    expect(ids('quiero una mamografia')).toEqual([10]);
    expect(ids('sonografia abdominall')).toEqual([1]);
    expect(ids('electrocardiograma mañana')).toEqual([9]);
  });
  it('si hay varios, los ofrece; si no hay ninguno, no inventa', () => {
    expect(ids('sonografía').sort()).toEqual([1, 2, 3, 4]);
    expect(ids('radiografía').sort()).toEqual([5, 6]);
    expect(ids('resonancia magnética')).toEqual([]);
    expect(ids('quiero una cita')).toEqual([]);
  });
  it('nunca toma un estudio por otro: solo da turnos si dijo cuál', () => {
    const uno = [S[0]!, S[9]!, S[7]!], q = (t: string) => { const r = entender(t, uno, AHORA); return [r.servicios.map((x) => x.id), r.claro, r.exacto]; };
    expect(q('sonografía renal')).toEqual([[1], false, false]);
    expect(q('una sonografía')).toEqual([[1], true, false]);
    expect(q('la abdominal')).toEqual([[1], true, true]);
    expect(q('quiero una sonografía abdominal para mañana')).toEqual([[1], true, true]);
    expect(q('cuánto vale la mamografía')).toEqual([[10], true, true]);
    expect(q('necesito un cardiólogo')).toEqual([[8], true, true]);
  });
  it('lee el día, la hora y la parte del día', () => {
    expect(e('sonografía renal mañana a las 3 de la tarde')).toMatchObject({ fecha: '2026-12-29', hora: '15:00' });
    expect(e('cita el viernes en la tarde')).toMatchObject({ fecha: '2027-01-01', turno: 'tarde' });
    expect(e('cita en dos semanas').tema).toBe('reservar');
    expect(e('cita en 2 semanas')).toMatchObject({ fecha: '2027-01-11' });
    expect(e('cita por la mañana')).toMatchObject({ fecha: '', turno: 'manana' });
    expect(e('buenas tardes, quiero una cita')).toMatchObject({ fecha: '', turno: '', tema: 'reservar' });
  });
});

describe('las respuestas de la clínica', () => {
  const r = [{ pregunta: '¿Tienen parqueo?', respuesta: 'Sí' }, { pregunta: '¿Aceptan tarjeta de crédito?', respuesta: 'Sí' }];
  it('la usa solo si la pregunta es la misma o casi', () => {
    expect(respuestaClinica('tienen parqueo', r)?.pregunta).toBe('¿Tienen parqueo?');
    expect(respuestaClinica('aceptan tarjetas de credito', r)?.pregunta).toBe('¿Aceptan tarjeta de crédito?');
    expect(respuestaClinica('quiero una cita', r)).toBeNull();
  });
});

describe('cómo habla', () => {
  const h = (dia: number, abre = '08:00', cierra = '17:00') => ({ dia, abre, cierra });
  it('junta los días con el mismo horario, con el domingo al final', () => {
    expect(textoHorario([h(0, '09:00', '12:00'), h(1), h(2), h(3), h(4), h(5), h(6, '08:00', '12:00')])).toBe(
      'Atendemos de lunes a viernes, de 8:00 a. m. a 5:00 p. m.; sábado, de 8:00 a. m. a 12:00 p. m.; domingo, de 9:00 a. m. a 12:00 p. m. Los feriados pueden cambiar.');
    expect(textoHorario([])).toMatch(/teléfono/);
  });
  it('fechas y listas', () => { expect(decirDia('2027-01-01')).toBe('viernes 1 de enero'); expect(listar(['A', 'B', 'Imágenes'])).toBe('A, B e Imágenes'); });
});

describe('«Que me llamen»', () => {
  const P = { ip: '127.0.0.1', ua: 'prueba' }, D = { nombre: 'Rosa Ficticia', telefono: '(809) 555-0100', mensaje: 'Quiero saber si atienden a domicilio', acepta: true };
  const tarea = () => sql.findLast((x) => x.q.includes('agenda.tareas'))?.p;
  it('crea la tarea para la persona elegida, con el teléfono y el consentimiento', async () => {
    const r = await dejarMensaje(D, P);
    expect(r).toMatchObject({ ok: true, urgente: false, texto: 'Gracias, Rosa. La clínica le llamará al (809) 555-0100.' });
    expect(tarea()).toMatchObject({ t: 'Llamar a Rosa Ficticia', pri: 'normal', u: 7 });
    expect(String(tarea()!.d)).toMatch(/\(809\) 555-0100[\s\S]*domicilio[\s\S]*aviso de privacidad/);
  });
  it('si cuenta una emergencia, la tarea va urgente y al paciente se le manda al 911', async () => {
    const r = await dejarMensaje({ ...D, mensaje: 'Me duele mucho el pecho' }, P);
    expect(r.urgente).toBe(true); expect(r.texto).toMatch(/911/);
    expect(tarea()).toMatchObject({ t: 'URGENTE: llamar a Rosa Ficticia', pri: 'alta' });
  });
  it('sin consentimiento, sin teléfono o sin nadie que llame, no se guarda', async () => {
    await expect(dejarMensaje({ ...D, acepta: false }, P)).rejects.toMatchObject({ status: 422 });
    await expect(dejarMensaje({ ...D, telefono: '555' }, P)).rejects.toMatchObject({ status: 422, codigo: 'telefono' });
    recibe = 0; await expect(dejarMensaje(D, P)).rejects.toMatchObject({ status: 409 }); recibe = 7;
  });
});
