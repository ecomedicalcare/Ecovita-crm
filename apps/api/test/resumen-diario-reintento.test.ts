import { afterEach, describe, expect, it, vi } from 'vitest';

// Resumen diario del administrador (Carlos, 1-ene-2027: «no me funcionó»): si no sale por ningún canal, se suelta el día
// para que la próxima vuelta del cron lo intente de nuevo, y el resultado queda guardado para verlo en su tarjeta.
const { cfg, apartarDia, soltarDia, correo } = vi.hoisted(() => ({ cfg: {} as Record<string, string>, apartarDia: vi.fn(async () => true), soltarDia: vi.fn(async () => undefined), correo: vi.fn() }));
vi.mock('@/lib/pg', () => ({ sel: vi.fn(async () => []) }));
vi.mock('../src/modulos/agenda/comun', () => ({ ahoraRd: () => '2027-01-01 08:00:00', hoyRd: () => '2027-01-01', exigir: vi.fn(), log: vi.fn(), puede: () => true }));
vi.mock('../src/modulos/agenda/avisos/plantillas', () => ({ horaCorta: (f: string) => f.slice(11, 16) }));
vi.mock('../src/modulos/acceso/config', () => ({
  cfgBool: vi.fn(async (k: string, d: boolean) => (k in cfg ? cfg[k] === '1' : d)),
  cfgTexto: vi.fn(async (k: string, d = '') => cfg[k] ?? d),
}));
vi.mock('../src/modulos/agenda/avisos/apartar', () => ({ apartarDia, soltarDia }));
vi.mock('../src/modulos/agenda/avisos/canales', () => ({ correo, sms: vi.fn(), whatsapp: vi.fn() }));
import { resumenDiario } from '../src/modulos/agenda/avisos/resumenDiario';

afterEach(() => { vi.clearAllMocks(); for (const k of Object.keys(cfg)) delete cfg[k]; });
const encender = () => Object.assign(cfg, { ecognia_envios_automaticos: '1', admin_digest_enabled: '1', admin_digest_hora: '00:00', smtp_admin_email: 'admin@ejemplo.com' });

describe('resumen diario al administrador', () => {
  it('si el correo falla, suelta el día para reintentar y guarda el resultado', async () => {
    encender(); correo.mockResolvedValue({ ok: false, error: 'credenciales' });
    const r = await resumenDiario();
    expect(r.enviados).toEqual([]);
    expect(soltarDia).toHaveBeenCalledWith('admin_digest_last_sent', expect.any(String));
    expect(apartarDia).toHaveBeenCalledWith('admin_digest_ultimo', expect.stringMatching(/falló: email \(credenciales\).*se reintenta/), 'notificaciones');
  });
  it('si sale, el día queda marcado y el resultado se guarda sin reintento', async () => {
    encender(); correo.mockResolvedValue({ ok: true });
    const r = await resumenDiario();
    expect(r.enviados).toEqual(['email']);
    expect(soltarDia).not.toHaveBeenCalled();
    expect(apartarDia).toHaveBeenCalledWith('admin_digest_ultimo', expect.not.stringMatching(/reintenta/), 'notificaciones');
  });
  it('la prueba manual no toca el día ni el último envío', async () => {
    encender(); correo.mockResolvedValue({ ok: false, error: 'x' });
    await resumenDiario(true);
    expect(soltarDia).not.toHaveBeenCalled();
    expect(apartarDia).not.toHaveBeenCalled();
  });
  it('con los envíos automáticos apagados no envía nada', async () => {
    encender(); cfg.ecognia_envios_automaticos = '0';
    const r = await resumenDiario();
    expect(r.msg).toMatch(/apagados/);
    expect(correo).not.toHaveBeenCalled();
  });
});
