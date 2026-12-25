import { describe, expect, it } from 'vitest';
import {
  MAPEO_ZKTECO, codigoRelojSchema, deducirTipo, fechaHoraDe, horaDeReloj, jornadaDe, leerArchivoReloj, normalizarCodigo, permitidas, relojSchema, tipoDeEstado,
  ultimaVigente,
} from '../src/index';

const turno = jornadaDe({ trabaja: true, entrada: '08:00', duracion_min: 540, almuerzo_min: 60 } as never);

describe('pon-3a · relojes de cualquier marca', () => {
  it('lee la hora de pared del reloj en su zona (RD, UTC−4) y respeta la zona si viene', () => {
    expect(new Date(horaDeReloj('2026-12-15 08:03:11')).toISOString()).toBe('2026-12-15T12:03:11.000Z');
    expect(new Date(horaDeReloj('2026-07-01T08:00', 'America/New_York')).toISOString()).toBe('2026-07-01T12:00:00.000Z');
    expect(new Date(horaDeReloj('2026-12-15T08:00:00-05:00')).toISOString()).toBe('2026-12-15T13:00:00.000Z');
  });

  it('entiende la tecla del reloj en números y en palabras', () => {
    expect(['0', '1', '2', '3', '4', '5'].map(tipoDeEstado)).toEqual(['entrada', 'salida', 'almuerzo', 'regreso', 'entrada', 'salida']);
    expect(['Check-In', 'OUT', 'Break Out', 'regreso', 'C/In', 'x', null].map(tipoDeEstado)).toEqual(['entrada', 'salida', 'almuerzo', 'regreso', 'entrada', null, null]);
  });

  it('deduce la marca con el turno cuando el reloj no la dice', () => {
    expect(deducirTipo({ ultima: null, haceMin: null, jornada: turno })).toBe('entrada');
    expect(deducirTipo({ ultima: 'entrada', haceMin: 240, jornada: turno })).toBe('almuerzo');
    expect(deducirTipo({ ultima: 'almuerzo', haceMin: 60, jornada: turno })).toBe('regreso');
    expect(deducirTipo({ ultima: 'regreso', haceMin: 240, jornada: turno })).toBe('salida');
    expect(deducirTipo({ ultima: 'entrada', haceMin: 500, jornada: turno })).toBe('salida');
    expect(deducirTipo({ ultima: 'entrada', haceMin: 300, jornada: null })).toBe('salida');
    // olvidó la salida ayer: la marca de hoy abre otra jornada
    expect(deducirTipo({ ultima: 'entrada', haceMin: 24 * 60, jornada: turno })).toBe('entrada');
  });

  it('normaliza los códigos: los ceros a la izquierda no cuentan', () => {
    expect(normalizarCodigo(' 00012 ')).toBe('12');
    expect(normalizarCodigo('ab-7')).toBe('AB-7');
    expect(codigoRelojSchema.parse({ empleado_id: 1, codigo: '' }).codigo).toBeNull();
    expect(codigoRelojSchema.safeParse({ empleado_id: 1, codigo: '1 2' }).success).toBe(false);
  });

  it('lee el attlog.dat de un ZKTeco y un CSV con día/mes/año y a. m./p. m.', () => {
    const zk = '     12\t2026-12-15 08:03:11\t0\t1\t0\t0\n     12\t2026-12-15 17:01:40\t1\t1\t0\t0\nbasura\n';
    const r = leerArchivoReloj(zk, MAPEO_ZKTECO);
    expect(r.filas).toEqual([{ codigo: '12', hora: '2026-12-15 08:03:11', estado: '0' }, { codigo: '12', hora: '2026-12-15 17:01:40', estado: '1' }]);
    expect(r.errores).toEqual([3]);
    const csv = 'Nombre;Código;Fecha;Hora\nAna;0007;15/12/2026;8:05 a. m.\nAna;0007;15/12/2026;5:10 p. m.';
    const c = leerArchivoReloj(csv, { separador: 'auto', encabezado: true, codigo: 2, fecha: 3, hora: 4, tipo: null, formato: 'dmy' });
    expect(c.filas.map((f) => [f.codigo, f.hora])).toEqual([['7', '2026-12-15 08:05:00'], ['7', '2026-12-15 17:10:00']]);
    expect(fechaHoraDe('12/31/2026', '12:30 a. m.', 'mdy')).toBe('2026-12-31 00:30:00');
    expect(fechaHoraDe('31/31/2026', '10:00', 'dmy')).toBeNull();
  });

  it('el reloj ADMS pide su número de serie y la zona debe existir', () => {
    const base = { nombre: 'Reloj de la entrada', sucursal_id: 1, conexion: 'adms' as const };
    expect(relojSchema.safeParse(base).success).toBe(false);
    expect(relojSchema.parse({ ...base, serie: 'CQZ7232460123' }).zona).toBe('America/Santo_Domingo');
    expect(relojSchema.safeParse({ ...base, serie: 'X', zona: 'Marte/Base' }).success).toBe(false);
  });
});

describe('BTN-001 · una salida olvidada no bloquea la entrada del día siguiente', () => {
  it('la jornada sigue abierta solo dentro del turno más 4 horas (16 h sin turno)', () => {
    expect(ultimaVigente({ ultima: 'entrada', haceMin: 24 * 60 - 5, jornada: turno })).toBeNull();
    expect(permitidas(ultimaVigente({ ultima: 'entrada', haceMin: 24 * 60 - 5, jornada: turno }))).toEqual(['entrada']);
    expect(ultimaVigente({ ultima: 'entrada', haceMin: 300, jornada: turno })).toBe('entrada');
    expect(ultimaVigente({ ultima: 'almuerzo', haceMin: 17 * 60, jornada: null })).toBeNull();
    expect(ultimaVigente({ ultima: 'regreso', haceMin: 15 * 60, jornada: null })).toBe('regreso');
    expect(ultimaVigente({ ultima: 'salida', haceMin: 10, jornada: turno })).toBe('salida');
  });
});
