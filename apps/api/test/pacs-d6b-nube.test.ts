/** pacs-d6b · el puente sube los originales al visor avanzado en la nube (tools/puente-pacs/nube.mjs). */
import { afterEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo .mjs sin tipos (corre en el mini PC con Node, sin dependencias)
import * as L from '../../../tools/puente-pacs/logica.mjs';
// @ts-expect-error módulo .mjs sin tipos
import * as N from '../../../tools/puente-pacs/nube.mjs';
import { alertasPuente, estadoPuenteSchema } from '@ecovita/shared';

type Estado = { nubeUrl: string | null; nube: { id: string; intentos: number; proximo: number }[]; subidos: unknown[] };
const estado = (o: Partial<Estado> = {}): Estado => ({ nubeUrl: 'https://visor.ejemplo.test', nube: [], subidos: [], ...o });
const resp = (status: number, cuerpo: unknown = {}) => ({
  ok: status >= 200 && status < 300, status, json: async () => cuerpo, arrayBuffer: async () => new ArrayBuffer(4),
});
// Orthanc local ficticio: tags y archivo de cualquier instancia
const orthanc = vi.fn(async (ruta: string) => ruta.endsWith('/simplified-tags')
  ? resp(200, { SOPInstanceUID: '1.2.3.' + ruta.split('/')[2], StudyInstanceUID: '1.2.826.0.1' })
  : ruta === '/instances' ? resp(200, ['a', 'b']) : resp(200));

afterEach(() => { vi.unstubAllGlobals(); orthanc.mockClear(); });

describe('respuesta de la nube', () => {
  it('200 sube, 400/415 se descarta y lo demás se reintenta', () => {
    expect(L.respuestaNube(200)).toBe('ok');
    expect(L.respuestaNube(400)).toBe('descartar');
    expect(L.respuestaNube(415)).toBe('descartar');
    for (const s of [401, 403, 500, 502, 503]) expect(L.respuestaNube(s)).toBe('reintentar');
  });
  it('el latido reporta hasta 1000 y deja el resto para el siguiente', () => {
    const r = L.loteSubidos(Array.from({ length: 1203 }, (_, i) => i));
    expect(r.lote).toHaveLength(1000);
    expect(r.resto).toHaveLength(203);
  });
});

describe('cola de la nube', () => {
  it('sin la dirección del visor no encola ni sube nada', async () => {
    const e = estado({ nubeUrl: null });
    N.encolarNube(e, ['a']);
    await N.subirNube(e, orthanc, 'ecp_x', () => {});
    expect(e.nube).toHaveLength(0);
    expect(orthanc).not.toHaveBeenCalled();
  });
  it('no repite un original que ya está en la cola', () => {
    const e = estado();
    N.encolarNube(e, ['a', 'b']);
    N.encolarNube(e, ['b', 'c']);
    expect(e.nube.map((x) => x.id)).toEqual(['a', 'b', 'c']);
  });
  it('la primera vez que conoce la dirección encola todo lo que ya tenía', async () => {
    const e = estado({ nubeUrl: null });
    await N.primeraVez(e, orthanc, 'https://visor.ejemplo.test');
    expect(e.nube.map((x) => x.id)).toEqual(['a', 'b']);
    await N.primeraVez(e, orthanc, 'https://visor.ejemplo.test');
    expect(orthanc).toHaveBeenCalledTimes(1);
  });
});

describe('subida', () => {
  it('sube con la clave del puente y anota el original para el latido', async () => {
    const f = vi.fn(async () => resp(200));
    vi.stubGlobal('fetch', f);
    const e = estado({ nube: [{ id: 'a', intentos: 0, proximo: 0 }] });
    await N.subirNube(e, orthanc, 'ecp_clave', () => {});
    expect(f).toHaveBeenCalledWith('https://visor.ejemplo.test/instances', expect.objectContaining({ method: 'POST' }));
    const init = (f.mock.calls[0] as unknown[])[1] as { headers: Record<string, string> };
    expect(init.headers.Authorization).toBe('Bearer ecp_clave');
    expect(e.subidos).toEqual([{ sop: '1.2.3.a', study: '1.2.826.0.1' }]);
    expect(e.nube).toHaveLength(0);
  });
  it('si la nube falla, lo deja en la cola con espera; si lo rechaza, lo descarta y avisa', async () => {
    const notas: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async () => resp(503)));
    const e = estado({ nube: [{ id: 'a', intentos: 0, proximo: 0 }] });
    await N.subirNube(e, orthanc, 'ecp_x', (m: string) => notas.push(m));
    expect(e.nube[0]).toMatchObject({ id: 'a', intentos: 1 });
    expect(e.nube[0].proximo).toBeGreaterThan(Date.now());
    vi.stubGlobal('fetch', vi.fn(async () => resp(415)));
    const d = estado({ nube: [{ id: 'b', intentos: 0, proximo: 0 }] });
    await N.subirNube(d, orthanc, 'ecp_x', (m: string) => notas.push(m));
    expect(d.nube).toHaveLength(0);
    expect(d.subidos).toHaveLength(0);
    expect(notas.at(-1)).toMatch(/rechazó/);
  });
  it('sube como mucho 50 por vuelta para no tapar el internet de la clínica', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => resp(200)));
    const e = estado({ nube: Array.from({ length: 70 }, (_, i) => ({ id: `i${i}`, intentos: 0, proximo: 0 })) });
    await N.subirNube(e, orthanc, 'ecp_x', () => {});
    expect(e.subidos).toHaveLength(50);
    expect(e.nube).toHaveLength(20);
  });
});

describe('latido con la nube', () => {
  it('un puente viejo (sin campos de nube) sigue siendo válido', () => {
    const r = estadoPuenteSchema.parse({});
    expect(r.cola_nube).toBe(0);
    expect(r.en_nube).toEqual([]);
  });
  it('rechaza UIDs que no son DICOM', () => {
    expect(() => estadoPuenteSchema.parse({ en_nube: [{ sop: "1.2'; DROP", study: '1.2' }] })).toThrow();
  });
});

describe('aviso de la nube (pacs-d6d)', () => {
  const ahora = Date.parse('2026-12-27T12:00:00Z');
  const p = { nombre: 'Sala 1', ultima_conexion: '2026-12-27T11:59:00Z', cola: 0, ultimo_error: null };
  it('avisa si hay cola y no llega nada desde hace una hora o nunca llegó', () => {
    expect(alertasPuente([{ ...p, cola_nube: 12, ultima_subida_nube: '2026-12-27T10:30:00Z' }], 0, ahora)[0]).toMatchObject({ tipo: 'nube' });
    expect(alertasPuente([{ ...p, cola_nube: 1, ultima_subida_nube: null }], 0, ahora)[0].titulo).toMatch(/^1 original espera/);
  });
  it('no avisa sin cola, si sigue subiendo, ni si el visor no está instalado', () => {
    expect(alertasPuente([{ ...p, cola_nube: 12, ultima_subida_nube: '2026-12-27T11:40:00Z' }], 0, ahora)).toEqual([]);
    expect(alertasPuente([{ ...p, cola_nube: 0, ultima_subida_nube: null }], 0, ahora)).toEqual([]);
    expect(alertasPuente([p], 0, ahora)).toEqual([]);
  });
});
