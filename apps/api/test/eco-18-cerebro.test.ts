/** eco-18 · La IA escribe los pasos y Ecognia los corre: qué se le pasa, con qué permisos, qué vuelve y qué espera el «Sí, hazlo». Sin red ni base. */
import { hacerEcoSchema } from '@ecovita/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Fila = { id: number; paciente: number | null; nombre: string; dia: string; hora: string; estudio: string | null; estado: string; llego: boolean; medico: string };
const m = vi.hoisted(() => ({ cfg: {} as Record<string, string>, citas: [] as unknown[], sql: [] as [string, Record<string, unknown>][], llamar: vi.fn(), guardar: vi.fn(), eliminar: vi.fn() }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (q: string, p: Record<string, unknown>) => { m.sql.push([q, p]); return q.includes('AS hoy') ? { mes: 0, hoy: 0 } : q.includes('RETURNING id') ? { id: 5 } : null; }),
  sel: vi.fn(async (q: string, p: Record<string, unknown>) => { m.sql.push([q, p]); if (q.includes('GROUP BY estado')) return [{ estado: 'pendiente', n: 4 }]; return q.includes('FROM agenda.citas c LEFT JOIN') ? m.citas : []; }),
  ej: vi.fn(async () => 1), num: vi.fn(async () => 0), tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
}));
vi.mock('@/lib/cifrado', () => ({ cifrar: (b: Buffer) => b, descifrar: (b: Buffer) => b }));
vi.mock('@/lib/env', () => ({ env: () => ({ JWT_ACCESS_SECRET: 'x'.repeat(32) }) }));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, t: string, public codigo?: string) { super(t); } } }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgNum: vi.fn(async (_: string, d: number) => d), cfgTexto: vi.fn(async (_: string, d: string) => d), cfg: vi.fn(async () => ''),
  cfgBool: vi.fn(async (k: string, d: boolean) => (k in m.cfg ? m.cfg[k] === '1' : d)), recargarConfig: vi.fn() }));
vi.mock('../src/modulos/evaluaciones/ia', () => ({ configIa: async () => ({ activa: false, proveedor: 'claude', clave: 'x', modelo: 'claude-haiku-5-5' }) }));
vi.mock('../src/modulos/pacs/ia/proveedor', () => ({ preguntar: m.llamar }));
vi.mock('../src/modulos/eco/datos-finanzas', () => Object.fromEntries(['comprobantes', 'disponible', 'estadoEcf', 'ganancia', 'gastado', 'itbisDe', 'porPagar', 'cobrado', 'facturado', 'porCobrar'].map((k) => [k, vi.fn(async () => '**RD$ 1,000.00**')])));
vi.mock('../src/modulos/eco/semana', () => ({ semana: vi.fn() }));
vi.mock('@/lib/auth/estado', () => ({ olvidarEstado: vi.fn() }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));
vi.mock('../src/modulos/agenda/escribir', () => ({ cambiarEstado: vi.fn(), flujo: vi.fn() }));
vi.mock('../src/modulos/agenda/guardar', () => ({ guardarCita: vi.fn(), moverCita: vi.fn(), eliminarCita: vi.fn() }));
vi.mock('../src/modulos/pacientes/guardar', () => ({ crearPaciente: vi.fn() }));
vi.mock('../src/modulos/tareas/escribir', () => ({ guardar: m.guardar, eliminar: m.eliminar, completar: vi.fn(), mover: vi.fn() }));

const { HttpError } = await import('@/lib/http');
const { preguntarEco, preguntarIa } = await import('../src/modulos/eco/ia');
const { hacer } = await import('../src/modulos/eco/acciones');
const { leerPlan, pideVarias, tareasDe } = await import('../src/modulos/eco/plan');
const { normalizar } = await import('../src/modulos/eco/texto');
const { hoyRd, sumarDias } = await import('../src/modulos/agenda/comun');

const q = (permisos: string[]) => ({ uid: 7, claims: { rol: 'usuario', permisos } }) as never;
const TODO = ['puede_usar_eco', 'puede_eco_ia', 'puede_ver_citas', 'puede_eco_agenda', 'puede_ver_tareas'];
const hoy = hoyRd(), ayer = sumarDias(hoy, -1), manana = sumarDias(hoy, 1);
const cita = (id: number, paciente: number | null, nombre: string): Fila => ({ id, paciente, nombre, dia: ayer, hora: '09:00', estudio: 'Sonografía', estado: 'no_show', llego: false, medico: '' });
const dice = (pasos: unknown) => m.llamar.mockResolvedValue({ texto: `<ecognia>${JSON.stringify(pasos)}</ecognia>`, tokens: 1, entrada: 5000, salida: 100 });
const FALTARON = [{ haz: 'citas', desde: ayer, estados: ['no_show'] }, { haz: 'tareas', titulo: 'Llamar a {paciente}', fecha: manana, hora: '08:00' }];
beforeEach(() => { m.cfg = { eco_ia_activa: '1' }; m.citas = []; m.sql = []; m.llamar.mockReset(); m.guardar.mockReset(); m.eliminar.mockReset(); });

describe('varios pasos', () => {
  it('busca y prepara una tarea por paciente, sin repetir, y no hace nada hasta el sí', async () => {
    m.citas = [cita(1, 10, 'Zutanita Ficticia'), cita(2, 11, 'Mengano Ficticio'), cita(3, 10, 'Zutanita Ficticia')];
    dice(FALTARON);
    const r = await preguntarIa(q(TODO), { texto: 'mira quién faltó ayer y ponme a llamarlos mañana temprano' });
    expect(r).toMatchObject({ ia: 'ecognia', resultado: 'respuesta', propuesta: { titulo: 'Crear estas 2 tareas para ti', pedido: { que: 'tareas_crear', tareas: [{ titulo: 'Llamar a Zutanita Ficticia', paciente: 10, hora: '08:00', fecha: manana }, { titulo: 'Llamar a Mengano Ficticio' }] } } });
    expect(r.hice).toEqual(['Busqué las citas de ayer: 3', 'Preparé 2 tareas']);
    expect(r.texto).toBe('Revísalo. No hago nada hasta que toques **Sí, hazlo**.');
    expect(m.guardar).not.toHaveBeenCalled();
    // En la recepción se oye: ni un nombre en voz alta
    expect(r.voz).not.toMatch(/Zutanita|Mengano/);
    // Lo encontrado no vuelve a la IA: una sola llamada, y lo que se guarda del plan no trae pacientes
    expect(m.llamar).toHaveBeenCalledTimes(1);
    expect(r.plan).not.toMatch(/Zutanita|Mengano/);
  });
  it('si nadie faltó lo dice y no inventa tareas', async () => {
    dice(FALTARON);
    const r = await preguntarIa(q(TODO), { texto: 'mira quién faltó ayer y ponme a llamarlos' });
    expect(r.texto).toBe('No hay citas en las que no se presentaron, ayer.');
    expect(r.propuesta).toBeUndefined();
  });
  it('cuenta todas aunque no las lea todas, y no propone tareas en el pasado', async () => {
    m.citas = [{ ...cita(1, 10, 'Zutanita Ficticia'), total: '1200' }];
    dice([{ haz: 'citas', desde: ayer }, { haz: 'tareas', titulo: 'Llamar a {paciente}', fecha: ayer }]);
    const r = await preguntarIa(q(TODO), { texto: 'mira las citas de ayer y ponme a llamarlos' });
    expect(r.texto).toContain('**1200** citas');
    expect(r.texto).toContain('ya pasó');
    expect(r.propuesta).toBeUndefined();
  });
  it('un nombre que solo quedó en lo que contestó la IA tampoco sale', async () => {
    dice([{ haz: 'tema', id: 'agenda.dato_citas' }]);
    await preguntarIa(q(TODO), { texto: 'y ahora las de hoy', hilo: [{ rol: 'user', texto: 'cancélala' }, { rol: 'assistant', texto: '<ecognia>[{"haz":"pide","texto":"cancela la cita de María Quimbaya"}]</ecognia>' }] });
    const salio = JSON.stringify(m.llamar.mock.calls[0]);
    expect(salio).not.toContain('Quimbaya');
    expect(salio).toContain('cancela la cita de [nombre 1]');
  });
  it('sin permiso de citas no lee ninguna, y sin el de tareas no las propone', async () => {
    m.citas = [cita(1, 10, 'Zutanita Ficticia')];
    dice(FALTARON);
    const r = await preguntarIa(q(['puede_usar_eco', 'puede_eco_ia', 'puede_ver_tareas']), { texto: 'mira quién faltó ayer y ponme a llamarlos' });
    expect(r.resultado).toBe('sin_permiso');
    expect(JSON.stringify(r)).not.toContain('Zutanita');
    expect(m.sql.some(([s]) => s.includes('FROM agenda.citas'))).toBe(false);
    const s = await preguntarIa(q(TODO.filter((p) => p !== 'puede_ver_tareas')), { texto: 'mira quién faltó ayer y ponme a llamarlos' });
    expect(s.propuesta).toBeUndefined();
    expect(s.texto).toContain('no tiene permiso');
  });
  it('un tema con cifras respeta su permiso aunque la IA lo pida', async () => {
    dice([{ haz: 'tema', id: 'ventas.cifras' }]);
    const r = await preguntarIa(q(TODO), { texto: 'cuánto dinero entró por ahí este mes' });
    expect(r.resultado).toBe('sin_permiso');
    expect(r.texto).not.toContain('RD$');
  });
  it('la cifra de un tema sale con las fechas que entendió la IA', async () => {
    dice([{ haz: 'tema', id: 'agenda.dato_citas', desde: ayer, hasta: ayer }]);
    const r = await preguntarIa(q(TODO), { texto: 'cómo nos fue con la gente el día antes de hoy' });
    expect(r.texto).toMatch(/^Ayer: \*\*4\*\* citas/);
    expect(r.hice).toBeUndefined();
  });
});

describe('el plan de la IA', () => {
  const igual = (t: string) => t;
  it('pone los nombres de verdad aquí y descarta lo que no sabe hacer', () => {
    expect(leerPlan('[{"haz":"pide","texto":"cancela la cita de [nombre 1]"}]', (t) => t.replace('[nombre 1]', 'Zutanita'))).toEqual([{ haz: 'pide', texto: 'cancela la cita de Zutanita' }]);
    for (const x of ['no es json', '[]', '[{"haz":"cobrar"}]', '[{"haz":"citas","desde":"ayer"}]', '[{"haz":"tareas","titulo":"x","fecha":"2026-13-40"}]', '[{"haz":"citas","desde":"2026-02-30"}]', JSON.stringify(Array(8).fill({ haz: 'pide', texto: 'x' }))]) expect(leerPlan(x, igual)).toBeNull();
  });
  it('si el plan no se entiende, contesta Eco con la pregunta tal como se escribió', async () => {
    m.llamar.mockResolvedValue({ texto: '<ecognia>[{"haz":"borrar_todo"}]</ecognia>', tokens: 1, entrada: 1, salida: 1 });
    expect(await preguntarIa(q(TODO), { texto: '¿cuántas citas hay hoy?' })).toMatchObject({ ia: 'ecognia', titulo: 'Cuántas citas hay' });
  });
  it('un nombre con signos raros no cambia el título de la tarea', () => {
    expect(tareasDe({ haz: 'tareas', titulo: 'Llamar a {paciente}', fecha: hoy }, [{ nombre: "Ana $& O'Neil", paciente: null }])[0]!.titulo).toBe("Llamar a Ana $& O'Neil");
  });
});

describe('las tareas de una vez', () => {
  const pedido = { que: 'tareas_crear', tareas: [{ titulo: 'Llamar a A', fecha: manana, hora: null, paciente: 10 }, { titulo: 'Llamar a B', fecha: manana, hora: null, paciente: null }] };
  it('con el sí se crean todas y se deshacen todas', async () => {
    m.guardar.mockResolvedValueOnce({ tarea: { id: 90 } }).mockResolvedValueOnce({ tarea: { id: 91 } });
    const h = await hacer(q(TODO), { pedido }, {} as never);
    expect(h).toMatchObject({ deshacer: { que: 'tareas_quitar', ids: [90, 91] } });
    expect(h.texto).toContain('anoté las 2');
    expect(m.guardar.mock.calls[0]![1]).toMatchObject({ paciente_id: 10 });
    m.eliminar.mockResolvedValue({ ok: true });
    await hacer(q(TODO), { deshacer: h.deshacer }, {} as never);
    expect(m.eliminar).toHaveBeenCalledTimes(2);
  });
  it('si una falla no queda ninguna, y deshacer salta la que ya se borró', async () => {
    m.guardar.mockResolvedValueOnce({ tarea: { id: 90 } }).mockRejectedValueOnce(new Error('se cayó'));
    m.eliminar.mockResolvedValue({ ok: true });
    await expect(hacer(q(TODO), { pedido }, {} as never)).rejects.toThrow('se cayó');
    expect(m.eliminar.mock.calls.map((c) => c[1])).toEqual([{ id: 90 }]);
    m.eliminar.mockReset().mockRejectedValueOnce(new HttpError(404, 'La tarea ya no existe.')).mockResolvedValue({ ok: true });
    await hacer(q(TODO), { deshacer: { que: 'tareas_quitar', ids: [90, 91] } }, {} as never);
    expect(m.eliminar).toHaveBeenCalledTimes(2);
  });
  it('dos pacientes con el mismo nombre son dos tareas, y se distinguen', async () => {
    const t = tareasDe({ haz: 'tareas', titulo: 'Llamar a {paciente}', fecha: manana }, [cita(1, 10, 'Zutanita Ficticia'), { ...cita(2, 11, 'Zutanita Ficticia'), hora: '10:00' }]);
    expect(t.map((x) => [x.titulo, x.paciente])).toEqual([['Llamar a Zutanita Ficticia (cita de las 9:00 a. m.)', 10], ['Llamar a Zutanita Ficticia (cita de las 10:00 a. m.)', 11]]);
    m.guardar.mockResolvedValue({ tarea: { id: 90 } });
    await hacer(q(TODO), { pedido }, {} as never);
    expect(m.sql.filter(([s]) => s.includes('FROM agenda.tareas')).map(([s, p]) => [s.includes('paciente_id IS NOT DISTINCT'), p.p])).toEqual([[true, 10], [true, null]]);
  });
  it('sin permiso no, y nunca más de 20', async () => {
    await expect(hacer(q(['puede_usar_eco']), { pedido }, {} as never)).rejects.toThrow();
    expect(hacerEcoSchema.safeParse({ pedido: { que: 'tareas_crear', tareas: Array(21).fill(pedido.tareas[0]) } }).success).toBe(false);
  });
});

describe('cuándo ayuda la IA', () => {
  it('Eco contesta primero: lo que sabe no gasta', async () => {
    expect((await preguntarEco(q(TODO), { texto: '¿cuántas citas hay hoy?' })).aIa).toBeUndefined();
    expect((await preguntarEco(q(TODO), { texto: 'zafiro' })).aIa).toBeUndefined();
    expect(m.llamar).not.toHaveBeenCalled();
  });
  it('registrar a alguien no pasa sola: ese nombre todavía no se puede tapar', async () => {
    for (const texto of ['registra a yeraldin quimbaya y ponme una cita', 'crea un paciente nuevo yeraldin y dime cuándo hay espacio']) expect((await preguntarEco(q(TODO), { texto })).aIa).toBeUndefined();
  });
  it('lo que no entiende sí, salvo apagada, sin permiso o en manual', async () => {
    const texto = 'explícame el trámite zircónico del zafiro';
    expect((await preguntarEco(q(TODO), { texto })).aIa).toBe(true);
    expect((await preguntarEco(q(TODO.filter((p) => p !== 'puede_eco_ia')), { texto })).aIa).toBeUndefined();
    m.cfg.eco_ia_sola = '0';
    expect((await preguntarEco(q(TODO), { texto })).aIa).toBeUndefined();
    m.cfg = {};
    expect((await preguntarEco(q(TODO), { texto })).aIa).toBeUndefined();
  });
  it.each([['mira quién faltó ayer y créame una tarea para llamarlos', true], ['cuántas citas hay mañana y dime quién sigue', true], ['confirma la cita de las 10 y luego muéstrame las de mañana', true],
    ['recuérdame comprar guantes y marca el paquete', false], ['¿cómo creo una cita?', false], ['cuántas citas y pacientes hay', false], ['dónde está la caja y la agenda', false]])('%s', (t, si) => { expect(pideVarias(normalizar(t))).toBe(si); });
});
