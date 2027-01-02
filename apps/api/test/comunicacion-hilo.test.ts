/** Comunicación, ronda 3 · Lo que Ecognia le envió al paciente, dentro de su conversación. Sin base ni red. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { unirChatSchema } from '@ecovita/shared';
const sel = vi.fn(async (_sql: string, _p?: Record<string, unknown>): Promise<unknown[]> => []), permisos = new Set<string>();
let medico = 0;
vi.mock('@/lib/pg', () => ({ sel }));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { } }));
vi.mock('../src/modulos/agenda/comun', () => ({ puede: (_q: unknown, p: string) => permisos.has(p) }));
vi.mock('../src/modulos/agenda/propias', () => ({ medicoPropio: vi.fn(async () => medico) }));
const { aEnvio, enviosDe, sinEnlaces } = await import('../src/modulos/conversaciones/envios');
const { diezDe } = await import('../src/modulos/conversaciones/hilo');

const q = { uid: 1, claims: {} } as never, f = { id: 1, tipo: 'recordatorio', canal: 'sms', texto: 'Su cita es mañana: https://clinica.do/mi-cita?c=abc.def Gracias', malo: false, en: '2027-01-01T12:00:00Z', cita: 9 };
beforeEach(() => { sel.mockClear(); permisos.clear(); medico = 0; });

describe('lo que se enseña de cada envío', () => {
  it('un recordatorio se lee completo, sin el enlace que deja cambiar la cita', () => {
    expect(aEnvio(f)).toEqual({ id: 1, canal: 'sms', que: 'Recordatorio de la cita', texto: expect.stringMatching(/^Su cita es mañana: \[enlace.*\] Gracias$/), ok: true, en: f.en, cita: 9 });
    expect(sinEnlaces('Mire HTTPS://x.do/a?b=1\ny http://y.do')).toBe('Mire [enlace]\ny [enlace]');
  });
  it('de un correo queda el asunto, y lo que no salió lo dice', () =>
    expect(aEnvio({ ...f, tipo: 'cancelacion', canal: 'email', texto: 'Cita cancelada', malo: true })).toMatchObject({ canal: 'correo', texto: 'Asunto: Cita cancelada', ok: false }));
  it('de un documento no se dice cuál es ni qué llevaba', () => {
    for (const tipo of ['factura', 'certificado', 'pacs', 'evaluacion', 'indicacion']) expect(aEnvio({ ...f, tipo, canal: 'whatsapp', texto: 'Su informe: https://x.do/i/1' })).toMatchObject({ que: 'Documento', texto: null, cita: null });
  });
});

describe('a quién se le enseña', () => {
  it('sin teléfono conocido no se busca nada', async () => { expect(await enviosDe(q, '')).toEqual([]); expect(sel).not.toHaveBeenCalled(); });
  it('lo de las citas pide «Ver la agenda»', async () => {
    await enviosDe(q, '8095550101');
    expect(sel.mock.calls[0]![0]).not.toContain(':citas');
    permisos.add('puede_ver_citas');
    await enviosDe(q, '8095550101');
    expect(sel.mock.calls[1]![0]).toContain(':citas');
    expect(sel.mock.calls[1]![0]).not.toContain(':m');
  });
  it('cada médico ve solo lo de sus citas', async () => {
    permisos.add('puede_ver_citas'); medico = 7;
    await enviosDe(q, '8095550101');
    expect(sel.mock.calls[0]![0]).toContain('c.medico_id = :m');
    expect(sel.mock.calls[0]![1]).toMatchObject({ m: 7 });
  });
  it('lo que va al personal no entra', async () => {
    permisos.add('puede_ver_citas');
    await enviosDe(q, '8095550101');
    const p = sel.mock.calls[0]![1] as { citas: string[]; documentos: string[] };
    for (const t of ['aviso_equipo', 'resumen_diario', 'nueva_cita_admin', 'prueba']) expect([...p.citas, ...p.documentos]).not.toContain(t);
  });
});

it('el id de Instagram o de Messenger nunca se toma por un teléfono', () => {
  expect(diezDe('instagram', '18095550101')).toBe('');
  expect(diezDe('whatsapp', '18095550101')).toBe('8095550101');
});
it('una conversación no se une consigo misma', () => { expect(unirChatSchema.safeParse({ id: 3, con: 3 }).success).toBe(false); expect(unirChatSchema.safeParse({ id: 3, con: 4 }).success).toBe(true); });
