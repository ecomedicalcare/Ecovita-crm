/** hon-4c2 (CON-hon4c2-001…004): la API dice a la pantalla qué puede hacer quien mira, para no mostrar botones que
 * después responden 403: marcas del ponche, anular y enviar una liquidación de honorarios, y Configuración › Honorarios.
 * Datos ficticios. */
import { describe, expect, it, vi } from 'vitest';

const liq = vi.hoisted(() => ({ id: 1, medico_id: 3, medico: 'Ana Ficticia', mes: '2026-11', hasta: '2026-11-30', estado: 'aprobada',
  persona: 'sociedad', rnc: null, emite_comprobante: false, produccion: 10000, ajustes_previos: 0, minimo: null, complemento: 0, manuales: 0,
  bruto: 10000, retencion_pct: 0, retencion: 0, neto: 10000, calculada_por: 9, objeciones: 0, calculo: '', aprobacion: null, anulacion: null,
  ncf: null, ncf_origen: null, compra_id: null, pagado: 0 }));
// av-3 y av-5: los avisos al celular no se prueban aquí
vi.mock('../src/modulos/avisos/eventos', () => ({ despacharLuego: vi.fn(), avisarCobro: vi.fn(), avisarCobroAnulado: vi.fn(), avisarVentaAnulada: vi.fn(), avisarNotaCredito: vi.fn(), avisarDescuento: vi.fn() }));
vi.mock('../src/modulos/avisos/eventos-ponche', () => ({ avisarMarca: vi.fn(), avisarCorreccion: vi.fn() }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (s: string) => (s.includes('count(*)') ? { n: 0 } : s.includes('honorario_liquidaciones') ? liq : null)),
  sel: vi.fn(async () => []), ej: vi.fn(async () => 1), tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } } }));
vi.mock('@/lib/archivos', () => ({ leerArchivo: vi.fn(), responderArchivo: vi.fn() }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn(async () => undefined) }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgTexto: vi.fn(async () => ''), recargarConfig: vi.fn() }));
vi.mock('../src/modulos/honorarios/liq-compra', () => ({ compraDeLiq: vi.fn(async () => null) }));
for (const m of ['../src/modulos/marco/clinica', '../src/modulos/marco/marcaPropia', '../src/modulos/marco/pie', '../src/modulos/pacientes/impresion/centro'])
  vi.doMock(m, () => ({ olvidarCache: vi.fn() }));
vi.mock('../src/modulos/honorarios/liq-calcular', () => ({ tasaRetencion: vi.fn(async () => 10) }));

const { listarMarcas } = await import('../src/modulos/ponche/hoy');
const { verLiquidacion } = await import('../src/modulos/honorarios/liq-leer');
const { cfgPuede } = await import('../src/modulos/configuracion/comun');
const quien = (permisos: string[]) => ({ uid: 7, claims: { rol: 'rrhh', permisos } }) as never;

describe('hon-4c2: botones según el permiso de quien mira', () => {
  it('CON-001: las marcas dicen si quien mira gestiona el ponche', async () => {
    expect((await listarMarcas(quien(['puede_ver_nomina']), new URLSearchParams())).editar).toBe(false);
    expect((await listarMarcas(quien(['puede_ver_nomina', 'puede_gestionar_ponche']), new URLSearchParams())).editar).toBe(true);
  });

  it('CON-002/003: el detalle de la liquidación dice si quien mira aprueba y paga', async () => {
    const solo = await verLiquidacion(quien(['puede_ver_honorarios']), 1);
    expect([solo.aprueba, solo.paga]).toEqual([false, false]);
    const jefe = await verLiquidacion(quien(['puede_ver_honorarios', 'puede_aprobar_nomina', 'puede_pagar_nomina']), 1);
    expect([jefe.aprueba, jefe.paga]).toEqual([true, true]);
  });

  it('CON-004: Configuración › Honorarios pide ver los honorarios, no solo ver Nómina', () => {
    expect(cfgPuede(quien(['puede_ver_nomina']), 'nomina_honorarios')).toBe(false);
    expect(cfgPuede(quien(['puede_ver_nomina', 'puede_ver_honorarios']), 'nomina_honorarios')).toBe(true);
    expect(cfgPuede(quien(['puede_ver_nomina']), 'nomina_banco')).toBe(true);
  });
});

describe('hon-4c2 (CON-010): errores de validación en español', async () => {
  const { validar } = await import('../src/modulos/nomina/comun');
  const { reporteHonSchema } = await import('@ecovita/shared');
  it('un tipo de reporte no válido avisa en español con las opciones', () => {
    expect(() => validar(reporteHonSchema, { tipo: 'medico', desde: '2026-01', hasta: '2026-02' })).toThrow(/^Elige una opción válida: medicos, estudios/);
  });
  it('el mensaje propio del esquema se respeta', () => {
    expect(() => validar(reporteHonSchema, { desde: 'x', hasta: '2026-02' })).toThrow('Elige el mes de inicio.');
  });
});
