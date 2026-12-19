/** Lo común de la hoja de recetas y órdenes sin dependencias de la web: escape, papel, colores, medidas y fechas. */
export const e = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const PAPEL = { carta: [[215.9, 279.4], 1.0, 14], media: [[139.7, 215.9], 0.8, 9], a5: [[148, 210], 0.82, 10] } as const;
export const C = { txt: '#1e293b', mut: '#64748b', lin: '#cbd5e1', azul: '#1e3a8a' };
export const medidas = (k: number) => ({ pt: (n: number) => `${Math.round(n * k * 10) / 10}pt`, mm: (n: number) => `${Math.round(n * k * 10) / 10}mm` });
const MESES = ['', 'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const fechaLarga = (f: string) => `${Number(f.slice(8, 10))} de ${MESES[Number(f.slice(5, 7))]} de ${f.slice(0, 4)}`;
export const dmy = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;
