/**
 * Cierre del Consultorio · crear, editar y traducir un certificado rechazan en la API lo mismo que la ventana (`motivoCert`), sin escribir
 * nada, y cada acción pide su permiso. Base simulada, médicos y pacientes FICTICIOS.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

type F = Record<string, unknown>;
const m = vi.hoisted(() => ({ cert: null as F | null, consulta: null as F | null, escrito: [] as { q: string; p: F }[] }));
vi.mock('@/lib/pg', () => {
  const escribe = (q: string, p: F = {}) => { if (/^\s*(INSERT|UPDATE|DELETE)/i.test(q)) m.escrito.push({ q, p }); };
  return {
    sel: vi.fn(async (q: string, p?: F) => { escribe(q, p); return []; }),
    ej: vi.fn(async (q: string, p?: F) => { escribe(q, p); return 1; }),
    uno: vi.fn(async (q: string, p?: F) => {
      escribe(q, p);
      if (q.includes('INSERT INTO documentos.certificados')) return { id: 50 };
      if (q.includes('FROM documentos.certificados')) return m.cert;
      if (q.includes('clinico.medico_autorizados')) return { nombre: 'Médico Ficticio', si: true }; // quién emite: medicos-autorizados.test.ts
      if (q.includes('FROM clinico.hc_consultas')) return m.consulta;
      if (q.includes('FROM clinico.pacientes')) return { ok: 1 };
      return null;
    }),
    tx: vi.fn(async (f: (c: unknown) => unknown) => f({ query: vi.fn() })),
  };
});
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, t: string, public codigo?: string) { super(t); } } }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgBool: vi.fn(async (_k: string, d: boolean) => d), cfgNum: vi.fn(async (_k: string, d: number) => d) }));
vi.mock('../src/modulos/clinico/ordenes', () => ({ fin13Activo: vi.fn(async () => false) }));
vi.mock('../src/modulos/certificados/emision', () => ({ ordenCert: vi.fn() }));
vi.mock('../src/modulos/certificados/numero', () => ({ siguienteNumero: vi.fn(async () => 'CM-FICTICIO-1'), codigoCorto: vi.fn(async () => 'ABC123') }));

const { anular, cambiarIdioma, crear, editar, papelera, restaurar } = await import('../src/modulos/certificados/escribir');
const P = {} as never;
const quien = (permisos: string[], uid = 7, rol = 'editor') => ({ uid, claims: { rol, permisos } }) as never;
const medico = quien(['puede_crear_certificados', 'puede_editar_certificados']);

const APTO = 'Se encuentra apto para viajar.', NO_APTO = 'No está apto para viajar en avión por ahora.';
const pedido = (x: F = {}): F => ({ paciente_id: 1, cert_id: 50, tipo_certificado: 'buena_salud', medico_ref_id: 9001, idioma_certificado: 'es', texto_personalizado: 'Texto ficticio.', apto: 1, ...x });
const guardado = (x: F = {}): F => ({ id: 50, paciente_id: 1, tipo_certificado: 'buena_salud', estado: 'activo', apto: true, medico_ref_id: 9001, consulta_id: null, idioma_certificado: 'es', texto_personalizado: 'Texto ficticio.', numero_certificado: 'CM-FICTICIO-1', fem: '2026-01-10', ...x });
const enCert = () => m.escrito.filter((x) => /documentos\.certificados\b/.test(x.q));

beforeEach(() => { m.cert = guardado(); m.consulta = null; m.escrito = []; });

/** Lo que `motivoCert` no deja pasar: [nombre, tipo, lo que se pide, el aviso]. */
const MALOS: [string, string, F, RegExp][] = [
  ['sin médico', 'buena_salud', { medico_ref_id: '' }, /Elige el médico emisor/],
  ['con un dato de la plantilla sin llenar', 'laboral', { texto_personalizado: 'Reposo desde [FECHA_INICIO].' }, /Falta completar en el texto: \[FECHA_INICIO\]/],
  ['viaje «No apto» que dice «apto»', 'viaje', { apto: 0, texto_personalizado: APTO }, /No apto/],
  ['viaje «No apto» con texto en inglés que dice «fit to travel»', 'viaje', { apto: '0', idioma_certificado: 'en', texto_personalizado: 'The patient is fit to travel.' }, /No apto/],
  ['viaje «No apto» sin explicación', 'viaje', { apto: false, texto_personalizado: '[NO_PAC_TABLE]' }, /No apto/],
  ['reposo de 0 días', 'laboral', { reposo_dias: 0 }, /de 1 a 365/],
  ['reposo de 366 días', 'laboral', { reposo_dias: 366 }, /de 1 a 365/],
  ['tensión imposible', 'buena_salud', { sv_ta_sistolica: 500 }, /fuera de lo posible/],
  ['peso imposible', 'buena_salud', { sv_peso: 900 }, /fuera de lo posible/],
];

describe.each([['crear', crear], ['editar', editar]] as const)('%s', (_n, accion) => {
  it.each(MALOS)('no guarda uno %s', async (_caso, tipo, x, dice) => {
    m.cert = guardado({ tipo_certificado: tipo });
    await expect(accion(medico, pedido({ tipo_certificado: tipo, ...x }), P)).rejects.toMatchObject({ status: 400, message: expect.stringMatching(dice) });
    expect(m.escrito).toEqual([]);
  });
  it('guarda el viaje «No apto» que lo dice, sin volverlo apto, y los topes del reposo', async () => {
    m.cert = guardado({ tipo_certificado: 'viaje' });
    await accion(medico, pedido({ tipo_certificado: 'viaje', apto: 0, texto_personalizado: NO_APTO }), P);
    expect(enCert()[0]!.p).toMatchObject({ apto: false, texto: NO_APTO, med: 9001 });
    m.cert = guardado({ tipo_certificado: 'laboral' });
    for (const reposo_dias of [1, 365]) {
      m.escrito = [];
      await accion(medico, pedido({ tipo_certificado: 'laboral', reposo_dias }), P);
      expect(enCert()[0]!.p.reposo).toBe(reposo_dias);
    }
  });
});

it('al editar manda el tipo guardado, no el que diga el navegador', async () => {
  m.cert = guardado({ tipo_certificado: 'viaje', apto: false });
  await expect(editar(medico, pedido({ tipo_certificado: 'escolar', apto: 0, texto_personalizado: APTO }), P)).rejects.toThrow(/No apto/);
  expect(m.escrito).toEqual([]);
});

describe('traducir', () => {
  const traducir = (texto_personalizado: string, q = medico) => cambiarIdioma(q, { cert_id: 50, idioma_certificado: 'en', texto_personalizado }, P);
  it('un viaje «No apto» no se traduce como apto; negándolo, sí', async () => {
    m.cert = guardado({ tipo_certificado: 'viaje', apto: false, texto_personalizado: NO_APTO });
    for (const t of ['The patient is fit to travel.', APTO, '[NO_PAC_TABLE]']) await expect(traducir(t)).rejects.toThrow(/No apto/);
    expect(m.escrito).toEqual([]);
    await traducir('The patient is not fit to travel by plane.');
    expect(enCert()[0]!.p).toMatchObject({ id: 50, i: 'en', t: 'The patient is not fit to travel by plane.' });
  });
  it('un viaje apto sí puede decirlo', async () => {
    m.cert = guardado({ tipo_certificado: 'viaje', apto: true, texto_personalizado: APTO });
    await expect(traducir('The patient is fit to travel.')).resolves.toMatchObject({ ok: true });
  });
  it('ni vacío ni con datos sin llenar, en un certificado y en una licencia', async () => {
    await expect(traducir('  ')).rejects.toThrow(/vacío/);
    await expect(traducir('Rest from [FECHA_INICIO].')).rejects.toThrow(/Falta completar en el texto: \[FECHA_INICIO\]/);
    m.cert = guardado({ tipo_certificado: 'licencia' });
    await expect(traducir('Rest for [REPOSO_DIAS] days.')).rejects.toThrow(/entre corchetes/);
    expect(m.escrito).toEqual([]);
  });
  it('lo que firmó otro médico en su consulta responde 403', async () => {
    m.consulta = { id: 5, medico: 9002, paciente: 1, usuario: 8 };
    m.cert = guardado({ consulta_id: 5, medico_ref_id: 9002 });
    await expect(traducir('Fictitious text.')).rejects.toMatchObject({ status: 403 });
    expect(m.escrito).toEqual([]);
  });
});

describe('constancia de asistencia', () => {
  const asistencia = (x: F = {}) => pedido({ tipo_certificado: 'asistencia', consulta_id: 5, fecha_inicio: '2026-12-25', hora_llegada: '09:15', hora_salida: '10:40', texto_personalizado: 'Asistió.', ...x });
  beforeEach(() => { m.consulta = { id: 5, medico: 9001, paciente: 1, usuario: 7 }; m.cert = guardado({ tipo_certificado: 'asistencia', consulta_id: 5, hora_llegada: '09:15', hora_salida: '10:40' }); });
  it('guarda la llegada y la salida, cada una en su sitio, y no vence', async () => {
    await crear(medico, asistencia({ medico_ref_id: 9002 }), P);
    expect(enCert()[0]!.p).toMatchObject({ tipo: 'asistencia', llegada: '09:15', salida: '10:40', fi: '2026-12-25', ff: '2026-12-25', reposo: null, dias: null, cons: 5, med: 9001 });
    m.escrito = [];
    await editar(medico, asistencia({ hora_salida: '11:05' }), P);
    expect(enCert()[0]!.p).toMatchObject({ hora_llegada: '09:15', hora_salida: '11:05', dias: null });
    const historial = m.escrito.filter((x) => x.q.includes('certificado_historial')).map((x) => x.p);
    expect(historial).toContainEqual(expect.objectContaining({ k: 'hora_salida', a: '10:40', n: '11:05' }));
    expect(historial.some((x) => x.k === 'hora_llegada')).toBe(false);
  });
  it('salir a la misma hora o antes de llegar no se guarda', async () => {
    for (const hora_salida of ['09:15', '09:14']) for (const f of [crear, editar]) await expect(f(medico, asistencia({ hora_salida }), P)).rejects.toThrow(/después de la llegada/);
    expect(m.escrito).toEqual([]);
  });
});

it('cada acción pide su propio permiso, y sin él no se escribe nada', async () => {
  const TODOS = ['puede_ver_certificados', 'puede_crear_certificados', 'puede_editar_certificados', 'puede_anular_certificados', 'puede_eliminar_certificados', 'puede_restaurar_certificados'];
  const casos = [[crear, ['puede_crear_certificados']], [editar, ['puede_editar_certificados']], [cambiarIdioma, ['puede_editar_certificados']], [anular, ['puede_anular_certificados']],
    [papelera, ['puede_eliminar_certificados']], [restaurar, ['puede_restaurar_certificados', 'puede_eliminar_certificados']]] as const;
  for (const [f, suyos] of casos) {
    const resto = TODOS.filter((x) => !(suyos as readonly string[]).includes(x));
    await expect(f(quien(resto), pedido({ motivo: 'Ficticio', ids: '50' }), P), f.name).rejects.toMatchObject({ status: 403 });
  }
  expect(m.escrito).toEqual([]);
});
