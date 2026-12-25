/** pacs-d3c · las medidas del ecógrafo (DICOM SR): lo que lee el puente, cómo se guardan y cómo llenan el informe. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { htmlCampo, llenarConMedidas, camposDe, medidasEquipoSchema, type CampoPacs } from '@ecovita/shared';
// @ts-expect-error módulo .mjs sin tipos (corre en el mini PC con Node)
import * as L from '../../../tools/puente-pacs/logica.mjs';

const st = vi.hoisted(() => ({ sql: [] as string[], params: [] as Record<string, unknown>[], repetida: false }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (sql: string, prm: Record<string, unknown>) => {
    st.sql.push(sql); st.params.push(prm ?? {});
    if (sql.includes('FROM pacs.medidas_equipo WHERE sop')) return st.repetida ? { '?column?': 1 } : undefined;
    if (sql.includes('FROM pacs.equipos')) return { id: 4, nombre: 'SonoScape E2' };
    if (sql.includes('upper(e.numero_estudio)')) return { id: 9, numero: 'ECO-2026-000123', paciente_id: 123, estado: 'solicitado', firmado: false };
    if (sql.includes('INSERT INTO pacs.medidas_equipo')) return { id: 1 };
    return undefined;
  }),
  ej: vi.fn(async () => 1), sel: vi.fn(async () => []), tx: vi.fn(),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error {} }));
vi.mock('@/lib/archivos', () => ({ guardarArchivo: vi.fn() }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn(async () => undefined) }));
vi.mock('../src/modulos/pacs/imagenes/medidas', () => ({ medidas: () => null }));
const { recibirMedidas } = await import('../src/modulos/pacs/puente/medidas');

const num = (nombre: string, codigo: string, valor: string, u: string, hijos: unknown[] = []) => ({ ValueType: 'NUM',
  ConceptNameCodeSequence: [{ CodeValue: codigo, CodeMeaning: nombre }], ContentSequence: hijos,
  MeasuredValueSequence: [{ NumericValue: valor, MeasurementUnitsCodeSequence: [{ CodeValue: u }] }] });
const media = [{ ValueType: 'CODE', ConceptCodeSequence: [{ CodeMeaning: 'Mean' }] }];
const SR = { Modality: 'SR', SOPClassUID: '1.2.840.10008.5.1.4.1.1.88.33', ContentSequence: [
  { ValueType: 'CONTAINER', ConceptNameCodeSequence: [{ CodeMeaning: 'Fetal Biometry' }], ContentSequence: [
    num('Biparietal Diameter', '11820-8', '52.1', 'mm', media), num('Biparietal Diameter', '11820-8', '52.4', 'mm'),
    num('Femur Length', '11963-6', '3.8', 'cm'), num('Gestational Age', '18185-9', '21.4', 'wk')] }] };

describe('el puente lee el SR', () => {
  it('saca las medidas con su grupo y se queda con la media del equipo', () => {
    expect(L.esSR(SR)).toBe(true);
    expect(L.esSR({ Modality: 'US' })).toBe(false);
    const m = L.medidasDeSR(SR);
    expect(m).toHaveLength(3);
    expect(m[0]).toEqual({ nombre: 'Biparietal Diameter', codigo: '11820-8', valor: 52.1, unidad: 'mm', grupo: 'Fetal Biometry' });
    expect(medidasEquipoSchema.safeParse({ sop_uid: '1.2.3', medidas: m }).success).toBe(true);
  });
});

describe('el informe se llena con las medidas', () => {
  const campo = (id: string, et: string, un: 'mm' | 'cm', v: number | null = null) => htmlCampo({ id, t: 'numero', et, u: ['mm', 'cm'], un, v, dec: 1 } as CampoPacs);
  it('llena por siglas, convierte la unidad y no pisa lo escrito', () => {
    const html = `<p>DBP ${campo('a', 'DBP', 'cm')}, LF ${campo('b', 'LF', 'mm')}, CC ${campo('c', 'CC', 'mm', 180)}</p>`;
    const r = llenarConMedidas(html, L.medidasDeSR(SR));
    expect(r.llenados).toBe(2);
    expect(camposDe(r.html).map((c) => c.v)).toEqual([5.2, 38, 180]);
  });
});

describe('Ecognia guarda las medidas', () => {
  beforeEach(() => Object.assign(st, { sql: [], params: [], repetida: false }));
  const d = { sop_uid: '1.2.3.9', accession: 'ECO-2026-000123', paciente_id: '123', paciente_nombre: 'PEREZ^JUAN', modalidad: 'SR', estacion_ae: 'SONOE2', es_cine: false,
    fecha_nacimiento: '', sexo: '', fecha_estudio: '', medidas: [{ nombre: 'Femur Length', codigo: '11963-6', valor: 3.8, unidad: 'cm', grupo: '' }] };
  it('se unen al estudio con las mismas reglas que las imágenes', async () => {
    expect(await recibirMedidas({ id: 1, nombre: 'Clínica' } as never, d as never, { ip: '1.1.1.1' } as never)).toEqual({ resultado: 'unidas', estudio: 'ECO-2026-000123' });
    expect(st.params.find((x) => 'm' in x)).toMatchObject({ e: 9, eq: 4 });
  });
  it('con otro paciente no se unen', async () => {
    expect(await recibirMedidas({ id: 1, nombre: 'Clínica' } as never, { ...d, paciente_id: '999' } as never, { ip: '1.1.1.1' } as never)).toEqual({ resultado: 'sin_asignar' });
    expect(st.params.find((x) => 'm' in x)).toMatchObject({ e: null });
  });
  it('repetir no duplica', async () => {
    st.repetida = true;
    expect(await recibirMedidas({ id: 1, nombre: 'Clínica' } as never, d as never, { ip: '1.1.1.1' } as never)).toEqual({ resultado: 'repetidas' });
  });
});
