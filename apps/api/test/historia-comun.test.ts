/**
 * Historia clínica · reglas de acceso y numeración (apps/api/src/modulos/historia/comun.ts). La ficha
 * (docs/modulos/historia_clinica.md) manda: borradores solo los edita su autor (o el superadmin); las consultas cerradas no
 * se editan; las notas privadas solo las ven el autor y el superadmin; el número del expediente sigue el formato de
 * Configuraciones. Base simulada; usuarios y médicos FICTICIOS (9001, 9002).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Quien } from '../src/modulos/historia/comun';

const m = vi.hoisted(() => ({
  cfg: {} as Record<string, unknown>, ultimo: '' as string, ocupados: new Set<string>(), sql: [] as { q: string; p: Record<string, unknown> }[],
}));
vi.mock('@/lib/pg', () => ({
  sel: vi.fn(async (q: string, p: Record<string, unknown> = {}) => { m.sql.push({ q, p }); return m.ultimo ? [{ n: m.ultimo }] : []; }),
  uno: vi.fn(async () => null),
  num: vi.fn(async (_q: string, p: { n: string }) => (m.ocupados.has(p.n) ? 1 : 0)),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, t: string, public codigo?: string) { super(t); } } }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));
vi.mock('../src/modulos/acceso/config', () => ({
  cfg: vi.fn(async (k: string, d: unknown) => (k in m.cfg ? m.cfg[k] : d)),
  cfgBool: vi.fn(async (_k: string, d: boolean) => d),
  cfgTexto: vi.fn(async (k: string, d = '') => (k in m.cfg ? String(m.cfg[k]) : d)),
  cfgNum: vi.fn(async (k: string, d: number, min: number, max: number) => (k in m.cfg ? Math.max(min, Math.min(max, Number(m.cfg[k]))) : d)),
}));

const { esAutor, exigir, falla, formatoExpediente, nombreMed, puedeConsultar, puedeEditarConsulta, siguienteExpediente, vePrivadas } = await import('../src/modulos/historia/comun');
const { HttpError } = await import('@/lib/http');

const med = (id: number) => ({ id, nombre: 'Ficticio', apellido: 'Prueba', especialidad: null }) as unknown as Quien['med'];
/** Usuario conectado: por defecto un médico (9001) con usuario 7 y los permisos indicados. */
const q = (o: { uid?: number; rol?: string; permisos?: string[]; med?: number | null } = {}): Quien =>
  ({ uid: o.uid ?? 7, claims: { rol: o.rol ?? 'editor', permisos: o.permisos ?? [] }, med: o.med === null ? null : med(o.med ?? 9001) }) as unknown as Quien;
const admin = q({ uid: 1, rol: 'superadmin', med: null });
const C = (estado: unknown, creado_por: unknown, medico_id: unknown) => ({ estado, creado_por, medico_id });

describe('esAutor: lo escribió o lo firma el usuario conectado', () => {
  it('por quien la creó, aunque el id llegue como texto', () => {
    expect(esAutor(C('borrador', 7, null), q())).toBe(true);
    expect(esAutor(C('borrador', '7', null), q())).toBe(true);
  });
  it('por el médico que la firma, aunque la haya creado otra persona', () => {
    expect(esAutor(C('borrador', 99, 9001), q())).toBe(true);
    expect(esAutor(C('borrador', 99, '9001'), q())).toBe(true);
  });
  it('otro usuario y otro médico no son autores', () => {
    expect(esAutor(C('borrador', 99, 9002), q())).toBe(false);
  });
  it('un usuario sin médico vinculado no se vuelve autor por el médico de la consulta', () => {
    expect(esAutor(C('borrador', 99, 9001), q({ med: null }))).toBe(false);
  });
  it('sin creador ni médico nadie es autor (ni con uid 0)', () => {
    expect(esAutor(C('borrador', null, null), q({ uid: 0, med: null }))).toBe(false);
    expect(esAutor(C('borrador', 0, 0), q({ uid: 0, med: null }))).toBe(false);
  });
});

describe('puedeEditarConsulta: solo borradores, del autor o del superadmin', () => {
  it('el autor edita su borrador', () => {
    expect(puedeEditarConsulta(C('borrador', 7, null), q())).toBe(true);
    expect(puedeEditarConsulta(C('borrador', 99, 9001), q())).toBe(true);
  });
  it('nadie edita una consulta cerrada, ni su autor ni el superadmin', () => {
    expect(puedeEditarConsulta(C('cerrada', 7, 9001), q())).toBe(false);
    expect(puedeEditarConsulta(C('cerrada', 7, 9001), admin)).toBe(false);
  });
  it('sin estado se trata como cerrada', () => {
    expect(puedeEditarConsulta({ creado_por: 7, medico_id: 9001 }, q())).toBe(false);
    expect(puedeEditarConsulta(C(null, 7, 9001), admin)).toBe(false);
  });
  it('el borrador de otro médico no se edita aunque se tengan los permisos de historia', () => {
    const otro = q({ uid: 8, med: 9002, permisos: ['puede_crear_historia_clinica', 'puede_editar_historia_clinica'] });
    expect(puedeEditarConsulta(C('borrador', 7, 9001), otro)).toBe(false);
  });
  it('el superadmin edita el borrador de cualquiera', () => {
    expect(puedeEditarConsulta(C('borrador', 7, 9001), admin)).toBe(true);
  });
  it('un estado desconocido no se edita', () => {
    expect(puedeEditarConsulta(C('anulada', 7, 9001), q())).toBe(false);
  });
});

describe('vePrivadas: notas privadas solo para el autor y el superadmin', () => {
  it('autor (por usuario o por médico) y superadmin las ven', () => {
    expect(vePrivadas(C('cerrada', 7, null), q())).toBe(true);
    expect(vePrivadas(C('cerrada', 99, 9001), q())).toBe(true);
    expect(vePrivadas(C('cerrada', 7, 9001), admin)).toBe(true);
  });
  it('otro médico con todos los permisos de historia no las ve', () => {
    const otro = q({ uid: 8, med: 9002, permisos: ['puede_ver_historia_clinica', 'puede_crear_historia_clinica', 'puede_editar_historia_clinica', 'puede_eliminar_historia_clinica'] });
    expect(vePrivadas(C('cerrada', 7, 9001), otro)).toBe(false);
  });
});

describe('puedeConsultar: crear o editar historia', () => {
  it.each([
    [['puede_crear_historia_clinica'], true], [['puede_editar_historia_clinica'], true], [['puede_ver_historia_clinica'], false], [[], false],
    [['puede_ver_consultorio', 'puede_atender_consultorio'], false],
  ])('%j → %s', (permisos, ok) => {
    expect(puedeConsultar(q({ permisos }))).toBe(ok);
  });
  it('el superadmin siempre puede', () => {
    expect(puedeConsultar(admin)).toBe(true);
  });
});

describe('exigir, falla y nombreMed', () => {
  it('exigir(false) corta con 403 sin_permiso; exigir(true) deja pasar', () => {
    expect(() => exigir(true)).not.toThrow();
    try { exigir(false); expect.unreachable(); } catch (e) {
      expect(e).toBeInstanceOf(HttpError);
      expect(e).toMatchObject({ status: 403, codigo: 'sin_permiso', message: 'No tienes permiso para esta acción.' });
    }
    expect(() => exigir(false, 'Solo el autor.')).toThrow('Solo el autor.');
  });
  it('falla arma la respuesta de error con 400 por defecto', () => {
    expect(falla('Falta el motivo.')).toEqual({ ok: false, error: 'Falta el motivo.', msg: 'Falta el motivo.', status: 400 });
    expect(falla('Cambió', 409, { codigo: 'cambio_ajeno' })).toMatchObject({ status: 409, codigo: 'cambio_ajeno' });
  });
  it('nombreMed junta nombre y apellido sin espacios de más', () => {
    expect(nombreMed(null)).toBe('');
    expect(nombreMed({ nombre: 'Ana', apellido: 'Ficticia' })).toBe('Ana Ficticia');
    expect(nombreMed({ nombre: 'Ana' })).toBe('Ana');
    expect(nombreMed({ apellido: 'Ficticia' })).toBe('Ficticia');
  });
});

describe('formatoExpediente: formato de Configuraciones, saneado y con tope de 20', () => {
  beforeEach(() => { m.cfg = {}; });
  it('por defecto HC-{YYYY}-{NNNNN}', async () => {
    expect(await formatoExpediente()).toBe('HC-{YYYY}-{NNNNN}');
  });
  it('respeta un formato válido con sufijo', async () => {
    m.cfg.hc_expediente_formato = 'EXP{NNN}/{YY}';
    expect(await formatoExpediente()).toBe('EXP{NNN}/{YY}');
  });
  it('quita caracteres no permitidos (espacios, < >, comillas)', async () => {
    m.cfg.hc_expediente_formato = ' HC <b>"-{NNNN} ';
    expect(await formatoExpediente()).toBe('HCb-{NNNN}');
  });
  it('sin {NNN…} le agrega el correlativo de 5', async () => {
    m.cfg.hc_expediente_formato = 'EXP--';
    expect(await formatoExpediente()).toBe('EXP-{NNNNN}');
    m.cfg.hc_expediente_formato = 'EXP-{NN}';
    expect(await formatoExpediente()).toBe('EXP-{NN}-{NNNNN}');
  });
  it('vacío o solo caracteres no permitidos vuelve al formato por defecto', async () => {
    m.cfg.hc_expediente_formato = '';
    expect(await formatoExpediente()).toBe('HC-{YYYY}-{NNNNN}');
    m.cfg.hc_expediente_formato = '<<>>';
    expect(await formatoExpediente()).toBe('HC-{YYYY}-{NNNNN}');
  });
  it('si el número quedaría de más de 20 caracteres vuelve al formato por defecto', async () => {
    m.cfg.hc_expediente_formato = 'CLINICA-LARGA-{YYYY}-{NNNNNNNN}';
    expect(await formatoExpediente()).toBe('HC-{YYYY}-{NNNNN}');
    m.cfg.hc_expediente_formato = 'CLINICA-{YYYY}-{NNNNNNNN}'; // 13 + 8 = 21
    expect(await formatoExpediente()).toBe('HC-{YYYY}-{NNNNN}');
    m.cfg.hc_expediente_formato = 'CLINIC-{YYYY}-{NNNNNNNN}'; // 12 + 8 = 20: cabe justo
    expect(await formatoExpediente()).toBe('CLINIC-{YYYY}-{NNNNNNNN}');
  });
});

describe('siguienteExpediente: siguiente número libre con el año de Santo Domingo', () => {
  const c = {} as never;
  beforeEach(() => {
    m.cfg = {}; m.ultimo = ''; m.ocupados = new Set(); m.sql = [];
    // 31-dic 22:00 en Santo Domingo, pero ya 1-ene en UTC: el año del expediente es el de la clínica
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-01-01T02:00:00Z'));
  });
  afterEach(() => { vi.useRealTimers(); });

  it('el primero del año empieza en 1, con el año local (no el UTC)', async () => {
    expect(await siguienteExpediente(c)).toBe('HC-2026-00001');
  });
  it('sigue al último número del mismo formato', async () => {
    m.ultimo = 'HC-2026-00041';
    expect(await siguienteExpediente(c)).toBe('HC-2026-00042');
  });
  it('respeta el número de inicio si es mayor que el siguiente', async () => {
    m.cfg.hc_numero_inicio = 500;
    m.ultimo = 'HC-2026-00041';
    expect(await siguienteExpediente(c)).toBe('HC-2026-00500');
  });
  it('si el último no termina en número, empieza en el inicio', async () => {
    m.ultimo = 'HC-2026-ABCDE';
    m.cfg.hc_numero_inicio = 10;
    expect(await siguienteExpediente(c)).toBe('HC-2026-00010');
  });
  it('salta los números ya ocupados', async () => {
    m.ultimo = 'HC-2026-00009';
    m.ocupados = new Set(['HC-2026-00010', 'HC-2026-00011']);
    expect(await siguienteExpediente(c)).toBe('HC-2026-00012');
  });
  it('desborda el relleno sin cortar el número', async () => {
    m.cfg.hc_expediente_formato = 'HC{NNN}';
    m.ultimo = 'HC999';
    expect(await siguienteExpediente(c)).toBe('HC1000');
  });
  it('arma {YY}{MM} y el sufijo, y escapa % y _ en la búsqueda del último', async () => {
    m.cfg.hc_expediente_formato = 'H_{YY}{MM}-{NNNN}/A';
    expect(await siguienteExpediente(c)).toBe('H_2612-0001/A');
    expect(m.sql[0]!.p.like).toBe('H\\_2612-%/A');
  });
});
