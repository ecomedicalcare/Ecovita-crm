import { describe, expect, it } from 'vitest';
import { crearIcs, textoIcs, utcIcs } from '../src/modulos/reservar/ics';

describe('res-4: .ics de la cita', () => {
  it('pasa la hora de RD (UTC−4) a UTC, también al cruzar la medianoche', () => {
    expect(utcIcs('2026-12-14', '13:00')).toBe('20261214T170000Z');
    expect(utcIcs('2026-12-31', '21:30', 30)).toBe('20270101T020000Z');
  });
  it('escapa comas, punto y coma y saltos de línea', () => {
    expect(textoIcs('a, b; c\nd')).toBe('a\\, b\\; c\\nd');
  });
  it('arma el evento con fin, lugar y dos recordatorios, en CRLF', () => {
    const t = crearIcs({ id: 7, fecha: '2026-12-14', hora: '08:00', minutos: 45, titulo: 'Doppler', lugar: 'Calle 1, Santo Domingo' }, new Date(Date.UTC(2026, 11, 11)));
    expect(t).toContain('DTSTART:20261214T120000Z\r\nDTEND:20261214T124500Z');
    expect(t).toContain('LOCATION:Calle 1\\, Santo Domingo');
    expect(t.match(/BEGIN:VALARM/g)).toHaveLength(2);
    expect(t).toContain('TRIGGER:-P1D');
    expect(t.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
});
