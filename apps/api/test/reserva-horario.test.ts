/** res-5 · GET /api/publico/cita (configReserva) publica el horario de la clínica: solo días activos y horas HH:MM (P0). */
import { describe, expect, it, vi } from 'vitest';

// Sin base: se reemplaza lo que toca configReserva. Datos ficticios.
const HORARIO = [{ dia: 1, abre: '08:00', cierra: '17:00' }, { dia: 6, abre: '08:00', cierra: '12:00' }];
const consultas: string[] = [];
vi.mock('@/lib/pg', () => ({ sel: vi.fn(async (sql: string) => { consultas.push(sql); return HORARIO; }) }));
vi.mock('@/lib/env', () => ({ env: () => ({ APP_URL: 'https://clinica.example', WEB_RESERVA_ORIGENES: '' }) }));
vi.mock('@/lib/limites', () => ({ permitir: vi.fn(async () => true) }));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error {} }));
const CFG: Record<string, string> = { clinic_nombre_com: 'Clínica Ficticia', clinic_phone: ' 809-555-0100 ', clinic_whatsapp: '', clinic_address: 'Calle 1' };
vi.mock('../src/modulos/acceso/config', () => ({
  cfgTexto: vi.fn(async (k: string, d: string) => CFG[k] ?? d),
  cfgNum: vi.fn(async (_k: string, d: number) => d),
  cfgBool: vi.fn(async (_k: string, d: boolean) => d),
  recargarConfig: vi.fn(),
}));
vi.mock('../src/modulos/acceso/peticion', () => ({ hostDe: () => 'clinica.example' }));
vi.mock('../src/modulos/acceso/captcha', () => ({
  claveSitio: () => '', tipoCaptcha: () => '', mensajeCaptcha: () => '', revisarCaptcha: vi.fn(async () => ''),
}));
vi.mock('../src/modulos/marco/identidad', () => ({ logoDeGrupo: vi.fn(async () => '') }));
vi.mock('../src/modulos/agenda/disponibilidad', () => ({ disponibilidad: vi.fn() }));
vi.mock('../src/modulos/agenda/web/reserva', () => ({ serviciosWeb: vi.fn(async () => []), normalizarFecha: vi.fn(), revisarDia: vi.fn() }));
const { configReserva } = await import('../src/modulos/agenda/web/publico');

describe('res-5: horario en la configuración pública de la reserva', () => {
  it('devuelve el horario tal como lo da la base (día y horas HH:MM)', async () => {
    const c = await configReserva();
    expect(c.horario).toEqual(HORARIO);
    for (const h of c.horario) {
      expect(h.dia).toBeGreaterThanOrEqual(0);
      expect(h.dia).toBeLessThanOrEqual(6);
      expect(h.abre).toMatch(/^\d{2}:\d{2}$/);
      expect(h.cierra).toMatch(/^\d{2}:\d{2}$/);
    }
    expect(c.clinica.telefono).toBe('809-555-0100');
  });

  it('la consulta solo lee días activos, no borrados y con horas, en HH24:MI', async () => {
    await configReserva();
    const sql = consultas.find((q) => q.includes('horarios_atencion')) ?? '';
    // La tabla guarda el domingo como 7 y la página lo espera como 0 (eco-8)
    expect(sql).toContain('dia_semana % 7');
    expect(sql).toMatch(/\bWHERE activo\b/);
    expect(sql).toContain('deleted_at IS NULL');
    expect(sql).toContain('hora_inicio IS NOT NULL');
    expect(sql).toContain('hora_fin IS NOT NULL');
    expect(sql.match(/'HH24:MI'/g)).toHaveLength(2);
  });

  it('no publica nada de citas, pacientes ni médicos', async () => {
    await configReserva();
    const sql = consultas.join('\n');
    expect(sql).not.toMatch(/citas|pacientes|medico/i);
  });
});
