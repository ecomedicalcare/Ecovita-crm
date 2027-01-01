import { describe, expect, it } from 'vitest';
import { PRESETS_SMTP } from '@ecovita/shared';
import { clavesSmtp, dondeSeConsigue } from '../src/modulos/configuracion/hub/claves';

describe('qué va en Usuario y Contraseña de cada servidor SMTP (Carlos, 31-dic-2026)', () => {
  it('Mailjet: el usuario es la API Key y la contraseña la Secret Key', () => {
    expect(clavesSmtp('in-v3.mailjet.com')).toMatchObject({ usuario: 'API Key', clave: 'Secret Key' });
    expect(clavesSmtp(' IN-V3.MAILJET.COM ')?.usuario).toBe('API Key');
  });
  it('cada atajo de servidor tiene su explicación, y Amazon SES sirve en cualquier región', () => {
    for (const [n, host] of PRESETS_SMTP) expect(clavesSmtp(host), n).toBeDefined();
    expect(clavesSmtp('email-smtp.eu-west-1.amazonaws.com')?.usuario).toBe('SMTP username');
  });
  it('un servidor desconocido no inventa nada', () => {
    expect(clavesSmtp('mail.miclinica.com')).toBeUndefined();
    expect(clavesSmtp(null)).toBeUndefined();
  });
  it('SMS y WhatsApp dicen dónde se consigue cada credencial', () => {
    expect(dondeSeConsigue('whatsapp', 'meta', 'cuenta')).toMatch(/API Setup/);
    expect(dondeSeConsigue('sms', 'twilio', 'clave')).toMatch(/Twilio/);
  });
});
