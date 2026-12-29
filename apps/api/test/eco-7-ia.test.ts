/** eco-7 · La IA de pago: apagada de fábrica, con permiso y tope; qué sale de Ecognia, qué vuelve y qué se cobra. Sin red ni base. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ cfg: {} as Record<string, string>, clave: 'x', mes: 0, hoy: 0, sql: [] as [string, Record<string, unknown>][], pacientes: [] as string[], caeBase: false, llamar: vi.fn() }));
const anotarSql = (q: string, p: Record<string, unknown>) => { m.sql.push([q, p]); };
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (q: string, p: Record<string, unknown>) => { anotarSql(q, p); return q.includes('AS hoy') ? { mes: m.mes, hoy: m.hoy } : q.includes('INSERT INTO sistema.eco_ia_uso') ? { id: 5 } : q.includes('AS gastado') ? { preguntas: '3', gastado: '0.12', personas: '2' } : null; }),
  sel: vi.fn(async (q: string, p: { p?: string[] }) => { if (q.includes('clinico.pacientes')) { if (m.caeBase) throw new Error('sin base'); return (p.p ?? []).filter((x) => m.pacientes.includes(x)).map((x) => ({ p: x })); } return []; }),
  ej: vi.fn(async (q: string, p: Record<string, unknown>) => { anotarSql(q, p); return 1; }), num: vi.fn(async () => 0), tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
}));
vi.mock('@/lib/cifrado', () => ({ cifrar: (b: Buffer) => b, descifrar: (b: Buffer) => b }));
vi.mock('@/lib/env', () => ({ env: () => ({ JWT_ACCESS_SECRET: 'x'.repeat(32) }) }));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, t: string, public codigo?: string) { super(t); } } }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgNum: vi.fn(async (k: string, d: number) => Number(m.cfg[k] ?? d)), cfgTexto: vi.fn(async (k: string, d: string) => m.cfg[k] ?? d), cfg: vi.fn(async () => ''),
  cfgBool: vi.fn(async (k: string, d: boolean) => (k in m.cfg ? m.cfg[k] === '1' : d)), recargarConfig: vi.fn() }));
vi.mock('../src/modulos/evaluaciones/ia', () => ({ configIa: async () => ({ activa: false, proveedor: 'claude', clave: m.clave, modelo: 'claude-opus-5-5' }) }));
vi.mock('../src/modulos/pacs/ia/proveedor', () => ({ preguntar: m.llamar }));
vi.mock('../src/modulos/eco/datos-finanzas', () => Object.fromEntries(['comprobantes', 'disponible', 'estadoEcf', 'ganancia', 'gastado', 'itbisDe', 'porPagar', 'cobrado', 'facturado', 'porCobrar'].map((k) => [k, vi.fn()])));
vi.mock('../src/modulos/eco/semana', () => ({ semana: vi.fn() }));
vi.mock('@/lib/auth/estado', () => ({ olvidarEstado: vi.fn() }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));

const { HttpError } = await import('@/lib/http');
const { disponible, preguntarIa, recortar } = await import('../src/modulos/eco/ia');
const { guardarIa, leerIa } = await import('../src/modulos/eco/ia-ajustes');
const { costoUsd } = await import('../src/modulos/eco/ia-precio');
const { normalizar, plantillaBase } = await import('../src/modulos/usuarios/permisos');
const { registrarLog } = await import('../src/modulos/perfil/registro');

const q = (permisos: string[], rol = 'usuario') => ({ uid: 7, claims: { rol, permisos } }) as never;
const CON = ['puede_usar_eco', 'puede_eco_ia', 'puede_ver_citas', 'puede_crear_citas', 'puede_editar_citas'];
const responde = (texto: string, entrada = 5000, salida = 200) => m.llamar.mockResolvedValue({ texto, tokens: entrada + salida, entrada, salida });
const mandado = () => { const x = m.llamar.mock.calls[0]![1] as { system: string; turnos: { texto: string }[] }; return `${x.system}\n${x.turnos.map((t) => t.texto).join('\n')}`; };
const uso = (parte: string) => m.sql.filter(([s]) => s.includes('eco_ia_uso') && s.includes(parte));
beforeEach(() => { m.cfg = { eco_ia_activa: '1' }; m.clave = 'x'; m.mes = 0; m.hoy = 0; m.sql = []; m.pacientes = []; m.caeBase = false; m.llamar.mockReset(); vi.mocked(registrarLog).mockClear(); });

describe('quién puede', () => {
  it('apagada de fábrica, y nadie la recibe por la plantilla de su rol', async () => {
    m.cfg = {};
    expect(await disponible(q(CON))).toBeNull();
    for (const r of ['usuario', 'visor', 'admin']) expect(plantillaBase(r).puede_eco_ia).toBe(0);
    expect(normalizar({ puede_usar_eco: 0, puede_eco_ia: 1 }).puede_eco_ia).toBe(0);
  });
  it('pide el permiso, que esté encendida y que haya clave', async () => {
    expect(await disponible(q(CON))).toEqual({ internet: true, imagenes: false, sola: true });
    expect(await disponible(q(['puede_usar_eco']))).toBeNull();
    await expect(preguntarIa(q(['puede_usar_eco']), { texto: 'hola' })).rejects.toMatchObject({ status: 403 });
    m.clave = '';
    expect(await disponible(q(CON))).toBeNull();
    await expect(preguntarIa(q(CON), { texto: 'hola' })).rejects.toMatchObject({ codigo: 'ia_apagada' });
    expect(m.llamar).not.toHaveBeenCalled();
  });
});

describe('lo que sale de Ecognia', () => {
  it('la pregunta va sin nombres, cédulas ni correos, y solo con temas que esa persona puede ver', async () => {
    m.pacientes = ['zutanita'];
    responde('Con gusto.');
    await preguntarIa(q(CON), { texto: 'qué le digo a zutanita Pérez 001-1234567-8 ana@x.com si llega tarde' });
    const t = mandado();
    for (const x of ['zutanita', 'Pérez', '1234567', 'ana@x.com']) expect(t).not.toContain(x);
    expect(t).toContain('si llega tarde');
    expect(t).toContain('agenda.crear:');
    for (const x of ['ventas.cifras', 'finanzas.ganancia', 'nomina.calcular', 'usuarios.permisos']) expect(t).not.toContain(`${x}:`);
  });
  it('si no se pueden quitar los nombres, no sale nada ni se cobra', async () => {
    m.caeBase = true;
    await expect(preguntarIa(q(CON), { texto: 'algo de fulgencia' })).rejects.toThrow();
    expect(m.llamar).not.toHaveBeenCalled();
    expect(uso('INSERT')).toHaveLength(0);
  });
});

describe('lo que vuelve', () => {
  it('si halla el tema, contesta Eco con su guía y queda sugerido para enseñarlo', async () => {
    responde('ignorado <tema>agenda.mover</tema>');
    const r = await preguntarIa(q(CON), { texto: 'correr al señor para otro rato', turno: 44 });
    expect(r).toMatchObject({ resultado: 'respuesta', ia: 'ecognia', turno: null });
    expect(r.pasos.length).toBeGreaterThan(0);
    expect(r.texto).not.toContain('ignorado');
    expect(m.sql.some(([s, p]) => s.includes('eco_preguntas') && p.tema === 'agenda.mover' && p.turno === 44 && p.uid === 7)).toBe(true);
  });
  it('un tema que no puede ver, o inventado, no se enseña', async () => {
    for (const tema of ['finanzas.ganancia', 'no.existe']) {
      responde(`<tema>${tema}</tema>`);
      expect((await preguntarIa(q(CON), { texto: 'algo raro' })).resultado).toBe('no_entendida');
    }
  });
  it('conversa con lo hablado antes, y pone de nuevo los nombres que tapó', async () => {
    responde('Aquí está.\n<documento titulo="Carta">Estimado [nombre 1]: lo esperamos.</documento>');
    const r = await preguntarIa(q(CON), { texto: 'hazla más corta', hilo: [{ rol: 'user', texto: 'carta para Pedro Pérez' }, { rol: 'assistant', texto: 'Estimado Pedro Pérez: le escribo…' }] });
    expect(mandado()).not.toContain('Pedro');
    expect((m.llamar.mock.calls[0]![1] as { turnos: { rol: string }[] }).turnos.map((t) => t.rol)).toEqual(['user', 'assistant', 'user']);
    expect(r).toMatchObject({ ia: 'texto', texto: 'Aquí está.', documento: { titulo: 'Carta', contenido: 'Estimado Pedro Pérez: lo esperamos.' } });
  });
  it('los datos del centro los contesta Ecognia con el permiso de la persona, no la IA', async () => {
    responde('<ecognia/>');
    const r = await preguntarIa(q(CON), { texto: 'cuánto facturé este mes' });
    expect(r).toMatchObject({ ia: 'ecognia', resultado: 'sin_permiso' });
  });
  it('la imagen solo se ofrece si se puede crear, y las páginas consultadas llegan', async () => {
    m.llamar.mockResolvedValue({ texto: 'Mira.<imagen forma="vertical">un sol</imagen>', tokens: 1, entrada: 1, salida: 1, busquedas: 2, fuentes: [{ titulo: 'Fuente', url: 'https://x.com' }] });
    expect((await preguntarIa(q(CON), { texto: 'dibuja un sol' })).imagen).toBeUndefined();
    m.cfg.gemini_api_key = 'k';
    expect(await preguntarIa(q(CON), { texto: 'dibuja un sol' })).toMatchObject({ imagen: { descripcion: 'un sol', forma: 'vertical' }, fuentes: [{ url: 'https://x.com' }] });
    expect(Number(uso("'hecho'").at(-1)![1].c)).toBeGreaterThanOrEqual(0.02);
  });
  it('una conversación larga se recorta por lo más viejo', () => {
    const h = Array.from({ length: 6 }, (_, k) => ({ rol: k % 2 ? 'assistant' : 'user', texto: `${k}`.repeat(15_000) }));
    const r = recortar(h);
    expect(r[0]!.rol).toBe('user');
    expect(r.at(-1)!.texto[0]).toBe('5');
    expect(r.length).toBe(2);
  });
});

describe('lo que cuesta', () => {
  it('aparta lo máximo antes de preguntar y deja el costo real al contestar', async () => {
    responde('Con gusto.', 10_000, 1000);
    await preguntarIa(q(CON), { texto: 'algo' });
    const apartado = Number(uso('INSERT')[0]![1].costo), real = Number(uso("'hecho'")[0]![1].c);
    expect(real).toBeCloseTo(0.06, 6);
    expect(apartado).toBeGreaterThan(real);
    expect(costoUsd('modelo-nuevo', 1_000_000, 0)).toBe(10);
  });
  it('respeta el tope del mes y el de cada persona', async () => {
    m.mes = 9.99;
    await expect(preguntarIa(q(CON), { texto: 'algo' })).rejects.toMatchObject({ codigo: 'ia_tope_mes' });
    m.mes = 0; m.hoy = 50;
    await expect(preguntarIa(q(CON), { texto: 'algo' })).rejects.toMatchObject({ codigo: 'ia_tope_dia' });
    expect(m.llamar).not.toHaveBeenCalled();
  });
  it('si el proveedor la rechaza sin contestar no cuenta; si se cortó, queda lo apartado', async () => {
    m.llamar.mockRejectedValueOnce(new HttpError(502, 'clave', 'ia_clave'));
    await expect(preguntarIa(q(CON), { texto: 'algo' })).rejects.toMatchObject({ codigo: 'ia_clave' });
    expect(uso("'fallo'").at(-1)![0]).toContain('costo_usd = 0');
    m.llamar.mockRejectedValueOnce(new HttpError(502, 'corte', 'ia_conexion'));
    await expect(preguntarIa(q(CON), { texto: 'algo' })).rejects.toMatchObject({ codigo: 'ia_conexion' });
    expect(uso("SET estado = 'fallo'").at(-1)![0]).not.toContain('costo_usd = 0');
  });
});

describe('los ajustes', () => {
  const A = { activa: true, tope_mes: 15, tope_dia: 5, modelo: 'claude-haiku-5-5', internet: true, imagenes: false };
  it('solo el superadministrador los cambia, y queda en la bitácora', async () => {
    await expect(guardarIa(q(CON, 'admin'), A, {} as never)).rejects.toMatchObject({ status: 403 });
    expect(await guardarIa(q([], 'superadmin'), A, {} as never)).toMatchObject({ ok: true });
    expect(Object.fromEntries(m.sql.filter(([s]) => s.includes('sistema.configuracion')).map(([, p]) => [p.k, p.x]))).toEqual({ eco_ia_activa: '1', eco_ia_tope_mes: '15', eco_ia_tope_dia: '5', eco_ia_modelo: 'claude-haiku-5-5', eco_ia_internet: '1', eco_ia_imagenes: '0', eco_ia_sola: '1' });
    expect(registrarLog).toHaveBeenCalledTimes(1);
  });
  it('no se enciende sin clave, ni con un modelo fuera de la lista, ni sin tope', async () => {
    const s = q([], 'superadmin');
    await expect(guardarIa(s, { ...A, modelo: 'otro' }, {} as never)).rejects.toMatchObject({ codigo: 'modelo' });
    await expect(guardarIa(s, { ...A, tope_mes: 0 }, {} as never)).rejects.toThrow();
    m.clave = '';
    await expect(guardarIa(s, A, {} as never)).rejects.toMatchObject({ codigo: 'activa' });
  });
  it('el panel dice lo gastado y cuánto cuesta cada modelo, y nunca la clave', async () => {
    m.clave = 'secreta';
    const r = await leerIa();
    expect(r).toMatchObject({ con_clave: true, uso: { preguntas: 3, gastado: 0.12, personas: 2 }, modelo_general: 'claude-opus-5-5' });
    expect(r.modelos.every((x) => x.costo !== null)).toBe(true);
    expect(JSON.stringify(r)).not.toContain('secreta');
  });
});
