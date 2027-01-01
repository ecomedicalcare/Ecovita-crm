/** eco-7b · La IA de pago como una IA completa: lo que se tapa y vuelve, las marcas, las imágenes y el formato del documento. Sin red ni base. */
import { bloquesDe, sinMarcas, trozosDe } from '@ecovita/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ pacientes: [] as string[], cfg: {} as Record<string, string>, sql: [] as [string, Record<string, unknown>][], mes: 0, caeBase: false }));
vi.mock('@/lib/cifrado', () => ({ cifrar: (b: Buffer) => b, descifrar: (b: Buffer) => b }));
vi.mock('@/lib/env', () => ({ env: () => ({ JWT_ACCESS_SECRET: 'x'.repeat(32) }) }));
vi.mock('@/lib/pg', () => ({
  sel: vi.fn(async (_: string, p: { p: string[] }) => { if (m.caeBase) throw new Error('sin base'); const t = new Set(m.pacientes.flatMap((x) => x.split(' '))); return p.p.filter((x) => t.has(x)).map((x) => ({ p: x })); }),
  uno: vi.fn(async (q: string, p: Record<string, unknown>) => { m.sql.push([q, p]);
    if (q.includes('@>')) return m.pacientes.some((x) => (p.n as string[]).every((n) => x.split(' ').includes(n))) ? { si: 1 } : null;
    return q.includes('AS hoy') ? { mes: m.mes, hoy: 0 } : { id: 9 }; }),
  ej: vi.fn(async (q: string, p: Record<string, unknown>) => { m.sql.push([q, p]); return 1; }), tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, t: string, public codigo?: string) { super(t); } } }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgTexto: vi.fn(async (k: string, d: string) => m.cfg[k] ?? d), cfgNum: vi.fn(async (_: string, d: number) => d), cfgBool: vi.fn(async (k: string, d: boolean) => (k in m.cfg ? m.cfg[k] === '1' : d)), recargarConfig: vi.fn() }));
vi.mock('../src/modulos/evaluaciones/ia', () => ({ configIa: async () => ({ activa: false, proveedor: 'claude', clave: 'x', modelo: 'claude-opus-5-5' }) }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));
vi.mock('@/lib/auth/estado', () => ({ olvidarEstado: vi.fn() }));

const { tapar } = await import('../src/modulos/eco/tapar');
const { leerMarcas } = await import('../src/modulos/eco/ia-marcas');
const { crearImagen, pintor } = await import('../src/modulos/eco/ia-imagen');
const q = (permisos: string[]) => ({ uid: 7, claims: { rol: 'usuario', permisos } }) as never;
const uno = async (t: string) => (await tapar([t])).propios[0]!;
beforeEach(() => { m.pacientes = []; m.cfg = { eco_ia_activa: '1' }; m.sql = []; m.mes = 0; m.caeBase = false; vi.unstubAllGlobals(); });

describe('lo que se tapa', () => {
  it('nombres, cédulas, teléfonos, correos y expedientes, y todo vuelve igual', async () => {
    m.pacientes = ['zutanita mengano'];
    const t = 'Carta para zutanita Mengano, cédula 001-1234567-8, tel. 809-555-1234, correo ana@x.com, expediente EXP-00123.\nQue venga el 15/01/2027 y traiga RD$ 12,500.00.';
    const r = await tapar([t]), s = r.propios[0]!;
    for (const x of ['zutanita', 'Mengano', '1234567', '555-1234', 'ana@x.com', '00123']) expect(s).not.toContain(x);
    for (const x of ['15/01/2027', '12,500.00', '\n']) expect(s).toContain(x);
    expect(r.devolver(s)).toBe(t);
  });
  it('un teléfono escrito con un solo espacio o guion también se tapa', async () => {
    for (const t of ['809-5550100', '809 5550100', '(829)5550100', '809 555 0100']) expect((await tapar([`mi número es ${t} gracias`])).propios[0]).toBe('mi número es [número 1] gracias');
  });
  it('la paciente sin registrar, si la pregunta dice que lo es', async () => {
    expect(await uno('escribe a la señora Xiomarita de los Palotes sobre su cita')).toBe('escribe a la señora [nombre 1] sobre su cita');
    expect(await uno('una nota para María Quisqueyana')).not.toMatch(/María|Quisqueyana/);
  });
  it('misma persona, misma marca en toda la conversación, también en lo que contestó la IA', async () => {
    const r = await tapar(['carta para Pedro Pérez', 'más corta la de Pedro Pérez'], ['Estimado Pedro Pérez: lo esperamos.']);
    expect(r.propios[1]).toContain('[nombre 1]');
    expect(r.ajenos[0]).toBe('Estimado [nombre 1]: lo esperamos.');
  });
  it('no estorba en lo que se le pregunta a cualquier IA', async () => {
    m.pacientes = ['francia rosa santiago', 'luz mar'];
    for (const t of ['¿Cuál es la capital de Francia?', 'qué puedo hacer en Santiago el sábado', 'explícame la ley de la luz', 'un poema sobre una rosa y el mar', '¿Quién fue Juan Pablo Duarte?', 'háblame de Python y de React', 'cuánto es 15000 entre 3 más el 18%', 'Resume el libro de Gabriel García Márquez', 'tradúceme esto: Good morning'])
      expect(await uno(t)).toBe(t);
  });
  it('un personaje que se llama como un paciente sí se tapa, y sin base no sale nada', async () => {
    m.pacientes = ['juan pablo duarte'];
    expect(await uno('¿Quién fue Juan Pablo Duarte?')).toBe('¿Quién fue [nombre 1]?');
    m.caeBase = true;
    await expect(tapar(['hola qué tal amigo'])).rejects.toThrow();
  });
});

describe('las marcas de la IA', () => {
  it('saca el documento, la imagen, el tema y lo que es de Ecognia', () => {
    expect(leerMarcas('Listo.\n<documento titulo="Aviso">\n# Aviso\nCerramos el lunes.\n</documento>')).toEqual({ texto: 'Listo.', documento: { titulo: 'Aviso', contenido: '# Aviso\nCerramos el lunes.' } });
    expect(leerMarcas('<imagen forma="horizontal">un río al amanecer</imagen>')).toEqual({ texto: '', imagen: { descripcion: 'un río al amanecer', forma: 'horizontal' } });
    expect(leerMarcas('<tema>agenda.mover</tema>')).toEqual({ texto: '', tema: 'agenda.mover' });
    expect(leerMarcas('<ecognia/>')).toEqual({ texto: '', ecognia: true });
  });
  it('un documento cortado se conserva y se avisa', () => {
    const r = leerMarcas('<documento titulo="Largo">Primera parte');
    expect(r.documento?.contenido).toBe('Primera parte');
    expect(r.texto).toContain('quedó cortado');
  });
});

describe('las imágenes', () => {
  const JPG = `/9j/${'A'.repeat(40)}`, CON = ['puede_usar_eco', 'puede_eco_ia'];
  const red = (cuerpo: unknown, status = 200) => { const f = vi.fn(async (_u: string, _o: { body: string; headers: Record<string, string> }) => new Response(JSON.stringify(cuerpo), { status })); vi.stubGlobal('fetch', f); return f; };
  it('Claude no las crea: usa Gemini o ChatGPT según la clave que haya', async () => {
    expect(await pintor('claude')).toBeNull();
    m.cfg.openai_api_key = 'k';
    expect((await pintor('claude'))?.k).toBe('openai');
    m.cfg.gemini_api_key = 'k';
    expect((await pintor('claude'))?.k).toBe('gemini');
    expect((await pintor('openai'))?.k).toBe('openai');
  });
  it('sin permiso, sin clave o apagadas, no sale nada', async () => {
    const f = red({});
    await expect(crearImagen(q(['puede_usar_eco']), { descripcion: 'un sol' })).rejects.toMatchObject({ status: 403 });
    await expect(crearImagen(q(CON), { descripcion: 'un sol' })).rejects.toMatchObject({ codigo: 'ia_apagada' });
    m.cfg = { ...m.cfg, gemini_api_key: 'k', eco_ia_imagenes: '0' };
    await expect(crearImagen(q(CON), { descripcion: 'un sol' })).rejects.toMatchObject({ codigo: 'ia_apagada' });
    expect(f).not.toHaveBeenCalled();
  });
  it('lee la de Gemini y la de OpenAI, sin nombres, y anota su costo aparte de las preguntas', async () => {
    m.cfg.gemini_api_key = 'k';
    let f = red({ steps: [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'image', data: JPG, mime_type: 'image/jpeg' }] }] });
    expect(await crearImagen(q(CON), { descripcion: 'un afiche para María Pérez con flores', forma: 'vertical' })).toEqual({ imagen: `data:image/jpeg;base64,${JPG}` });
    expect(f.mock.calls[0]![1].body).not.toContain('María');
    expect(f.mock.calls[0]![1].body).toContain('2:3');
    expect(m.sql.find(([s]) => s.includes('INSERT INTO sistema.eco_ia_uso'))![1]).toMatchObject({ imagenes: 1, costo: 0.04 });
    m.cfg = { eco_ia_activa: '1', openai_api_key: 'k' };
    f = red({ data: [{ b64_json: JPG }] });
    expect((await crearImagen(q(CON), { descripcion: 'un sol' })).imagen).toContain(JPG);
  });
  it('lo que no es una imagen no pasa, y la clave mala no se cobra', async () => {
    m.cfg.openai_api_key = 'k';
    red({ data: [{ b64_json: 'PHNjcmlwdD4=' }] });
    await expect(crearImagen(q(CON), { descripcion: 'un sol' })).rejects.toMatchObject({ codigo: 'ia_vacia' });
    red({ error: { message: 'Incorrect API key provided' } }, 401);
    await expect(crearImagen(q(CON), { descripcion: 'un sol' })).rejects.toMatchObject({ codigo: 'ia_clave' });
    expect(m.sql.at(-1)![0]).toContain('costo_usd = 0');
    m.mes = 9.99;
    await expect(crearImagen(q(CON), { descripcion: 'un sol' })).rejects.toMatchObject({ codigo: 'ia_tope_mes' });
  });
});

describe('el formato del documento', () => {
  it('títulos, listas, tablas, negrita y enlaces; lo demás queda como texto', () => {
    const b = bloquesDe('# Aviso\n\nHola **a todos**.\nSegunda línea.\n\n1. Uno\n2. Dos\n   - Dentro\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n---\n> Cita\n<script>x</script>');
    expect(b.map((x) => x.tipo)).toEqual(['titulo', 'parrafo', 'lista', 'tabla', 'raya', 'cita', 'parrafo']);
    expect(b[2]).toMatchObject({ orden: true, desde: 1, items: [{ nivel: 0 }, { nivel: 0 }, { nivel: 1 }] });
    expect(b[3]).toMatchObject({ cabeza: [[{ t: 'A' }], [{ t: 'B' }]], filas: [[[{ t: '1' }], [{ t: '2' }]]] });
    expect(b[6]).toMatchObject({ trozos: [{ t: '<script>x</script>' }] });
  });
  it('un enlace solo puede ser una página web, y 2 * 3 * 4 no es cursiva', () => {
    expect(trozosDe('[ver](https://x.com) y [no](javascript:alert(1))')).toEqual([{ t: 'ver', url: 'https://x.com' }, { t: ' y [no](javascript:alert(1))' }]);
    expect(trozosDe('2 * 3 * 4')).toEqual([{ t: '2 * 3 * 4' }]);
    expect(sinMarcas('## Título\n**Hola** [ver](https://x.com)')).toBe('Título\nHola ver');
  });
  it('dos listas distintas seguidas no se mezclan', () => {
    expect(bloquesDe('1. a\n2. b\n- c').map((x) => x.tipo === 'lista' && [x.orden, x.items.length])).toEqual([[true, 2], [false, 1]]);
  });
});
