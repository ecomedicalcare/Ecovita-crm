/** pacs-d2 · el puente de la clínica (tools/puente-pacs/logica.mjs) y el alta de equipos de cualquier marca. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo .mjs sin tipos (corre en el mini PC con Node, sin dependencias)
import * as L from '../../../tools/puente-pacs/logica.mjs';
import { datosDicomSchema } from '@ecovita/shared';

const item = (o: Record<string, unknown> = {}) => ({
  accession: 'ECO-2026-000123', paciente_id: '123', paciente_nombre: 'PEREZ^JUAN', fecha_nacimiento: '19900407', sexo: 'M',
  modalidad: 'US', procedimiento: 'Abdomen', ae_title: '', fecha: '20261222', hora: '101500', urgente: false, ...o,
});

describe('lista de trabajo → Orthanc', () => {
  it('lleva el ID de Ecognia y el número del estudio, y sin AE fijo la ve cualquier equipo', () => {
    const t = L.tagsLista(item()).Tags;
    expect(t.PatientID).toBe('123');
    expect(t.AccessionNumber).toBe('ECO-2026-000123');
    expect(t.ScheduledProcedureStepSequence[0].Modality).toBe('US');
    expect(t.ScheduledProcedureStepSequence[0].ScheduledStationAETitle).toBeUndefined();
    expect(L.tagsLista(item({ ae_title: 'SONOE2', urgente: true })).Tags.ScheduledProcedureStepSequence[0].ScheduledStationAETitle).toBe('SONOE2');
    expect(L.tagsLista(item({ urgente: true })).Tags.RequestedProcedurePriority).toBe('STAT');
  });
  it('crea lo nuevo, borra lo que se fue o cambió y deja lo igual', () => {
    const a = item(), b = item({ accession: 'ECO-2026-000124' });
    const actuales = { [a.accession]: { id: 'w1', huella: L.huella(a) }, 'ECO-2026-000999': { id: 'w9', huella: 'x' }, [b.accession]: { id: 'w2', huella: 'vieja' } };
    const d = L.diferenciaLista([a, b], actuales);
    expect(d.crear.map((i: { accession: string }) => i.accession)).toEqual(['ECO-2026-000124']);
    expect(d.borrar.map((x: { id: string }) => x.id).sort()).toEqual(['w2', 'w9']);
    expect(Object.keys(d.quedan)).toEqual([a.accession]);
  });
  it('lo pendiente de días anteriores se presenta como de hoy (equipos que solo piden «hoy»)', () => {
    expect(L.paraHoy(item({ fecha: '20261220' }), '20261222')).toMatchObject({ fecha: '20261222', hora: '000000' });
    expect(L.paraHoy(item(), '20261222').hora).toBe('101500');
    expect(L.hoyDicom('America/Santo_Domingo', new Date('2026-12-23T02:00:00Z'))).toBe('20261222');
  });
});

describe('imagen de Orthanc → Ecognia', () => {
  const tags = { SOPInstanceUID: '1.2.3.4.5', StudyInstanceUID: '1.2.3', SeriesInstanceUID: '1.2.3.4', SeriesNumber: '1', InstanceNumber: '7',
    AccessionNumber: ' ECO-2026-000123 ', PatientID: '123', PatientName: 'PEREZ^JUAN', PatientBirthDate: '19900407', PatientSex: 'M',
    Modality: 'US', StudyDate: '20261222', NumberOfFrames: '120' };
  it('arma datos que Ecognia acepta, con el AE de quien la mandó y el clip marcado', () => {
    const d = L.datosDeInstancia(tags, 'SONOE2');
    expect(d).toMatchObject({ accession: 'ECO-2026-000123', estacion_ae: 'SONOE2', numero_instancia: 7, es_cine: true });
    expect(datosDicomSchema.safeParse(d).success).toBe(true);
  });
  it('no manda lo que no es imagen y reintenta solo lo que vale la pena', () => {
    expect(L.esImagen({ ...tags, Modality: 'SR' })).toBe(false);
    expect(L.esImagen(tags)).toBe(true);
    expect(L.definitiva(200)).toBe(true);
    expect(L.definitiva(400)).toBe(true);
    expect(L.definitiva(401)).toBe(false);
    expect(L.definitiva(503)).toBe(false);
    expect(L.esperaReintento(1)).toBe(30_000);
    expect(L.esperaReintento(20)).toBe(30 * 60_000);
  });
});

// ── Alta de equipos ──
const st = vi.hoisted(() => ({ sql: [] as string[], repetido: false, logs: [] as string[] }));
vi.mock('@/lib/pg', () => ({
  sel: vi.fn(async () => []),
  ej: vi.fn(async () => 1),
  tx: vi.fn(async (fn: (c: unknown) => unknown) => fn({})),
  uno: vi.fn(async (sql: string) => { st.sql.push(sql); if (sql.includes('SELECT nombre FROM pacs.equipos')) return st.repetido ? { nombre: 'Rayos X' } : undefined; return { id: 3, nombre: 'Eco' }; }),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } } }));
vi.mock('@/lib/archivos', () => ({ leerArchivo: vi.fn(), responderArchivo: vi.fn() }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgTexto: vi.fn(async () => '') }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn(async (_u: number, a: string) => { st.logs.push(a); }) }));
const { guardarEquipo } = await import('../src/modulos/pacs/puente/equipos');
const admin = { uid: 1, claims: { rol: 'superadmin', permisos: [] } } as never, sin = { uid: 2, claims: { rol: 'usuario', permisos: [] } } as never;
const p = { ip: '10.0.0.5', ua: 't' } as never;
beforeEach(() => Object.assign(st, { sql: [], repetido: false, logs: [] }));

describe('alta de equipos', () => {
  it('da de alta cualquier equipo con nombre, modalidad y AE Title (en mayúsculas)', async () => {
    const r = await guardarEquipo(admin, { nombre: 'Ecógrafo SonoScape E2', modalidad: 'eco', ae_title: 'sonoe2' }, p);
    expect(r.id).toBe(3);
    expect(st.sql.some((s) => s.includes('INSERT INTO pacs.equipos'))).toBe(true);
    expect(st.logs).toContain('pacs_equipo_crear');
  });
  it('rechaza AE Title inválido o repetido, y a quien no tiene permiso', async () => {
    await expect(guardarEquipo(admin, { nombre: 'Eco', modalidad: 'ECO', ae_title: 'NOMBRE-MUY-LARGO-123' }, p)).rejects.toMatchObject({ status: 400 });
    st.repetido = true;
    await expect(guardarEquipo(admin, { nombre: 'Eco', modalidad: 'ECO', ae_title: 'RX1' }, p)).rejects.toMatchObject({ status: 409 });
    await expect(guardarEquipo(sin, { nombre: 'Eco', modalidad: 'ECO', ae_title: 'ECO1' }, p)).rejects.toMatchObject({ status: 403 });
  });
});
