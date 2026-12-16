/** pon-3b · eventos HTTP de relojes de cualquier marca. Datos ficticios. */
import { describe, expect, it } from 'vitest';
import { jsonDe, leerEventoHttp, tipoDeEstado } from '../src/index';

/** Así manda Hikvision una marca por «HTTP listening» (ISAPI, AccessControllerEvent). */
const hikvision = {
  ipAddress: '192.168.1.64', portNo: 80, protocol: 'HTTP', dateTime: '2026-12-16T08:03:12-04:00', activePostCount: 1,
  eventType: 'AccessControllerEvent', eventState: 'active', eventDescription: 'Access Controller Event',
  AccessControllerEvent: { deviceName: 'Entrada', majorEventType: 5, subEventType: 75, name: 'Ana', employeeNoString: '0001',
    cardReaderNo: 1, attendanceStatus: 'checkIn', currentVerifyMode: 'cardOrFaceOrFp', serialNo: 412 },
};

describe('leerEventoHttp', () => {
  it('lee una marca de Hikvision con la hora de afuera y la tecla', () => {
    expect(leerEventoHttp(hikvision)).toEqual([{ codigo: '1', hora: '2026-12-16T08:03:12-04:00', estado: 'checkIn' }]);
  });

  it('ignora latidos, puertas y accesos fallidos', () => {
    expect(leerEventoHttp({ eventType: 'heartBeat', dateTime: '2026-12-16T08:00:00-04:00' })).toEqual([]);
    expect(leerEventoHttp({ ...hikvision, AccessControllerEvent: { ...hikvision.AccessControllerEvent, majorEventType: 3 } })).toEqual([]);
    expect(leerEventoHttp({ Events: [{ Code: 'AccessControl', Data: { UserID: '7', CreateTime: 1797415392, Status: 0 } }] })).toEqual([]);
  });

  it('lee Dahua con hora en segundos (UTC) y varias marcas por envío', () => {
    const r = leerEventoHttp({ Events: [
      { Code: 'AccessControl', Data: { UserID: '7', CreateTime: 1797415392, Type: 'Entry', Status: 1 } },
      { Code: 'AccessControl', Data: { UserID: '8', CreateTime: 1797415400, Type: 'Exit', Status: 1 } },
    ] });
    expect(r.map((x) => [x.codigo, x.estado])).toEqual([['7', 'Entry'], ['8', 'Exit']]);
    expect(r[0]!.hora).toBe(new Date(1797415392000).toISOString());
  });

  it('acepta un webhook sencillo con hora local y «undefined» como sin tecla', () => {
    expect(leerEventoHttp({ pin: 12, time: '2026-12-16 08:05:00', attendanceStatus: 'undefined' }))
      .toEqual([{ codigo: '12', hora: '2026-12-16 08:05:00', estado: null }]);
  });

  it('las palabras de Hikvision y Dahua dan el tipo de marca', () => {
    expect(['checkIn', 'checkOut', 'breakOut', 'breakIn', 'overtimeIn', 'Entry', 'Exit'].map(tipoDeEstado))
      .toEqual(['entrada', 'salida', 'almuerzo', 'regreso', 'entrada', 'entrada', 'salida']);
  });

  it('jsonDe solo acepta JSON', () => {
    expect(jsonDe(' {"a":1} ')).toEqual({ a: 1 });
    expect(jsonDe('--límite\r\nfoto')).toBeNull();
    expect(jsonDe('{roto')).toBeNull();
  });
});
