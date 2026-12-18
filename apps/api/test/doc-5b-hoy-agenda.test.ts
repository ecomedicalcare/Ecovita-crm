/** doc-5b · el texto de hoy de los avisos de la Agenda pasa a plantilla: Notificaciones si tiene texto, si no el de siempre. */
import { describe, expect, it, vi } from 'vitest';
import { correoTexto, datosDeVariables, defCorreo } from '@ecovita/shared';

const cfg = vi.hoisted(() => ({ v: {} as Record<string, string> }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgTexto: vi.fn(async (k: string) => cfg.v[k] ?? '') }));
vi.mock('../src/modulos/agenda/web/enlace', () => ({ enlaceCita: () => 'https://ejemplo.test/mi-cita/1' }));
vi.mock('../src/modulos/acceso/registro', () => ({}));
vi.mock('../src/modulos/marco/identidad', () => ({ cabeceraCorreo: async () => '' }));
vi.mock('../src/modulos/medicolegal/opciones', () => ({ opcionesDl: async () => ({ dl_correo_asunto: 'Su {documento}', dl_correo_mensaje: 'Línea 1\nLínea 2' }) }));
const { correoHoyAgenda } = await import('../src/modulos/correos-motor/hoy-agenda');

const vars = { '{nombre}': 'Ana Ejemplo', '{estudio}': 'Consulta', '{fecha}': 'lunes, 21 de diciembre de 2026', '{fecha_corta}': '21/12/2026', '{hora}': '9:30 AM', '{clinica}': 'Clínica X', '{medico}': 'Dr. Ficticio' };

describe('doc-5b · texto de hoy de la Agenda', () => {
  it('sin texto en Notificaciones: el de siempre, con saludo, fecha, hora y estudio', async () => {
    cfg.v = {};
    const c = await correoHoyAgenda('confirmacion'), d = datosDeVariables(defCorreo('confirmacion')!, vars);
    expect(correoTexto(c.asunto, d)).toBe('✅ Cita Confirmada — Clínica X');
    expect(correoTexto(c.cuerpo, d)).toBe('Hola, Ana Ejemplo:\n\n📅 Fecha: lunes, 21 de diciembre de 2026\n🕐 Hora: 9:30 AM\n🔬 Estudio: Consulta');
    expect(correoTexto(c.sms, d)).toBe('Hola Ana Ejemplo, su cita en Clínica X para Consulta el 21/12/2026 a las 9:30 AM ha sido CONFIRMADA.');
  });
  it('con texto en Notificaciones: ese; en el SMS y el WhatsApp {fecha} es la fecha corta', async () => {
    cfg.v = { confirm_email_subject: 'Cita {fecha}', sms_confirm_template: 'SMS {fecha}', whatsapp_template_message: 'WA {fecha} {medico}' };
    const c = await correoHoyAgenda('confirmacion'), d = datosDeVariables(defCorreo('confirmacion')!, vars);
    expect(correoTexto(c.asunto, d)).toBe('Cita lunes, 21 de diciembre de 2026');
    expect(correoTexto(c.sms, d)).toBe('SMS 21/12/2026');
    expect(correoTexto(c.whatsapp, d)).toBe('WA 21/12/2026 Dr. Ficticio');
  });
  it('Médico-legales sale de Configuraciones › Legales, con el PDF adjunto', async () => {
    const c = await correoHoyAgenda('medicolegal'), d = { 'documento.tipo': 'Consentimiento', 'paciente.nombre': 'Ana Ejemplo' };
    expect(correoTexto(c.asunto, d)).toBe('Su Consentimiento');
    expect(correoTexto(c.cuerpo, d)).toBe('Estimado(a) Ana Ejemplo:\n\nLínea 1\n\nLínea 2');
    expect(c.adjunto).toBe(true);
  });
});
