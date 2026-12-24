import { beforeEach, describe, expect, it, vi } from 'vitest';

// El alias @/ no se resuelve en vitest: cada ruta se simula por las dos vías (como en qr-1)
const { filas, llamadas, log, pg } = vi.hoisted(() => {
  const filas = [] as unknown[], llamadas = [] as { sql: string; r: Record<string, unknown> }[];
  return { filas, llamadas, log: vi.fn(async () => undefined), pg: () => ({
    uno: vi.fn(async (sql: string, r: Record<string, unknown> = {}) => { llamadas.push({ sql, r }); return filas.shift() ?? null; }),
    sel: vi.fn(async () => []), ej: vi.fn(async () => 1) }) };
});
vi.mock('@/lib/pg', pg); vi.mock('../src/lib/pg', pg);
vi.mock('@/lib/http', () => import('../src/lib/http'));
vi.mock('@/lib/validacion', () => ({ mascaraDoc: (d: string) => `•••• ${d.replace(/\D/g, '').slice(-4)}` }));
const ENV = vi.hoisted(() => () => ({ env: () => ({ APP_URL: 'https://clinica.ejemplo', JWT_ACCESS_SECRET: 'x'.repeat(40) }) }));
vi.mock('@/lib/env', ENV); vi.mock('../src/lib/env', ENV);
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: log }));
vi.mock('../src/modulos/correos-motor/modal', () => ({ textoModal: async () => null }));
vi.mock('../src/modulos/docmed/tipos', () => ({ tipoDoc: async () => ({ titulo: 'Receta Médica' }) }));
const cfg = vi.hoisted(() => ({ alCobrar: '1' }));
vi.mock('../src/modulos/docmed/envio', () => ({ baseUrl: () => 'https://clinica.ejemplo', imCfg: async () => cfg.alCobrar }));
vi.mock('../src/modulos/docmed/util', () => ({ hoyRd: () => '2026-12-18' }));
vi.mock('../src/modulos/docmed/recibo', () => ({
  centroRecibo: async () => ({ nombre: 'Clínica Ficticia', especialidad: '', rnc: '', direccion: '', telefono: '', logo: '', sello: '' }),
  cfgRecibo: async () => ({ papel: 80, titulo: 'Comprobante de indicación médica', cedula: true, edad: true, medico: true, docs: true, sello: false, mensaje: '', pie: '' }),
}));

const { claveCoincide, generarClave, huellaClave } = await import('../src/modulos/visitas/clave');
const { emitirTicket } = await import('../src/modulos/visitas/ticket');
const pet = { ip: '203.0.113.4', ua: 'prueba' } as never;

describe('qr-2a · clave del ticket', () => {
  it('8 caracteres del alfabeto sin letras confusas', () => {
    for (let i = 0; i < 50; i++) expect(generarClave()).toMatch(/^[2-9A-HJKMNP-Z]{8}$/);
  });
  it('solo se guarda la huella y se compara bien', () => {
    const c = generarClave(), h = huellaClave(c);
    expect(h).not.toContain(c);
    expect(claveCoincide(c, h)).toBe(true);
    expect(claveCoincide('ZZZZZZZZ', h)).toBe(false);
    expect(claveCoincide(c, 'basura')).toBe(false);
  });
});

describe('qr-2a · ticket de acceso', () => {
  beforeEach(() => { filas.length = 0; llamadas.length = 0; log.mockClear(); });
  it('reimprimir guarda una clave nueva (solo la huella), deja bitácora y el QR lleva la clave en el fragmento', async () => {
    filas.push({ p: 7, d: '2026-12-18', c: 3 }, // ancla desde la cita
      { id: 11, numero: 'V-2026-000011', impresiones: 1 }, // la visita ya existe
      { nombre: 'Juan', apellido: 'Ejemplo', cedula: '001-0000000-1', pasaporte: null, edad: 34, menor: false, codigo: 'PAC-1', tel: '8095550000' },
      { vence: '2027-03-18' }, // UPDATE de la clave
      { nombre: 'Recepción' }, // usuario
      null); // médico de la cita
    const t = await emitirTicket({ uid: 5 }, 'cita', 3, 'http://localhost', pet, { reimprimir: true });
    if ('omitido' in t) throw new Error('debía imprimir');
    const upd = llamadas.find((x) => x.sql.includes('UPDATE documentos.visitas'))!;
    expect(String(upd.r.h)).toMatch(/^s1\$/);
    expect(claveCoincide(t.acceso.clave.replace('-', ''), String(upd.r.h))).toBe(true);
    expect(t.qr).toBe(`https://clinica.ejemplo/portal/V-2026-000011#k=${t.acceso.clave.replace('-', '')}`);
    expect(t.cfg.titulo).toBe('Ticket de acceso');
    expect(t.paciente.doc[1]).toBe('•••• 0001');
    expect(t.acceso.whatsapp?.texto).toContain(t.acceso.clave);
    expect(log).toHaveBeenCalledWith(5, 'ticket_reimpreso', 'visitas', expect.stringContaining('V-2026-000011'), pet, { referencia: 11 });
  });
  it('una cita sin paciente registrado no da ticket', async () => {
    filas.push({ p: null, d: '2026-12-18', c: 3 });
    await expect(emitirTicket({ uid: 5 }, 'cita', 3, 'http://localhost', pet)).rejects.toMatchObject({ status: 422 });
  });

  // qr-3 (Carlos 23-dic-2026): al cobrar sale solo; reimprimir a mano pide confirmar
  it('a mano, si la visita ya tiene ticket, pide confirmar (409) y no cambia la clave', async () => {
    filas.push({ p: 7, d: '2026-12-18', c: 3 }, { id: 11, numero: 'V-2026-000011', impresiones: 1 });
    await expect(emitirTicket({ uid: 5 }, 'cita', 3, 'http://localhost', pet)).rejects.toMatchObject({ status: 409, codigo: 'ya_impreso' });
    expect(llamadas.some((x) => x.sql.includes('UPDATE documentos.visitas'))).toBe(false);
  });
  it('al cobrar no reimprime: si ya hay ticket de hoy lo omite', async () => {
    cfg.alCobrar = '1';
    filas.push({ p: 7, d: '2026-12-18', c: 3 }, { id: 11, numero: 'V-2026-000011', impresiones: 2 });
    await expect(emitirTicket({ uid: 5 }, 'cita', 3, 'http://localhost', pet, { auto: true })).resolves.toMatchObject({ omitido: 'ya_impreso' });
    expect(log).not.toHaveBeenCalled();
  });
  it('al cobrar, apagado en Plantillas, no imprime nada', async () => {
    cfg.alCobrar = '0';
    await expect(emitirTicket({ uid: 5 }, 'factura', 9, 'http://localhost', pet, { auto: true })).resolves.toMatchObject({ omitido: 'apagado' });
    expect(llamadas).toHaveLength(0);
    cfg.alCobrar = '1';
  });
  it('al cobrar, una factura sin servicios clínicos no da ticket ni crea la visita', async () => {
    filas.push({ p: 7, d: '2026-12-18', c: null }, null); // ancla desde la factura · sin líneas clínicas
    await expect(emitirTicket({ uid: 5 }, 'factura', 9, 'http://localhost', pet, { auto: true })).resolves.toMatchObject({ omitido: 'sin_clinico' });
    expect(llamadas.some((x) => x.sql.includes('documentos.visitas'))).toBe(false);
  });
  it('al cobrar sin paciente registrado se omite en vez de fallar', async () => {
    filas.push({ p: null, d: '2026-12-18', c: null });
    await expect(emitirTicket({ uid: 5 }, 'factura', 9, 'http://localhost', pet, { auto: true })).resolves.toMatchObject({ omitido: 'sin_paciente' });
  });
});
