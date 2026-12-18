/** doc-2: marcadores ⇄ Datos, piezas del sistema y varias hojas. Datos ficticios. */
import { describe, expect, it } from 'vitest';
import {
  bloquesATexto, certificadoEjemplo, cortesPorMedida, dibujarDocumento, expandirPiezas, insertarCortes, plantillaDocSchema, textoABloques, type PlantillaDoc,
} from '../src/index';

const LABORAL = 'se encuentra imposibilitad[N] de ejercer sus labores desde el día [FECHA_INICIO] hasta el día [FECHA_FIN], por diagnóstico de <strong>[DIAGNÓSTICO]</strong>.';

describe('doc-2 · marcadores ⇄ Datos (E4)', () => {
  it('los marcadores pasan a Datos y vuelven iguales al guardar', () => {
    const bs = textoABloques(LABORAL);
    expect(bs).toHaveLength(1);
    const p = bs[0]!;
    if (p.tipo !== 'parrafo') throw new Error('se esperaba un párrafo');
    expect(p.contenido.filter((x) => x.t === 'dato').map((x) => x.t === 'dato' && x.campo)).toEqual(['paciente.letra', 'documento.fecha_inicio', 'documento.fecha_fin', 'documento.diagnostico']);
    expect(p.contenido.find((x) => x.t === 'dato' && x.campo === 'documento.diagnostico')).toMatchObject({ m: { b: true } });
    expect(bloquesATexto(bs)).toBe(LABORAL);
  });
  it('párrafos, saltos de línea y B/I/U se conservan; lo desconocido queda como texto', () => {
    const t = 'Hola [NOMBRE], <em>[TRATAMIENTO]</em>\n<u>[XYZ]</u>\n\nSegundo párrafo con [ARTÍCULO].';
    const bs = textoABloques(t);
    expect(bs).toHaveLength(2);
    expect(bloquesATexto(bs)).toBe(t);
  });
  it('«Restaurar»: el texto de antes vuelve a dar los mismos bloques', () => {
    const antes = textoABloques(LABORAL), editado = bloquesATexto([...antes, { tipo: 'parrafo', contenido: [{ t: 'texto', v: 'cambio' }] }]);
    expect(editado).not.toBe(LABORAL);
    expect(textoABloques(LABORAL)).toEqual(antes);
  });
});

describe('doc-2 · piezas del sistema', () => {
  const pl: PlantillaDoc = { ...certificadoEjemplo(), cuerpo: [{ tipo: 'sistema', pieza: 'titulo' }, { tipo: 'sistema', pieza: 'texto' }, { tipo: 'sistema', pieza: 'paciente' }],
    pie: [{ tipo: 'columnas', anchos: [74, 26], columnas: [[{ tipo: 'sistema', pieza: 'firmas' }], [{ tipo: 'sistema', pieza: 'qr' }]] }] };
  it('el formato acepta piezas y anchos de columna, y rechaza una pieza desconocida', () => {
    expect(plantillaDocSchema.safeParse(pl).success).toBe(true);
    expect(plantillaDocSchema.safeParse({ ...pl, cuerpo: [{ tipo: 'sistema', pieza: 'script' }] }).success).toBe(false);
  });
  it('sin la pieza sale su recuadro; con ella, su HTML; en blanco no sale nada', () => {
    const vista = dibujarDocumento(pl, { datos: {}, vacio: 'marca' }).html;
    expect(vista).toContain('Datos del paciente</div>');
    const d = dibujarDocumento(pl, { datos: {}, vacio: 'blanco', piezas: { titulo: '<h1>CERT</h1>', paciente: '' }, aviso: '<div class="aviso">ANULADO</div>', css: '.x{color:red}' }).html;
    expect(d).toContain('<div class="doc-sis doc-sis--titulo"><h1>CERT</h1></div>');
    expect(d).not.toContain('class="doc-sis doc-sis--vacia"');
    expect(d).toContain('<main class="doc-cuerpo"><div class="aviso">ANULADO</div><div class="doc-b" data-b="0">');
    expect(d).toContain('grid-template-columns:minmax(0,74fr) minmax(0,26fr)');
    expect(d).toContain('.x{color:red}</style>');
  });
  it('doc-2b: las franjas ponen sus variables en la hoja; sin color, las piezas usan el azul de siempre', () => {
    const verde = dibujarDocumento({ ...pl, pagina: { ...pl.pagina, franjas: '#16a34a' } }, { datos: {} }).html;
    expect(verde).toContain('--fr-linea:#16a34a;--fr-fondo:#eff9f2;');
    const sin = dibujarDocumento({ ...pl, pagina: { ...pl.pagina, franjas: 'ninguna' } }, { datos: {} }).html;
    expect(sin).toContain('--fr-fondo:transparent;');
    expect(sin).not.toContain('--fr-linea');
    expect(dibujarDocumento(pl, { datos: {} }).html).not.toContain('--fr-');
    // el sombreado de zona de doc-2 ya no se dibuja (lo guardado se sigue aceptando)
    expect(dibujarDocumento({ ...pl, pagina: { ...pl.pagina, fondos: { pie: '#eff6ff' } } }, { datos: {} }).html).not.toContain('.doc-pie{background');
    expect(plantillaDocSchema.safeParse({ ...pl, pagina: { ...pl.pagina, franjas: 'url(x)' } }).success).toBe(false);
  });
  it('una pieza en partes se reparte en un bloque por parte', () => {
    const ex = expandirPiezas(pl, { texto: ['a', 'b', 'c'] });
    expect(ex.cuerpo.map((b) => (b.tipo === 'sistema' ? `${b.pieza}${b.parte ?? ''}` : b.tipo))).toEqual(['titulo', 'texto0', 'texto1', 'texto2', 'paciente']);
    const d = dibujarDocumento(ex, { datos: {}, piezas: { texto: ['<p>a</p>', '<p>b</p>', '<p>c</p>'] } }).html;
    expect(d).toContain('data-b="2"><div class="doc-sis doc-sis--texto"><p>b</p></div>');
  });
});

describe('doc-2 · varias hojas', () => {
  const b = (i: number, arriba: number, abajo: number) => ({ i, arriba, abajo });
  it('corta antes del bloque que ya no cabe, y sigue cortando en la hoja nueva', () => {
    expect(cortesPorMedida([{ alto: 100, bloques: [b(0, 0, 40), b(1, 40, 90), b(2, 90, 130), b(3, 130, 180), b(4, 180, 240)] }])).toEqual([2, 4]);
  });
  it('si todo cabe no corta, y un bloque más alto que la hoja se queda solo en la suya', () => {
    expect(cortesPorMedida([{ alto: 100, bloques: [b(0, 0, 50), b(1, 50, 99)] }])).toEqual([]);
    expect(cortesPorMedida([{ alto: 100, bloques: [b(0, 0, 150), b(1, 150, 160)] }])).toEqual([1]);
  });
  it('los cortes se vuelven «Salto de página» y el dibujo tiene esas hojas', () => {
    const pl: PlantillaDoc = { ...certificadoEjemplo(), cuerpo: [0, 1, 2, 3].map((k) => ({ tipo: 'parrafo', contenido: [{ t: 'texto', v: `p${k}` }] })) };
    const con = insertarCortes(pl, [2]);
    expect(con.cuerpo.map((x) => x.tipo)).toEqual(['parrafo', 'parrafo', 'salto', 'parrafo', 'parrafo']);
    const d = dibujarDocumento(con, { datos: {} });
    expect(d.hojas).toBe(2);
    expect(d.html).toContain('data-b="3"');
  });
});
