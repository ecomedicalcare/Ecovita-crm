/** pon-3b · entrada de eventos HTTP (Hikvision, Dahua…) y aviso de reloj callado (R7). Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ reloj: null as unknown, ingresar: vi.fn(), log: vi.fn(async () => undefined) }));
vi.mock('@/lib/pg', () => ({ uno: vi.fn(async () => db.reloj), ej: vi.fn(async () => 1), sel: vi.fn(async () => []) }));
vi.mock('@/lib/http', () => ({
  HttpError: class extends Error { constructor(public status: number, m: string) { super(m); } },
  ipDe: (r: Request) => r.headers.get('x-real-ip'), json: (d: unknown) => new Response(JSON.stringify(d)), resumenError: String,
}));
vi.mock('@/lib/limites', () => ({ permitir: vi.fn(async () => true) }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: db.log }));
vi.mock('../src/modulos/acceso/peticion', () => ({ peticionDe: (r: Request) => ({ ip: r.headers.get('x-real-ip') ?? '10.0.0.9', ua: 'reloj' }) }));
vi.mock('../src/modulos/ponche/reloj-ingresar', () => ({
  COLUMNAS_RELOJ: 'id', ingresarMarcas: db.ingresar,
}));
vi.mock('../src/modulos/ponche/comun', () => ({ huellaDe: (s: string) => `h:${s}` }));

const { recibirEventos } = await import('../src/modulos/ponche/eventos');
const { relojesCallados } = await import('../src/modulos/ponche/avisos-relojes');
const LLAVE = 'llave-ficticia-de-prueba-0123456789';
const evento = { dateTime: '2026-12-16T08:03:12-04:00', AccessControllerEvent: { majorEventType: 5, employeeNoString: '1', attendanceStatus: 'checkIn' } };

describe('recibirEventos', () => {
  beforeEach(() => {
    db.reloj = { id: 3, nombre: 'Entrada', sucursal_id: 1, zona: 'America/Santo_Domingo', usa_teclas: true, conexion: 'http', ip: null };
    db.ingresar.mockReset().mockResolvedValue({ guardadas: 1, repetidas: 0, sin_dueno: 0, cerradas: 0, mensaje: '1 marca guardada.' });
    db.log.mockClear();
  });

  it('Hikvision en multipart con la llave en la dirección: lee el JSON y no toca la foto', async () => {
    const f = new FormData();
    f.append('event_log', JSON.stringify(evento));
    f.append('Picture', new Blob([new Uint8Array(10)], { type: 'image/jpeg' }), 'cara.jpg');
    const r = await recibirEventos(new Request('http://x/api/reloj/eventos/k', { method: 'POST', body: f }), LLAVE);
    expect(r.status).toBe(200);
    expect(db.ingresar).toHaveBeenCalledWith(db.reloj, [{ codigo: '1', hora: '2026-12-16T08:03:12-04:00', estado: 'checkIn' }], 'vivo');
  });

  it('JSON con la llave en la cabecera', async () => {
    await recibirEventos(new Request('http://x', { method: 'POST', headers: { authorization: `Bearer ${LLAVE}`, 'content-type': 'application/json' }, body: JSON.stringify(evento) }));
    expect(db.ingresar).toHaveBeenCalledOnce();
  });

  it('un latido responde 200 sin guardar nada', async () => {
    const r = await recibirEventos(new Request('http://x', { method: 'POST', body: '{"eventType":"heartBeat"}' }), LLAVE);
    expect(await r.json()).toMatchObject({ guardadas: 0 });
    expect(db.ingresar).not.toHaveBeenCalled();
  });

  it('llave mala o de otra IP: 401 y a la bitácora', async () => {
    db.reloj = undefined;
    await expect(recibirEventos(new Request('http://x', { method: 'POST', body: '{}' }), LLAVE)).rejects.toMatchObject({ status: 401 });
    db.reloj = { id: 3, ip: '10.0.0.1' };
    await expect(recibirEventos(new Request('http://x', { method: 'POST', body: '{}' }), LLAVE)).rejects.toMatchObject({ status: 401 });
    expect(db.log).toHaveBeenCalled();
  });
});

describe('relojesCallados (R7)', () => {
  const ahora = new Date('2026-12-16T15:00:00Z');
  const r = (id: number, ultima: string | null, sucursal_id = 1) => ({ id, nombre: `Reloj ${id}`, sucursal_id, ultima, creado: '2026-12-01T00:00:00Z' });

  it('avisa del reloj que lleva 2 horas o más callado con gente de su sede en turno', () => {
    const a = relojesCallados([r(1, '2026-12-16T12:30:00Z'), r(2, '2026-12-16T14:30:00Z'), r(3, null)], new Set([1]), ahora, '2026-12-16');
    expect(a.map((x) => [x.id, x.minutos])).toEqual([['ponche_reloj_1_2026-12-16', 150], ['ponche_reloj_3_2026-12-16', 22500]]);
  });

  it('fuera del horario de su sede no avisa', () => {
    expect(relojesCallados([r(1, '2026-12-16T10:00:00Z', 2)], new Set([1]), ahora, '2026-12-16')).toEqual([]);
    expect(relojesCallados([r(1, '2026-12-16T10:00:00Z', 2)], new Set([null]), ahora, '2026-12-16')).toHaveLength(1);
  });
});
