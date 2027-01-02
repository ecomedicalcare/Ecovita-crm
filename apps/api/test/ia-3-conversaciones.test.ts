/** Plan de mejoras de la IA, ronda 3 · Conversaciones para un equipo: plantillas de Meta, búsqueda, mensajes al momento y lo que la IA puede decir. Sin base ni red. */
import { describe, expect, it, vi } from 'vitest';
import { ajustesBandejaSchema, llenarPlantilla, plantillaChatSchema } from '@ecovita/shared';
vi.mock('@/lib/pg', () => ({ sel: vi.fn(async () => []), ej: vi.fn(async () => 1), uno: vi.fn(async () => null), num: vi.fn(async () => 0), tx: vi.fn() }));
vi.mock('@/lib/http', () => ({ resumenError: String, HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } } }));
vi.mock('@/lib/limites', () => ({ permitir: vi.fn(async () => true) }));
vi.mock('@/lib/env', () => ({ env: () => ({ APP_URL: '', META_GRAPH_URL: 'http://m', META_INSTAGRAM_URL: 'http://i' }) }));
vi.mock('../src/modulos/conversaciones/ajustes', () => ({ negocioDe: vi.fn(), encendidos: vi.fn() }));
vi.mock('../src/modulos/conversaciones/atender', () => ({ telefonoDe: String }));
vi.mock('../src/modulos/conversaciones/panel', () => ({ ajustesBandeja: vi.fn(), iaBandeja: vi.fn() }));
vi.mock('../src/modulos/conversaciones/ficha', () => ({ ficha: vi.fn() }));
vi.mock('../src/modulos/agenda/web/publico', () => ({ configReserva: vi.fn() }));
vi.mock('../src/modulos/evaluaciones/ia', () => ({ configIa: vi.fn() }));
vi.mock('../src/modulos/ia/uso', () => ({ conTope: vi.fn() }));
vi.mock('../src/modulos/pacs/ia/llamar', () => ({ techoDe: vi.fn() }));
vi.mock('../src/modulos/pacs/ia/proveedor', () => ({ preguntar: vi.fn() }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));
vi.mock('../src/modulos/recepcion/uso', () => ({ respuestasGuardadas: vi.fn() }));
const { leerPlantilla } = await import('../src/modulos/conversaciones/plantillas');
const { aWhatsapp } = await import('../src/modulos/conversaciones/formato');
const { pedazo } = await import('../src/modulos/conversaciones/bandeja');
const { preciosDudosos, transcribir } = await import('../src/modulos/conversaciones/ia');
const { anunciar, novedades, version } = await import('../src/modulos/conversaciones/vivo');

const base = { name: 'aviso_resultado', language: 'es', status: 'APPROVED', category: 'UTILITY' };
describe('las plantillas de Meta', () => {
  it('lee los espacios en orden, con números o con nombre', () => {
    expect(leerPlantilla({ ...base, components: [{ type: 'BODY', text: 'El {{2}} le esperamos, {{1}}.' }] })).toMatchObject({ campos: ['1', '2'], nombrados: false });
    expect(leerPlantilla({ ...base, parameter_format: 'NAMED', components: [{ type: 'BODY', text: 'Hola {{nombre}}, su {{estudio}} está listo, {{nombre}}.' }] })).toMatchObject({ campos: ['nombre', 'estudio'], nombrados: true });
  });
  it('no ofrece las que no están aprobadas ni las que Ecognia no sabe llenar', () => {
    const BODY = { type: 'BODY', text: 'Hola' };
    for (const p of [{ ...base, status: 'PAUSED', components: [BODY] }, { ...base, category: 'AUTHENTICATION', components: [BODY] }, { ...base, components: [{ type: 'HEADER', format: 'IMAGE' }, BODY] }, { ...base, components: [] },
      { ...base, components: [BODY, { type: 'BUTTONS', buttons: [{ type: 'URL', url: 'https://x.do/{{1}}' }] }] }]) expect(leerPlantilla(p)).toBeNull();
  });
  it('enseña lo mismo que lee el paciente y lo manda como Meta lo pide', () => {
    const p = leerPlantilla({ ...base, components: [{ type: 'HEADER', format: 'TEXT', text: 'Clínica' }, { type: 'BODY', text: 'Hola {{1}}, le esperamos el {{2}}.' }, { type: 'FOOTER', text: 'Gracias' }] })!;
    expect(llenarPlantilla(p, ['Ana', 'lunes'])).toBe('Clínica\n\nHola Ana, le esperamos el lunes.\n\nGracias');
    expect(llenarPlantilla(p, ['', 'lunes'])).toContain('Hola {{1}}');
    const m = { texto: '', opciones: [], plantilla: { nombre: p.nombre, idioma: 'es', valores: ['Ana', 'lunes'], nombres: undefined } };
    expect(aWhatsapp(m)).toEqual({ type: 'template', template: { name: 'aviso_resultado', language: { code: 'es' }, components: [{ type: 'body', parameters: [{ type: 'text', text: 'Ana' }, { type: 'text', text: 'lunes' }] }] } });
    expect(aWhatsapp({ ...m, plantilla: { ...m.plantilla, valores: ['Ana'], nombres: ['nombre'] } })).toMatchObject({ template: { components: [{ parameters: [{ parameter_name: 'nombre', text: 'Ana' }] }] } });
    expect(aWhatsapp({ ...m, plantilla: { ...m.plantilla, valores: [] } })).toEqual({ type: 'template', template: { name: 'aviso_resultado', language: { code: 'es' } } });
  });
  it('un espacio vacío o con saltos de línea no sale', () => {
    for (const campos of [[''], ['a\nb']]) expect(plantillaChatSchema.safeParse({ id: 1, nombre: 'a', idioma: 'es', campos }).success).toBe(false);
  });
});

describe('buscar en lo que se dijo', () => {
  it('encuentra sin tildes y enseña lo de alrededor con las tildes puestas', () => {
    expect(pedazo('Quiero saber el precio de la mamografía', 'mamografia')).toBe('Quiero saber el precio de la mamografía');
    const largo = pedazo(`${'a '.repeat(100)}ecografía de tiroides ${'b '.repeat(100)}`, 'ECOGRAFIA');
    expect(largo).toMatch(/^….*ecografía de tiroides.*…$/);
  });
});

describe('mensajes al momento', () => {
  it('la primera vez contesta enseguida y después espera hasta que algo cambia', async () => {
    const { v } = await novedades('');
    expect(v).toBe(version());
    let listo = false;
    const p = novedades(v, undefined, 5000).then((r) => { listo = true; return r; });
    await new Promise((ok) => { setTimeout(ok, 20); });
    expect(listo).toBe(false);
    anunciar();
    expect((await p).v).not.toBe(v);
  });
  it('se cierra sola al pasar el tiempo o si la persona se va', async () => {
    const v = version(), c = new AbortController();
    expect((await novedades(v, undefined, 10)).v).toBe(v);
    const p = novedades(v, c.signal, 60_000);
    c.abort();
    expect((await p).v).toBe(v);
  });
});

describe('lo que propone la IA', () => {
  it('avisa de un precio que la clínica no tiene', () => {
    const fuentes = 'Mamografía: RD$1,800.00\nCLÍNICA: antes eran 2,500 pesos';
    expect(preciosDudosos('Cuesta RD$1,800 y antes 2500 pesos.', fuentes)).toEqual([]);
    expect(preciosDudosos('Cuesta RD$1,200.', fuentes)).toEqual(['RD$1,200']);
  });
  it('no le cuenta los mensajes que no salieron', () => {
    const m = (id: number, autor: 'paciente' | 'persona', texto: string, estado: 'recibido' | 'fallido' = 'recibido') => ({ id, autor, quien: 'Rosa', texto, estado, error: null, en: '' });
    expect(transcribir([m(1, 'paciente', 'Hola\nbuenas'), m(2, 'persona', 'No salió', 'fallido'), m(3, 'persona', 'Dígame')], 10)).toBe('PACIENTE: Hola buenas\nCLÍNICA: Dígame');
  });
});

it('los ajustes: el límite es obligatorio y las etiquetas tienen tope', () => {
  const a = { limite: 30, etiquetas: ['Precio'], sugerir: false, resumir: false };
  expect(ajustesBandejaSchema.safeParse(a).success).toBe(true);
  for (const x of [{ limite: 0 }, { limite: 1.5 }, { etiquetas: Array.from({ length: 13 }, (_, i) => `e${i}`) }]) expect(ajustesBandejaSchema.safeParse({ ...a, ...x }).success).toBe(false);
});

describe('lo que encontró la revisión', () => {
  it('soltar solo suelta lo que ya se había visto', async () => {
    const pg = await import('@/lib/pg'), { soltar } = await import('../src/modulos/conversaciones/datos');
    await soltar(7, 90);
    const [sql, p] = vi.mocked(pg.ej).mock.calls.at(-1)!;
    expect(p).toEqual({ id: 7, visto: 90 });
    expect(sql).toMatch(/autor = 'paciente' AND id > :visto/);
    expect(sql).toMatch(/urgente = c\.urgente AND n\.en IS NOT NULL/);
  });
  it('con canales unidos se leen hasta 200 mensajes de cada uno, no entre todos', async () => {
    const pg = await import('@/lib/pg'), { abrir } = await vi.importActual<typeof import('../src/modulos/conversaciones/bandeja')>('../src/modulos/conversaciones/bandeja');
    vi.mocked(pg.uno).mockResolvedValueOnce({ id: 1, canal: 'instagram', contacto: '77', nombre: '', ultimo: '', entrante: null } as never);
    vi.mocked(pg.sel).mockClear();
    vi.mocked(pg.sel).mockResolvedValueOnce([{ id: 1, canal: 'instagram', contacto: '77', nombre: '', pendiente: false }] as never);
    await abrir({ uid: 5, claims: {} } as never, 1);
    expect(vi.mocked(pg.sel).mock.calls.find(([s]) => s.includes('conversacion_mensajes'))![0]).toMatch(/LATERAL \(SELECT \* FROM sistema\.conversacion_mensajes z WHERE z\.conversacion_id = c\.id ORDER BY z\.id DESC LIMIT 200\)/);
  });
  it('la ficha solo cuenta los canales unidos que la pantalla nombra', async () => {
    const pg = await import('@/lib/pg'), { ficha } = await vi.importActual<typeof import('../src/modulos/conversaciones/ficha')>('../src/modulos/conversaciones/ficha');
    const q = { uid: 5, claims: { rol: 'recepcion', permisos: [] } } as never;
    vi.mocked(pg.sel).mockImplementation(async (sql: string) => (sql.includes('FROM sistema.conversaciones') ? [{ id: 1, canal: 'whatsapp', contacto: '18095550100', nombre: '' }, { id: 2, canal: 'instagram', contacto: '77', nombre: '' }] : []) as never);
    const busco = () => vi.mocked(pg.sel).mock.calls.some(([s]) => s.includes('clinico.pacientes'));
    vi.mocked(pg.sel).mockClear(); await ficha(q, 2); expect(busco()).toBe(false);
    vi.mocked(pg.sel).mockClear(); await ficha(q, 2, [1]); expect(busco()).toBe(true);
    vi.mocked(pg.sel).mockImplementation(async () => []);
  });
  it('un médico solo ve sus citas en la ficha, como en la Agenda', async () => {
    const pg = await import('@/lib/pg'), { ficha } = await vi.importActual<typeof import('../src/modulos/conversaciones/ficha')>('../src/modulos/conversaciones/ficha');
    const q = (rol: string) => ({ uid: 5, claims: { rol, permisos: ['puede_ver_citas'] } }) as never;
    for (const [rol, limita] of [['medico', true], ['recepcion', false]] as const) {
      vi.mocked(pg.uno).mockImplementation(async (sql: string) => (sql.includes('clinico.medicos') ? { id: 33 } : null) as never);
      vi.mocked(pg.sel).mockImplementation(async (sql: string) => (sql.includes('FROM sistema.conversaciones') ? [{ id: 1, canal: 'whatsapp', contacto: '18095550100', nombre: '' }] : []) as never);
      vi.mocked(pg.sel).mockClear();
      await ficha(q(rol), 1);
      const citas = vi.mocked(pg.sel).mock.calls.find(([s]) => s.includes('agenda.citas'))!;
      expect(citas[0].includes('c.medico_id = :m')).toBe(limita);
      expect((citas[1] as { m?: number }).m).toBe(limita ? 33 : undefined);
    }
    vi.mocked(pg.uno).mockImplementation(async () => null);
    vi.mocked(pg.sel).mockImplementation(async () => []);
  });
});
