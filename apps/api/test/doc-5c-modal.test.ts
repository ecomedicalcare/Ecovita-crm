/** doc-5c (C2) · el modal abre con la plantilla publicada; si no se toca sale su diseño, si se cambia sale lo escrito. */
import { describe, expect, it, vi } from 'vitest';
import { correoDeHoy, defCorreo, TEXTO_CLINICO } from '@ecovita/shared';

const pub = vi.hoisted(() => ({ c: null as unknown }));
vi.mock('@/lib/pg', () => ({ uno: vi.fn(async () => (pub.c ? { contenido: pub.c } : null)) }));
vi.mock('../src/modulos/correos-motor/marca', () => ({ marcaCorreo: async () => ({ clinica: 'Clínica X', logo: null, telefono: '809-000-0000', direccion: '' }) }));
vi.mock('../src/modulos/correos-motor/hoy', () => ({ correoHoy: vi.fn() }));
const { textoModal, correoModal } = await import('../src/modulos/correos-motor/modal');

const vars = { nombre: 'Ana', paciente: 'Ana Ejemplo', codigo: 'EVA-1', clinica: 'Clínica X', telefono: '809-000-0000', enlace: 'https://ejemplo.test/validar/evaluacion?token=T' };

describe('doc-5c · texto del modal', () => {
  it('sin plantilla publicada: null (el módulo sigue con el texto de hoy)', async () => {
    pub.c = null;
    expect(await textoModal('evaluacion', vars)).toBeNull();
    expect(await correoModal('evaluacion', vars, { asunto: '', cuerpo: '' })).toBeNull();
  });
  it('con plantilla: el modal se llena con su texto y, sin tocarlo, sale su diseño con el botón', async () => {
    pub.c = { ...correoDeHoy(defCorreo('evaluacion')!, { ...TEXTO_CLINICO.evaluacion, adjunto: true }), boton: true };
    const t = (await textoModal('evaluacion', vars))!;
    expect(t.asunto).toBe('Su evaluación médica EVA-1 — Clínica X');
    expect(t.cuerpo.startsWith('Estimado/a Ana Ejemplo:')).toBe(true);
    const r = (await correoModal('evaluacion', vars, { asunto: t.asunto, cuerpo: t.cuerpo }))!;
    expect(r.html).toContain('Verificar mi evaluación');
    expect(r.texto).toContain(t.cuerpo.split('\n')[0]);
  });
  it('si se cambia en el modal, sale lo escrito (escapado) con el mismo diseño', async () => {
    const r = (await correoModal('evaluacion', vars, { asunto: 'Otro asunto', cuerpo: 'Hola <b>Ana</b>\n\nSegundo párrafo' }))!;
    expect(r.asunto).toBe('Otro asunto');
    expect(r.html).toContain('Hola &lt;b&gt;Ana&lt;/b&gt;');
    expect(r.html).toContain('Verificar mi evaluación');
  });
});
