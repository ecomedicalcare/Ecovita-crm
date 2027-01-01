/** Plan de mejoras de la IA, ronda 1 · Qué sale de PACS, el tope por módulo y la IA de respaldo. Nombres ficticios, sin red ni base. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ cfg: {} as Record<string, string>, mes: 0, antes: 0, ahora: 0, sql: [] as [string, Record<string, unknown>][], pacientes: [] as string[], caeBase: false, llamar: vi.fn(), correo: vi.fn(), claves: {} as Record<string, string> }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (q: string, p: Record<string, unknown>) => { m.sql.push([q, p]); return q.includes('AS hoy') ? { mes: m.mes, hoy: 0 } : q.includes('INSERT INTO sistema.configuracion') ? { clave: 'x' } : q.includes('AS antes') ? { antes: m.antes, ahora: m.ahora } : q.includes('INSERT INTO sistema.eco_ia_uso') ? { id: m.sql.length } : null; }),
  sel: vi.fn(async (q: string, p: { p?: string[] }) => { if (!q.includes('clinico.pacientes')) return []; if (m.caeBase) throw new Error('sin base'); return (p.p ?? []).filter((x) => m.pacientes.includes(x)).map((x) => ({ p: x })); }),
  ej: vi.fn(async (q: string, p: Record<string, unknown>) => { m.sql.push([q, p]); return 1; }), num: vi.fn(async () => 0), tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, t: string, public codigo?: string) { super(t); } } }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgNum: vi.fn(async (k: string, d: number) => Number(m.cfg[k] ?? d)), cfgTexto: vi.fn(async (k: string, d: string) => m.cfg[k] ?? d), cfgBool: vi.fn(async (_: string, d: boolean) => d) }));
vi.mock('../src/modulos/evaluaciones/ia', () => ({ deProveedor: async (p: { k: string }) => ({ activa: false, proveedor: p.k, clave: m.claves[p.k] ?? '', modelo: 'gemini-3.8-flash' }) }));
vi.mock('../src/modulos/pacs/ia/proveedor', () => ({ preguntar: m.llamar }));
vi.mock('../src/modulos/respaldos/aviso', () => ({ avisarPorCorreo: m.correo, correoAviso: async () => 'a@b.c' }));

const { HttpError } = await import('@/lib/http');
const { taparClinico } = await import('../src/modulos/ia/tapar-clinico');
const { preguntarPacs, conMarca } = await import('../src/modulos/pacs/ia/llamar');

const ELLA = { nombre: 'Yokasti Marisela', apellido: 'Paredes Almánzar', cedula: '001-1234567-8', pasaporte: 'RD5558123' };
const q = { uid: 7, claims: { rol: 'usuario', permisos: [] } } as never;
const claude = { activa: false, proveedor: 'claude' as const, clave: 'x', modelo: 'claude-opus-5-6' };
const tapa = async (t: string, e = ELLA) => (await taparClinico([t], [], e)).propios[0]!;
const pedir = (texto: string) => preguntarPacs(q, claude, ELLA, { system: 'Reglas', turnos: [{ rol: 'user', texto }] });
const falla = (codigo: string) => Object.assign(new HttpError(502, 'falló'), { codigo });
const sql = (parte: string) => m.sql.filter(([s]) => s.includes(parte));
beforeEach(() => { m.cfg = {}; m.claves = {}; m.mes = 0; m.antes = 0; m.ahora = 0; m.sql = []; m.pacientes = []; m.caeBase = false; m.llamar.mockReset().mockImplementation(async (_c: unknown, x: { turnos: { texto: string }[] }) => ({ texto: x.turnos.at(-1)!.texto, tokens: 300, entrada: 200, salida: 100 })); m.correo.mockClear(); });

describe('qué se tapa en un informe', () => {
  it('el paciente del estudio, escrito como sea, y sus documentos', async () => {
    const t = await tapa('Paciente Yokasti Paredes, cédula 00112345678, pasaporte rd5558123, tel. 809-555-1234.\nYOKASTI MARISELA PAREDES ALMANZAR refiere dolor. Almánzar trae placas. yokasti vuelve en junio.');
    for (const x of [/yokasti/i, /paredes/i, /alm[aá]nzar/i, /1234567/, /rd5558123/i, /555-1234/]) expect(t).not.toMatch(x);
    expect(t).toContain('refiere dolor');
    expect(t).toContain('en junio');
  });
  it('otras personas: el colega, el familiar y el nombre raro con apellido conocido', async () => {
    m.pacientes = ['almonte'];
    const t = await tapa('Comentado con el Dr. Ramírez. La madre, Juana Pérez, estuvo presente. Comparar con Wandriel Almonte. Sr. Quezadilla avisado.');
    for (const x of ['Ramírez', 'Juana', 'Pérez', 'Wandriel', 'Almonte', 'Quezadilla']) expect(t).not.toContain(x);
  });
  it('lo clínico sale entero aunque haya pacientes con esos apellidos', async () => {
    m.pacientes = ['paredes', 'cuello', 'espinal', 'delgado', 'blanco', 'mayor', 'baker', 'rosa', 'luz', 'cabeza', 'medio', 'leve', 'nodulo', 'vesicula', 'quiste', 'douglas', 'contenido', 'engrosadas'];
    for (const t of ['Vesícula de paredes delgadas, sin cálculos. Paredes engrosadas de 4 mm.', 'Cuello uterino sin lesiones. Canal espinal de calibre normal. Intestino delgado sin dilatación.',
      'Signo de Murphy negativo. Quiste de Baker de 3 x 2 cm. Líquido en fondo de saco de Douglas.', 'Lesión Bosniak II; Fleischner: control a 12 meses. Enfermedad de Crohn conocida.',
      'Diámetro mayor de 12 mm en el tercio medio del lóbulo derecho. Nódulo de contenido mixto.', 'Paciente Femenino de 45 años. Paciente: 45 años, Femenino', 'HIGADO DE TAMAÑO NORMAL. VESICULA DE PAREDES DELGADAS. CUELLO SIN ADENOPATIAS.',
      'Doppler Color: vena Porta permeable, velocidad 120-1500 cm/s. Control en 3 meses.']) expect(await tapa(t, { ...ELLA, apellido: 'Almánzar' })).toBe(t);
  });
  it('guiones, nombres cortos, errores de tecleo y formas raras de la cédula y el teléfono', async () => {
    m.pacientes = ['quezadilla', 'almonte'];
    const ella = { nombre: 'Xiolani', apellido: 'Quezadilla-Almonte Wu', cedula: '00112345678', pasaporte: 'RD5558123' };
    const t = await tapa('Quezadilla-Almonte refiere dolor. Wu refiere dolor. Xiolany vino. Cédula 001.1234567.8, 001 123 4567 8, 001‑1234567‑8. RD 5558123, rd-5558123. 809‑555‑1234. Exp. 00123.', ella);
    for (const x of [/quezadilla/i, /almonte/i, /Wu/, /Xiolan/, /4567/, /5558123/, /555/, /00123/]) expect(t).not.toMatch(x);
  });
  it('tras un título va una persona, aunque su apellido sea de un signo; y las palabras corrientes juntas', async () => {
    for (const [t, no] of [['Visto por el Dr. Wilson ayer', 'Wilson'], ['Informa la Dra. Rosa Blanco', 'Blanco'], ['Dr. J. Quezadilla conforme', 'Quezadilla'], ['avisada la dra. quezadilla', 'quezadilla'],
      ['DRA. QUEZADILLA INFORMA NODULO SOLIDO', 'QUEZADILLA'], ['Trae a su madre Rosa Delgado', 'Delgado'], ['Paciente: Xiolani Quezadilla, 45 años', 'Xiolani'], ['juan con dolor', 'juan']] as const) expect(await tapa(t), t).not.toContain(no);
    for (const t of ['Paciente Hipertenso y Diabético', 'Paciente Oncológica en control', 'Paciente Politraumatizado', 'Paciente Asmática', 'Paciente Embarazada de 20 semanas']) expect(await tapa(t)).toBe(t);
    expect(await tapa('Atendida por Paciente Federico Quezadilla')).not.toContain('Quezadilla');
    expect(await tapa('el doctor indica control; Paciente: Femenino, 45 años')).toBe('el doctor indica control; Paciente: Femenino, 45 años');
  });
  it('el paciente se apellida como una parte del cuerpo: el hallazgo se entiende', async () => {
    expect(await tapa('Paredes engrosadas. Vesícula de paredes lisas.')).toBe('Paredes engrosadas. Vesícula de paredes lisas.');
    expect(await tapa('Cabeza de páncreas normal', { ...ELLA, apellido: 'Cabeza' })).toBe('Cabeza de páncreas normal');
    expect(await tapa('Paredes refiere dolor')).toBe('[nombre 1] refiere dolor');
    expect(await tapa('Traída del Hospital Santo Domingo. Volumen 100-2000 UI')).toBe('Traída del Hospital Santo Domingo. Volumen 100-2000 UI');
  });
  it('ninguna guía ni caso del banco cambia al taparse', async () => {
    const { BANCO_IA, BIBLIOTECA_IA } = await import('@ecovita/shared');
    for (const t of [...BIBLIOTECA_IA.map((g) => `${g.titulo} — ${g.fuente}: ${g.texto}`), ...BANCO_IA.map((c) => `${c.tipo}. ${c.pedido}`)]) expect(await tapa(t)).toBe(t);
  });
  it('un informe en mayúsculas también esconde el nombre', async () => {
    expect(await tapa('PACIENTE JUANA PEREZ PRESENTA VESICULA DE PAREDES DELGADAS', { ...ELLA, nombre: 'Juana', apellido: 'Pérez' })).toBe('PACIENTE [nombre 1] PRESENTA VESICULA DE PAREDES DELGADAS');
  });
});

describe('el asistente del informe', () => {
  it('manda las marcas y devuelve los datos reales; el registro dice cuántos, nunca cuáles', async () => {
    const r = await pedir('{"a":"Yokasti Paredes con nódulo de 8 mm, 809-555-1234"}');
    expect(JSON.stringify(m.llamar.mock.calls[0]![1])).not.toMatch(/Yokasti|Paredes|555-1234/);
    expect(r.texto).toBe('{"a":"Yokasti Paredes con nódulo de 8 mm, 809-555-1234"}');
    expect(() => JSON.parse(r.texto)).not.toThrow();
    expect(conMarca(r.crudo)).toBe(true);
    const [, p] = sql('INSERT INTO sistema.eco_ia_uso')[0]!;
    expect(p).toMatchObject({ uid: 7, modulo: 'pacs', tapados: 2 });
    expect(JSON.stringify(m.sql.filter(([s]) => s.includes('eco_ia_uso')))).not.toContain('Yokasti');
  });
  it('si no se pueden buscar los nombres, no sale nada', async () => {
    m.caeBase = true;
    await expect(pedir('Nódulo sólido de 8 mm')).rejects.toThrow('sin base');
    expect(m.llamar).not.toHaveBeenCalled();
  });
});

describe('el tope de cada módulo', () => {
  it('cuenta solo lo de PACS y, al llegar, no llama a la IA y avisa', async () => {
    m.mes = 29.99;
    await expect(pedir('Nódulo')).rejects.toMatchObject({ status: 429, codigo: 'ia_tope_mes' });
    expect(m.llamar).not.toHaveBeenCalled();
    expect(sql('AS hoy')[0]![0]).toContain('WHERE modulo = :modulo');
    await vi.waitFor(() => expect(m.correo).toHaveBeenCalledWith('ia_tope:pacs', expect.any(String), expect.any(String)));
    m.cfg = { ia_tope_pacs: '60' };
    await expect(pedir('Nódulo')).resolves.toBeTruthy();
  });
  it('deja el costo real y avisa una vez, al cruzar el 80 %', async () => {
    m.antes = 23.9; m.ahora = 24.1;
    await pedir('Nódulo');
    expect(sql("estado = 'hecho', entrada")[0]![1]).toMatchObject({ e: 200, s: 100, c: 0.0028 });
    await vi.waitFor(() => expect(m.correo).toHaveBeenCalledWith('ia_aviso:pacs', expect.stringContaining('80 %'), expect.any(String)));
    m.correo.mockClear(); m.antes = 24.1; m.ahora = 24.2;
    await pedir('Nódulo'); await new Promise((r) => setTimeout(r, 5));
    expect(m.correo).not.toHaveBeenCalled();
  });
});

describe('la IA de respaldo', () => {
  const primeraFalla = (c: string) => m.llamar.mockRejectedValueOnce(falla(c));
  it('apagada de fábrica: si la principal falla, se dice', async () => {
    primeraFalla('ia_saldo'); m.claves = { gemini: 'y' };
    await expect(pedir('Nódulo')).rejects.toMatchObject({ codigo: 'ia_saldo' });
    expect(m.llamar).toHaveBeenCalledTimes(1);
  });
  it('sin saldo sigue con la otra, también con los nombres tapados, y cada una queda en su fila', async () => {
    m.cfg = { ia_respaldo: 'gemini' }; m.claves = { gemini: 'y' }; primeraFalla('ia_saldo');
    const r = await pedir('Yokasti Paredes: nódulo');
    expect(r.c.proveedor).toBe('gemini');
    expect(JSON.stringify(m.llamar.mock.calls[1])).not.toContain('Yokasti');
    expect(sql('INSERT INTO sistema.eco_ia_uso').map(([, p]) => p.proveedor)).toEqual(['claude', 'gemini']);
    expect(sql("estado = 'fallo'")[0]![0]).toContain('costo_usd = 0');
  });
  it('un modelo que ya no existe no gasta del tope', async () => {
    primeraFalla('ia_pedido');
    await expect(pedir('Nódulo')).rejects.toMatchObject({ codigo: 'ia_pedido' });
    expect(sql("estado = 'fallo'")[0]![0]).toContain('costo_usd = 0');
  });
  it('no insiste si la IA no quiso contestar, ni sin clave de la otra', async () => {
    m.cfg = { ia_respaldo: 'gemini' }; m.claves = { gemini: 'y' }; primeraFalla('ia_rechazo');
    await expect(pedir('Nódulo')).rejects.toMatchObject({ codigo: 'ia_rechazo' });
    m.claves = {}; primeraFalla('ia_saturada');
    await expect(pedir('Nódulo')).rejects.toMatchObject({ codigo: 'ia_saturada' });
    expect(m.llamar).toHaveBeenCalledTimes(2);
  });
});
