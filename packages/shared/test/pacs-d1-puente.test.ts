/** pacs-d1 · la regla de unión del puente PACS (P0: nada se pega a un paciente por adivinanza) y los formatos DICOM. */
import { describe, expect, it } from 'vitest';
import { datosDicomSchema, decidirUnion, fechaDicom, mismoPaciente, nombreDicom, sexoDicom, type EstudioUnion } from '../src/pacs/puente';

const est = (o: Partial<EstudioUnion> = {}): EstudioUnion => ({ id: 9, paciente_id: 123, estado: 'solicitado', firmado: false, ...o });
const d = (accession = 'ECO-2026-000123', paciente_id = '123') => ({ accession, paciente_id });

describe('pacs-d1 · decidirUnion', () => {
  it('une cuando coinciden el número de estudio y el ID del paciente', () => {
    expect(decidirUnion(d(), true, est())).toEqual({ unir: true });
    expect(decidirUnion(d(), true, est({ estado: 'en_proceso' }))).toEqual({ unir: true });
  });
  it('un equipo que no está dado de alta va a la bandeja', () => {
    expect(decidirUnion(d(), false, est())).toEqual({ unir: false, motivo: 'equipo_desconocido' });
  });
  it('sin número de estudio, o con uno que no existe, va a la bandeja', () => {
    expect(decidirUnion(d('  '), true, null)).toEqual({ unir: false, motivo: 'sin_numero' });
    expect(decidirUnion(d('ECO-2026-999999'), true, null)).toEqual({ unir: false, motivo: 'estudio_no_existe' });
  });
  it('el ID del paciente tiene que coincidir: sin ID o con otro, a la bandeja', () => {
    expect(decidirUnion(d(undefined, ''), true, est())).toEqual({ unir: false, motivo: 'sin_paciente' });
    expect(decidirUnion(d(undefined, '124'), true, est())).toEqual({ unir: false, motivo: 'paciente_distinto' });
    expect(decidirUnion(d(undefined, 'JUAN PEREZ'), true, est())).toEqual({ unir: false, motivo: 'paciente_distinto' });
    expect(decidirUnion(d(), true, est({ paciente_id: null }))).toEqual({ unir: false, motivo: 'paciente_distinto' });
  });
  it('un estudio cancelado o con el informe firmado no recibe imágenes', () => {
    expect(decidirUnion(d(), true, est({ estado: 'cancelado' }))).toEqual({ unir: false, motivo: 'cancelado' });
    expect(decidirUnion(d(), true, est({ firmado: true }))).toEqual({ unir: false, motivo: 'firmado' });
  });
  it('acepta los ceros a la izquierda que agregan algunos equipos, pero no otro número', () => {
    expect(mismoPaciente('000123', 123)).toBe(true);
    expect(mismoPaciente(' 123 ', 123)).toBe(true);
    expect(mismoPaciente('1230', 123)).toBe(false);
    expect(mismoPaciente('12a3', 123)).toBe(false);
  });
});

describe('pacs-d1 · formatos DICOM', () => {
  it('nombre en PN, en mayúsculas y sin tildes', () => {
    expect(nombreDicom('José Ángel', 'Núñez Peña')).toBe('NUNEZ PENA^JOSE ANGEL');
    expect(nombreDicom('Ana^María', '')).toBe('^ANA MARIA');
  });
  it('fecha AAAAMMDD y sexo M, F u O', () => {
    expect(fechaDicom('1990-04-07')).toBe('19900407');
    expect(fechaDicom(null)).toBe('');
    expect(sexoDicom('F')).toBe('F');
    expect(sexoDicom('Otro')).toBe('O');
  });
  it('los datos del puente exigen un SOPInstanceUID válido', () => {
    expect(datosDicomSchema.safeParse({ sop_uid: '1.2.840.113619.2.55.3' }).success).toBe(true);
    expect(datosDicomSchema.safeParse({ sop_uid: '1.2.abc' }).success).toBe(false);
    expect(datosDicomSchema.safeParse({}).success).toBe(false);
  });
});
