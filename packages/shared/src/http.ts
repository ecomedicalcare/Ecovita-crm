export interface Paginado<T> {
  datos: T[];
  total: number;
  pagina: number;
  porPagina: number;
}

export interface ApiError {
  error: string;
  codigo?: string;
  detalles?: unknown;
}
