/** doc-1: el formato de bloques y el dibujante único (vista previa = PDF = correo). */
import { describe, expect, it } from 'vitest';
import { plantillaDocSchema } from '../src/documento-bloques';
import { DATOS_EJEMPLO, certificadoEjemplo } from '../src/documento-datos';
import { dibujarDocumento, partirHojas } from '../src/documento-dibujar';

describe('formato de plantilla', () => {
  it('el certificado de ejemplo es válido en carta y media carta', () => {
    expect(plantillaDocSchema.safeParse(certificadoEjemplo('carta')).success).toBe(true);
    expect(plantillaDocSchema.safeParse(certificadoEjemplo('media_carta')).success).toBe(true);
  });
  it('rechaza HTML, colores raros, datos desconocidos y campos de más', () => {
    const base = certificadoEjemplo();
    const malo = (cuerpo: unknown) => plantillaDocSchema.safeParse({ ...base, cuerpo }).success;
    expect(malo([{ tipo: 'html', v: '<script>' }])).toBe(false);
    expect(malo([{ tipo: 'parrafo', contenido: [{ t: 'texto', v: 'x', m: { color: 'red;background:url(x)' } }] }])).toBe(false);
    expect(malo([{ tipo: 'parrafo', contenido: [{ t: 'dato', campo: 'paciente.nombre;x' }] }])).toBe(false);
    expect(malo([{ tipo: 'parrafo', contenido: [], onclick: 'x' }])).toBe(false);
  });
});

describe('dibujante', () => {
  it('escapa el texto y no deja pasar etiquetas', () => {
    const pl = { ...certificadoEjemplo(), cuerpo: [{ tipo: 'parrafo' as const, contenido: [{ t: 'texto' as const, v: '<img src=x onerror=alert(1)> & "c"' }] }] };
    const { html } = dibujarDocumento(pl, { datos: {} });
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt; &amp; &quot;c&quot;');
  });
  it('pone los datos, escapados, y marca los que faltan solo en la vista previa', () => {
    const pl = certificadoEjemplo();
    const vista = dibujarDocumento(pl, { datos: { ...DATOS_EJEMPLO, 'paciente.nombre': 'Ana <b>' } }).html;
    expect(vista).toContain('Ana &lt;b&gt;');
    const sinDatos = dibujarDocumento(pl, { datos: {} });
    expect(sinDatos.html).toContain('[Nombre completo]');
    expect(dibujarDocumento(pl, { datos: {}, vacio: 'blanco' }).html).not.toContain('[Nombre completo]');
  });
  it('descarta imágenes que no son del sistema', () => {
    const pl = certificadoEjemplo();
    const html = dibujarDocumento(pl, { datos: DATOS_EJEMPLO, imagenes: { logo: 'https://malo.example/x.png', firma: '/api/archivos/img?r=abc' } }).html;
    expect(html).not.toContain('malo.example');
    expect(html).toContain('src="/api/archivos/img?r=abc"');
  });
  it('parte en hojas en cada salto y numera las páginas', () => {
    expect(partirHojas([{ tipo: 'salto' }]).length).toBe(1);
    const pl = certificadoEjemplo();
    const dos = { ...pl, cuerpo: [...pl.cuerpo, { tipo: 'salto' as const }, { tipo: 'parrafo' as const, contenido: [{ t: 'texto' as const, v: 'Segunda' }] }] };
    const d = dibujarDocumento(dos, { datos: DATOS_EJEMPLO });
    expect(d.hojas).toBe(2);
    expect(d.html.match(/class="hoja"/g)?.length).toBe(2);
    expect(d.html).toMatch(/data-hoja="2">.*Página <\/span><span style="font-size:8pt">2</);
  });
  it('mide el papel: carta vertical y media carta acostada', () => {
    const c = dibujarDocumento(certificadoEjemplo('carta'), { datos: DATOS_EJEMPLO });
    const m = dibujarDocumento(certificadoEjemplo('media_carta'), { datos: DATOS_EJEMPLO });
    expect([c.ancho, c.alto]).toEqual([216, 279]);
    expect([m.ancho, m.alto]).toEqual([216, 140]);
    expect(m.html).toContain('width:216mm;height:140mm');
  });
});
