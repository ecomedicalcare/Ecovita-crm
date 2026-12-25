/** doc-5a · correos al paciente: el texto de hoy pasa a plantilla sin cambiar lo que dice, y el dibujante es seguro. Datos ficticios. */
import { describe, expect, it } from 'vitest';
import {
  CORREO_CERT_DEFECTO, asuntoTexto, correoDeHoy, correoPlantillaSchema, correoTexto, datosDeVariables, defCorreo, dibujarCorreo, rellenar, textoVarsABloques,
} from '../src/index.js';

const marca = { clinica: 'Clínica de Ejemplo', logo: null, telefono: '809-000-0000', direccion: 'Calle Ficticia 1' };
const vars = { paciente: 'Ana Ejemplo', numero: 'CERT-1', tipo: 'Reposo', fecha: '18/12/2026', destino: 'España', centro: 'Clínica de Ejemplo', enlace: 'https://ejemplo.test/v/1' };

describe('doc-5a · correos', () => {
  it('convierte las variables de hoy en Datos y deja las desconocidas como texto', () => {
    const [p] = textoVarsABloques('Hola {nombre}, {raro}\nlínea 2', { '{nombre}': 'paciente.primer_nombre' });
    expect(p).toEqual({ tipo: 'parrafo', contenido: [{ t: 'texto', v: 'Hola ' }, { t: 'dato', campo: 'paciente.primer_nombre' }, { t: 'texto', v: ', {raro}' }, { t: 'linea' }, { t: 'texto', v: 'línea 2' }] });
  });
  it('la primera versión dice lo mismo que el correo de hoy (G2)', () => {
    const def = defCorreo('certificado')!;
    const c = correoDeHoy(def, { asunto: CORREO_CERT_DEFECTO.asunto, cuerpo: CORREO_CERT_DEFECTO.cuerpo, whatsapp: 'Hola {nombre}: {enlace}', adjunto: true });
    expect(correoPlantillaSchema.safeParse(c).success).toBe(true);
    const d = datosDeVariables(def, { ...vars, nombre: 'Ana' });
    expect(asuntoTexto(c.asunto, d)).toBe(rellenar(CORREO_CERT_DEFECTO.asunto, vars));
    expect(correoTexto(c.cuerpo, d)).toBe(rellenar(CORREO_CERT_DEFECTO.cuerpo, vars));
    expect(correoTexto(c.whatsapp, d)).toBe('Hola Ana: https://ejemplo.test/v/1');
  });
  it('escapa los Datos, enlaza solo direcciones http(s) y pone el botón solo con enlace', () => {
    const def = defCorreo('indicacion')!;
    const c = correoDeHoy(def, { asunto: '{titulo}', cuerpo: 'Hola {paciente}. {enlace}', whatsapp: '', sms: '{centro}', adjunto: false });
    const d = dibujarCorreo(def, c, { 'paciente.nombre': '<script>alert(1)</script>', 'envio.enlace': 'https://ejemplo.test/d/1', 'documento.tipo': 'Receta', 'clinica.nombre': 'X' }, { marca });
    expect(d.html).not.toContain('<script>alert');
    expect(d.html).toContain('&lt;script&gt;');
    expect(d.html).toContain('<a href="https://ejemplo.test/d/1"');
    expect(d.html).toContain('Ver mi documento');
    expect(d.asunto).toBe('Receta');
    expect(d.sms).toBe('X');
    const sin = dibujarCorreo(def, c, { 'envio.enlace': 'javascript:alert(1)' }, { marca });
    expect(sin.html).not.toContain('href="javascript:');
    expect(sin.html).not.toContain('Ver mi documento');
  });
  it('rechaza HTML o bloques desconocidos en la plantilla', () => {
    expect(correoPlantillaSchema.safeParse({ asunto: [{ tipo: 'html', v: '<b>' }], cuerpo: [], boton: true, adjunto: true, whatsapp: [], sms: [] }).success).toBe(false);
  });
});
