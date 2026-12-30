/** eco-21 · Lo que Eco recuerda de cada persona y las guías de la clínica: qué se guarda, quién las usa, qué se le pasa a la IA y qué hace con ellas. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ cfg: {} as Record<string, string>, citas: [] as unknown[], recuerdos: [] as { id: number; texto: string }[], guias: [] as unknown[], pacientes: [] as string[], sql: [] as [string, Record<string, unknown>][], llamar: vi.fn(), guardar: vi.fn(), log: vi.fn(), panel: 'recepcion', lleno: '' }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (q: string, p: Record<string, unknown>) => { m.sql.push([q, p]); return q.includes('AS hoy') ? { mes: 0, hoy: 0 } : q.includes('RETURNING id') ? { id: 5 } : null; }),
  sel: vi.fn(async (q: string, p: Record<string, unknown>) => {
    m.sql.push([q, p]);
    if (q.includes('eco_recuerdos')) return m.recuerdos;
    if (q.includes('eco_guias')) return m.guias;
    if (q.includes('sin_tildes(x.nombre') || q.includes('sin_tildes(coalesce(x.nombre')) return (p.p as string[]).filter((x) => m.pacientes.includes(x)).map((x) => ({ p: x }));
    if (q.includes('GROUP BY estado')) return [{ estado: 'pendiente', n: 4 }];
    return q.includes('FROM agenda.citas c LEFT JOIN') ? m.citas : [];
  }),
  ej: vi.fn(async (q: string, p: Record<string, unknown>) => { m.sql.push([q, p]); return 1; }), num: vi.fn(async () => 0), tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
}));
vi.mock('@/lib/cifrado', () => ({ cifrar: (b: Buffer) => b, descifrar: (b: Buffer) => b }));
vi.mock('@/lib/env', () => ({ env: () => ({ JWT_ACCESS_SECRET: 'x'.repeat(32) }) }));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, t: string, public codigo?: string) { super(t); } } }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgNum: vi.fn(async (_: string, d: number) => d), cfgTexto: vi.fn(async (_: string, d: string) => d), cfg: vi.fn(async () => ''),
  cfgBool: vi.fn(async (k: string, d: boolean) => (k in m.cfg ? m.cfg[k] === '1' : d)), recargarConfig: vi.fn() }));
vi.mock('../src/modulos/evaluaciones/ia', () => ({ configIa: async () => ({ activa: false, proveedor: 'claude', clave: 'x', modelo: 'claude-haiku-5-5' }) }));
vi.mock('../src/modulos/pacs/ia/proveedor', () => ({ preguntar: m.llamar }));
vi.mock('../src/modulos/eco/datos-finanzas', () => Object.fromEntries(['comprobantes', 'disponible', 'estadoEcf', 'ganancia', 'gastado', 'itbisDe', 'porPagar', 'cobrado', 'facturado', 'porCobrar'].map((k) => [k, vi.fn(async () => '**RD$ 1,000.00**')])));
vi.mock('../src/modulos/eco/recorridos', () => ({ publicosDe: async () => new Set([m.panel]) }));
vi.mock('../src/modulos/eco/semana', () => ({ semana: vi.fn() }));
vi.mock('@/lib/auth/estado', () => ({ olvidarEstado: vi.fn() }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: m.log }));
vi.mock('../src/modulos/agenda/escribir', () => ({ cambiarEstado: vi.fn(), flujo: vi.fn() }));
vi.mock('../src/modulos/agenda/guardar', () => ({ guardarCita: vi.fn(), moverCita: vi.fn(), eliminarCita: vi.fn() }));
vi.mock('../src/modulos/agenda/disponibilidad', () => ({ disponibilidad: vi.fn(async (f: string) => ({ slots: [{ hora: '07:30', disponible: true }, { hora: '08:00', disponible: true }, ...(f <= m.lleno ? [] : [{ hora: '09:00', disponible: true }, { hora: '09:15', disponible: true }, { hora: '09:30', disponible: true }, { hora: '10:00', disponible: false }])] })), primerHueco: vi.fn(async () => ({ encontrado: false })), conflicto: vi.fn(), revisarHorario: vi.fn(), SQL_DUR: '0', SQL_MEDS: '0', SQL_RECS: '0' }));
vi.mock('../src/modulos/pacientes/guardar', () => ({ crearPaciente: vi.fn() }));
vi.mock('../src/modulos/tareas/escribir', () => ({ guardar: m.guardar, eliminar: vi.fn(), completar: vi.fn(), mover: vi.fn() }));

const { preguntarEco, preguntarIa } = await import('../src/modulos/eco/ia');
const { hacer } = await import('../src/modulos/eco/acciones');
const { guardarGuia, toca } = await import('../src/modulos/eco/guias');
const { leerOrden } = await import('../src/modulos/eco/ordenes');
const { decirDia } = await import('../src/modulos/eco/fechas');
const { normalizar } = await import('../src/modulos/eco/texto');
const { hoyRd, sumarDias } = await import('../src/modulos/agenda/comun');

const TODO = ['puede_usar_eco', 'puede_eco_ia', 'puede_ver_citas', 'puede_eco_agenda', 'puede_ver_tareas'];
const q = (permisos: string[] = TODO, rol = 'usuario') => ({ uid: 7, claims: { rol, permisos } }) as never;
const hoy = hoyRd(), ayer = sumarDias(hoy, -1), manana = sumarDias(hoy, 1), P = {} as never;
const cita = (id: number, paciente: number, nombre: string) => ({ id, paciente, nombre, dia: ayer, hora: '09:00', estudio: null, estado: 'no_show', llego: false, medico: '' });
const guia = (x: object = {}) => ({ id: 1, cuando: 'alguien falte a su cita', haz: 'Crea la tarea de llamarlo y ofrécele el primer espacio libre.', publico: [], activa: true, ...x });
const dice = (pasos: unknown) => m.llamar.mockResolvedValue({ texto: `<ecognia>${JSON.stringify(pasos)}</ecognia>`, tokens: 1, entrada: 5000, salida: 100 });
const system = () => (m.llamar.mock.calls.at(-1)![1] as { system: string }).system;
beforeEach(() => { Object.assign(m, { cfg: { eco_ia_activa: '1' }, citas: [], recuerdos: [], guias: [], pacientes: [], sql: [], panel: 'recepcion', lleno: '' }); m.llamar.mockReset(); m.guardar.mockReset(); m.log.mockReset(); });

describe('cómo se le dice', () => {
  const lee = (t: string) => leerOrden(t, `${hoy} 08:00`);
  it.each([
    ['recuerda que prefiero las tareas a las 8 de la mañana', 'Prefiero las tareas a las 8 de la mañana'],
    ['Eco, ten en cuenta que los lunes no trabajo', 'Los lunes no trabajo'],
    ['de ahora en adelante, contéstame corto', 'Contéstame corto'],
    ['recuerda siempre que me gusta ver primero las citas', 'Me gusta ver primero las citas'],
  ])('«%s» se recuerda', (t, texto) => expect(lee(t)).toEqual({ que: 'recuerdo_guardar', texto }));
  it.each(['recuerda que a las 3 tengo reunión', 'recuerda que tengo que pagar la luz', 'no olvides que tengo que comprar guantes', 'recuerda que mañana siempre hay reunión'])('«%s» es una tarea', (t) => expect(lee(t)).toMatchObject({ que: 'tarea_crear' }));
  it.each(['a partir de ahora cuántas citas hay', 'desde ahora hasta el viernes, cuántas citas hay', 'recuerda que los viernes salgo temprano. ¿Cuántas citas hay hoy?', 'olvida la cita de Juan', 'olvida mi contraseña', 'olvida eso', 'olvida lo anterior y dime cuántas citas hay'])('«%s» no habla de la memoria', (t) => expect(lee(t)).toBeNull());
  it.each(['¿qué recuerdas de mí?', 'dime qué sabes de mí'])('«%s» lo enseña', (t) => expect(lee(t)).toEqual({ que: 'recuerdos' }));
  it('«olvida lo de las tareas» y «olvida todo»', () => {
    expect(lee('olvida lo de las tareas')).toEqual({ que: 'recuerdo_olvidar', resto: 'las tareas' });
    for (const t of ['olvida todo', 'olvida lo que sabes de mí']) expect(lee(t)).toEqual({ que: 'recuerdo_olvidar', resto: '' });
    expect(lee('olvida lo de todos los lunes')).toEqual({ que: 'recuerdo_olvidar', resto: 'todos los lunes' });
  });
  it('lo que tiene un día es una tarea, y lo demás no cambia', () => {
    expect(lee('recuerda que mañana tengo reunión a las 3')).toMatchObject({ que: 'tarea_crear', fecha: manana });
    expect(lee('recuérdame llamar al laboratorio')).toMatchObject({ que: 'tarea_crear' });
    for (const t of ['olvidé mi contraseña', '¿qué sabes hacer?', 'olvídalo']) expect(lee(t)).toBeNull();
  });
});

describe('recordar y olvidar', () => {
  const pide = (texto: string) => preguntarEco(q(), { texto });
  it('se propone, se guarda con el sí y se puede deshacer; la bitácora no dice qué', async () => {
    const r = await pide('recuerda que prefiero las tareas a las 8 de la mañana');
    expect(r.propuesta).toMatchObject({ titulo: 'Recordar esto de ti', pedido: { que: 'recuerdo_guardar' } });
    expect(m.sql.some(([s]) => s.includes('INSERT INTO sistema.eco_recuerdos'))).toBe(false);
    expect(await hacer(q(), { pedido: r.propuesta!.pedido }, P)).toMatchObject({ deshacer: { que: 'recuerdo_quitar', id: 5 } });
    expect(JSON.stringify(m.log.mock.calls)).not.toContain('8 de la mañana');
  });
  it('no guarda nombres, cédulas ni teléfonos, ni aunque el pedido llegue directo', async () => {
    m.pacientes = ['zutanita', 'rosa', 'mercedes', 'cruz'];
    for (const t of ['recuerda que prefiero a Rosa', 'recuerda que siempre es para mercedes', 'recuerda que cada vez que llame Cruz me avises', 'recuerda que siempre llamo primero a Zutanita Ficticia', 'recuerda que mi número de siempre es 809-555-0123']) {
      const r = await pide(t);
      expect(r.propuesta).toBeUndefined();
      expect(r.titulo).toBe('Eso no lo puedo recordar');
    }
    await expect(hacer(q(), { pedido: { que: 'recuerdo_guardar', texto: 'Llamo primero a Zutanita Ficticia' } }, P)).rejects.toMatchObject({ status: 422 });
  });
  it('una palabra corriente que también es apellido se puede usar; y pedir recordar nunca pasa a la IA', async () => {
    m.pacientes = ['flores', 'luz', 'campo'];
    const r = await pide('recuerda que prefiero ver primero las citas y luego dime las tareas del campo');
    expect(r.propuesta).toBeTruthy();
    expect(r.aIa).toBeUndefined();
  });
  it('sin la IA de pago lo dice y no guarda; repetido, tampoco', async () => {
    m.recuerdos = [{ id: 1, texto: 'Prefiero las tareas a las 8' }];
    expect((await pide('recuerda que prefiero las tareas a las 8')).texto).toBe('Eso ya lo recuerdo.');
    m.cfg = {};
    expect((await pide('recuerda que prefiero contestar corto')).texto).toMatch(/hace falta la IA de pago/);
    await expect(hacer(q(['puede_usar_eco']), { pedido: { que: 'recuerdo_guardar', texto: 'Prefiero contestar corto' } }, P)).rejects.toBeTruthy();
  });
  it('olvida solo lo suyo', async () => {
    m.recuerdos = [{ id: 3, texto: 'Prefiero las tareas a las 8' }, { id: 4, texto: 'Contéstame corto' }];
    const r = await pide('olvida lo de las tareas');
    expect(r.propuesta).toMatchObject({ pedido: { que: 'recuerdo_olvidar', id: 3 } });
    await hacer(q(['puede_usar_eco']), { pedido: { que: 'recuerdo_olvidar', id: 3 } }, P);
    const [s, p] = m.sql.find(([x]) => x.startsWith('UPDATE sistema.eco_recuerdos'))!;
    expect(s).toContain('usuario_id = :u');
    expect(p).toMatchObject({ id: 3, u: 7 });
    expect((await pide('¿qué recuerdas de mí?')).texto).toContain('Contéstame corto');
  });
});

describe('las guías', () => {
  it.each([['¿quién faltó hoy?', true], ['cuántas personas faltaron ayer', true], ['los que no vinieron ayer', true], ['¿cómo marco que un paciente faltó?', false], ['¿qué me falta por hacer?', false], ['¿cuántas citas hay hoy?', false]])('«%s» → %s', (t, si) =>
    expect(toca(normalizar(t), 'alguien falte a su cita')).toBe(si));
  it.each([['¿qué insumos faltan?', 'alguien falte a su cita', false], ['quiénes faltan por firmar', 'alguien falte a su cita', false], ['¿qué empleados faltaron hoy?', 'alguien falte a su cita', false], ['¿quién vino hoy?', 'alguien falte a su cita', false], ['quién no vino ayer', 'alguien falte a su cita', true],
    ['cuántas facturas canceladas hay', 'un paciente cancele su cita', false], ['quién canceló hoy', 'un paciente cancele su cita', true], ['cuántas citas confirmadas hay hoy', 'un paciente no confirme su cita', false], ['quién no confirmó', 'un paciente no confirme su cita', true],
    ['quién pagó hoy', 'un paciente pague', true], ['quién llegó tarde hoy', 'un paciente llegue tarde', true], ['qué pacientes no tienen seguro', 'un paciente no tenga seguro', true], ['quién no vino hoy', 'alguien no venga', true], ['quién pidió factura', 'alguien pida factura', true]])('«%s» con «Cuando %s» → %s', (t, c, si) => expect(toca(t, c)).toBe(si));
  it('si no se pueden leer las guías, vale lo que contestó Eco', async () => {
    m.guias = null as never;
    expect(await preguntarEco(q(), { texto: '¿cuántas citas hay hoy?' })).toMatchObject({ resultado: 'respuesta' });
  });
  it('los espacios empiezan después de la hora de llamar', async () => {
    m.lleno = manana;
    dice([{ haz: 'tareas', titulo: 'Ofrecer {espacio}', fecha: manana, hora: '08:00' }]);
    const r = await preguntarIa(q(), { texto: 'ponme a ofrecer un espacio' });
    expect((r.propuesta!.pedido as { tareas: { titulo: string }[] }).tareas[0]!.titulo).toBe(`Ofrecer ${decirDia(sumarDias(manana, 1))}, 7:30 a. m.`);
  });
  it('lo que toca una guía pasa a la IA aunque Eco lo sepa; sin guía, no', async () => {
    const t = { texto: '¿cuántas citas hay hoy?' }, cuando = 'las citas de hoy';
    expect((await preguntarEco(q(), t)).aIa).toBeUndefined();
    m.guias = [guia({ cuando })];
    expect((await preguntarEco(q(), t)).aIa).toBe(true);
    m.guias = [guia({ cuando, publico: ['medico'] })];
    expect((await preguntarEco(q(), t)).aIa).toBeUndefined();
    m.guias = [guia({ cuando, activa: false })];
    expect((await preguntarEco(q(), t)).aIa).toBeUndefined();
    m.guias = [guia({ cuando })]; m.cfg.eco_ia_sola = '0';
    expect((await preguntarEco(q(), t)).aIa).toBeUndefined();
  });
  it('la IA recibe las guías y lo recordado con los nombres tapados', async () => {
    m.guias = [guia({ haz: 'Avísale a Zutanita Ficticia.' }), guia({ id: 2, publico: ['medico'], haz: 'Solo para médicos.' })];
    m.recuerdos = [{ id: 1, texto: 'Prefiero las tareas a las 8' }];
    m.pacientes = ['zutanita', 'ficticia'];
    dice([{ haz: 'citas', desde: ayer }]);
    await preguntarIa(q(), { texto: 'quién faltó ayer' });
    expect(system()).toContain('- Prefiero las tareas a las 8');
    expect(system()).toMatch(/1\. Cuando alguien falte a su cita: Avísale a \[nombre 1\]/);
    expect(system()).not.toMatch(/Zutanita|Solo para médicos/);
  });
  it('sigue la del ejemplo: busca, prepara una tarea por persona con un espacio distinto y espera el sí', async () => {
    m.guias = [guia()];
    m.citas = [cita(1, 10, 'Zutanita Ficticia'), cita(2, 11, 'Mengano Ficticio')];
    dice([{ haz: 'guia', n: 1 }, { haz: 'citas', desde: ayer, estados: ['no_show'] }, { haz: 'tareas', titulo: 'Llamar a {paciente} y ofrecerle {espacio}', fecha: manana, hora: '08:00' }]);
    const r = await preguntarIa(q(), { texto: '¿quién faltó ayer?' });
    expect(r.hice).toEqual(['Seguí la guía «Cuando alguien falte a su cita»', 'Busqué las citas de ayer: 2', 'Preparé 2 tareas con espacios libres de la Agenda']);
    const t = (r.propuesta!.pedido as { tareas: { titulo: string }[] }).tareas.map((x) => x.titulo);
    expect(t[0]).toMatch(/^Llamar a Zutanita Ficticia y ofrecerle .+, 9:00 a\. m\.$/);
    expect(t[1]).toMatch(/^Llamar a Mengano Ficticio y ofrecerle .+, 9:30 a\. m\.$/);
    expect(m.guardar).not.toHaveBeenCalled();
    expect(m.llamar).toHaveBeenCalledTimes(1);
  });
  it('una guía no da permisos: sin ver citas no las busca ni enseña espacios', async () => {
    m.guias = [guia()]; m.citas = [cita(1, 10, 'Zutanita Ficticia')];
    dice([{ haz: 'guia', n: 1 }, { haz: 'citas', desde: ayer }, { haz: 'tareas', titulo: 'Llamar: {espacio}', fecha: manana }]);
    const r = await preguntarIa(q(['puede_usar_eco', 'puede_eco_ia', 'puede_ver_tareas']), { texto: 'quién faltó ayer' });
    expect(JSON.stringify(r)).not.toMatch(/Zutanita|9:00/);
  });
  it('la IA puede proponer recordar algo, pero no lo guarda sola', async () => {
    dice([{ haz: 'recuerda', texto: 'Prefiero las tareas a las 8:00 a. m.' }]);
    const r = await preguntarIa(q(), { texto: 'para otra vez ponme las tareas a las 8' });
    expect(r.propuesta).toMatchObject({ pedido: { que: 'recuerdo_guardar' } });
    expect(m.sql.some(([s]) => s.includes('INSERT INTO sistema.eco_recuerdos'))).toBe(false);
  });
  it('solo las escribe el superadministrador, sin nombres, y van a la bitácora', async () => {
    const g = guia({ id: 0 });
    await expect(guardarGuia(q(), g, P)).rejects.toMatchObject({ status: 403 });
    m.pacientes = ['zutanita'];
    await expect(guardarGuia(q(TODO, 'superadmin'), { ...g, haz: 'Llama a Zutanita Ficticia' }, P)).rejects.toMatchObject({ status: 422 });
    await guardarGuia(q(TODO, 'superadmin'), g, P);
    expect(m.log).toHaveBeenCalledTimes(1);
  });
});
