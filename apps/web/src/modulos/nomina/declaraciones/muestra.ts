import { CAMPOS_DECL, CAMPOS_LOTE_DECL, archivoPlantilla, valoresEmpleado, type EmpleadoDecl, type FormatoDecl, type Plantilla } from '@ecovita/shared';

/** Vista previa de un formato de declaración con dos empleados ficticios (nom-7d); en ancho fijo cada espacio es «·». */
const MUESTRA: EmpleadoDecl[] = [
  { codigo: 'E-001', documento: '001-0000001-1', nss: null, nombres: 'Ana', apellidos: 'Ejemplo Ficticia', sexo: 'F', nacimiento: '1990-05-04',
    cargo: 'Recepción', departamento: 'Administración', tipo: 'fijo', ingreso: '2024-01-15', salario: 35_000, cotizable: 35_000, gravable: 32_500,
    bruto: 35_000, isr: 0, novedad: { tipo: 'ingreso', fecha: '2026-12-01' } },
  { codigo: 'E-002', documento: 'PA1234567', nss: null, nombres: 'Luis', apellidos: 'Muestra', sexo: 'M', nacimiento: '1985-11-20',
    cargo: 'Técnico de imágenes', departamento: 'Imágenes', tipo: 'fijo', ingreso: '2022-03-01', salario: 60_000, cotizable: 60_000, gravable: 56_200,
    bruto: 62_000, isr: 2_150.75, novedad: { tipo: 'salario', fecha: '2026-12-16' } },
];

export function vistaPreviaDecl(t: FormatoDecl, p: Plantilla): string {
  const extra = (p.cabecera.length ? 1 : 0) + (p.pie.length ? 1 : 0) + (p.tipo === 'separado' && p.titulos ? 1 : 0);
  const txt = archivoPlantilla(p, CAMPOS_DECL[t], CAMPOS_LOTE_DECL, MUESTRA.map((e, i) => valoresEmpleado(e, p, i)), {
    rnc: '101000001', empresa: 'Clinica Ejemplo', periodo: '2026-12-01', fecha: '2027-01-05', cantidad: 2, registros: 2 + extra,
    total_ss: 95_000, total_isr: 2_150.75,
  });
  return txt.replace(/\r\n$/, '').split('\r\n').map((l) => (p.tipo === 'fijo' ? l.replace(/ /g, '·') : l.replace(/\t/g, '⇥'))).join('\n');
}
