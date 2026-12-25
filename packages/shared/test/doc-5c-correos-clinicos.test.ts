/** doc-5c · el informe de PACS (uno y varios) y la evaluación médica como plantillas. Datos ficticios. */
import { describe, expect, it } from 'vitest';
import { PACS_CUERPO0, SECCIONES_CORREO, TEXTO_CLINICO, anexoPacs, correoDeHoy, correoTexto, datosDeVariables, defCorreo, dibujarCorreo } from '../src/index.js';

const marca = { clinica: 'Clínica de Ejemplo', logo: null, telefono: '809-000-0000', direccion: 'Calle Ficticia 1' };

describe('doc-5c · PACS y Evaluaciones', () => {
  it('cada sección con el permiso de configurar su módulo (C1)', () => {
    expect(SECCIONES_CORREO.pacs.permisos).toContain('puede_cfg_pacs');
    expect(SECCIONES_CORREO.evaluaciones.permisos).toContain('puede_cfg_evaluaciones');
    expect(defCorreo('pacs_informes')?.seccion).toBe('pacs');
  });
  it('el texto de hoy de PACS pasa a Datos, con la lista de estudios en varias líneas (C3)', () => {
    const def = defCorreo('pacs_informes')!, c = correoDeHoy(def, { ...TEXTO_CLINICO.pacs_informes, adjunto: true });
    const d = datosDeVariables(def, { nombre: 'Ana', centro: 'Clínica X', lista: '• Eco (P-1)\n• Rx (P-2)' });
    expect(correoTexto(c.cuerpo, d)).toContain('Estimado/a Ana,');
    const html = dibujarCorreo(def, c, d, { marca }).html;
    expect(html).toContain('• Eco (P-1)<br>• Rx (P-2)');
    expect(correoDeHoy(defCorreo('pacs_informe')!, { ...TEXTO_CLINICO.pacs_informe, adjunto: true }).cuerpo.length).toBe(PACS_CUERPO0.split('\n\n').length);
  });
  it('los enlaces de PACS van fijos y escapados debajo del mensaje (C4)', () => {
    const a = anexoPacs([{ numero: 'P-1', tipo: 'Eco <b>', url: 'https://ejemplo.test/v?t=1&x=2' }]);
    expect(a.html).toContain('Eco &lt;b&gt;');
    expect(a.html).toContain('https://ejemplo.test/v?t=1&amp;x=2');
    const def = defCorreo('pacs_informe')!, c = correoDeHoy(def, { ...TEXTO_CLINICO.pacs_informe, adjunto: true });
    const r = dibujarCorreo(def, c, {}, { marca, anexo: a });
    expect(r.html).toContain('Verifique su informe');
    expect(r.texto).toContain('P-1 (Eco <b>): https://ejemplo.test/v?t=1&x=2');
  });
  it('la evaluación trae el botón «Verificar mi evaluación» apagado, como hoy (C4)', () => {
    const def = defCorreo('evaluacion')!, c = correoDeHoy(def, { ...TEXTO_CLINICO.evaluacion, adjunto: true });
    expect(def.boton?.enlace).toBe('envio.validar');
    expect(c.boton).toBe(false);
    expect(c.adjunto).toBe(true);
    expect(correoTexto(c.whatsapp, datosDeVariables(def, { nombre: 'Ana', codigo: 'EVA-1' }))).toBe('Hola Ana, su evaluación médica EVA-1 ya está completada. Puede verificarla aquí:');
  });
});
