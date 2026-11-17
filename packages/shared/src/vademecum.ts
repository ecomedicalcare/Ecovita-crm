/** Vademécum (vademecum.php): catálogo de medicamentos que alimenta las recetas. */
export type VistaVad = 'todos' | 'controlados' | 'receta' | 'libre' | 'incompletos' | 'inactivos';
export interface MedFila {
  id: number; nombre_comercial: string; principio_activo: string | null; concentracion: string | null; forma_farmaceutica: string | null;
  laboratorio: string | null; categoria: string | null; dosis_usual: string | null; es_controlado: boolean; requiere_receta: boolean; activo: boolean;
  via_usual: string | null; frecuencia_usual: string | null; duracion_usual: string | null; tiene_ind: boolean; tiene_contra: boolean;
  usos: number; ultima: string | null; falta: string[];
}
export interface PaginaVad { items: MedFila[]; total: number; page: number; pages: number; desde_n: number; hasta_n: number }
export interface ResumenVad {
  ts: string;
  catalogo: { activos: number; inactivos: number; controlados: number; receta: number; libre: number; categorias: number; c_pa: number; c_dosis: number; c_poso: number; c_contra: number };
  top: { n: string; c: number }[]; fuera_catalogo: number; categorias: { c: string; n: number }[]; formas: string[]; incompletos: number;
}
export interface MedFicha extends Omit<MedFila, 'tiene_ind' | 'tiene_contra' | 'usos' | 'ultima' | 'falta'> {
  indicaciones: string | null; contraindicaciones: string | null; reacciones_adversas: string | null;
}
export interface FichaVad {
  medicamento: MedFicha;
  uso: { total: number; n90: number; ultima: string | null; pacientes: { id: number; nombre: string; fecha: string; veces: number }[];
    pautas: { dosis: string | null; frecuencia: string | null; duracion: string | null; n: number }[] };
}
export interface PermisosVad { gestionar: boolean; recetar: boolean }
export interface ImportVad {
  previsualizar?: boolean; filas: number; nuevos: number; actualizar: number; duplicados: number; errores: number; detalle_errores: string[];
  muestra?: { fila: number; nombre: string; concentracion: string; principio: string; categoria: string; controlado: boolean; estado: string }[];
  columnas?: string[]; insertados?: number; actualizados?: number; msg?: string;
}
