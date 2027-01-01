import { ej, type Cliente } from './pg';

/**
 * Lo contrario del borrado lógico: la fila vuelve tal cual (pap-2, Papelera general). `tabla` sale siempre del código, nunca
 * de la petición. Devuelve false si ya no estaba borrada, así quien llama lo dice en vez de darlo por hecho.
 */
export const volverDeLaPapelera = async (tabla: string, id: number, c?: Cliente) =>
  (await ej(`UPDATE ${tabla} SET deleted_at = NULL, deleted_by = NULL, motivo_borrado = NULL, archivado_en = NULL WHERE id = :id AND deleted_at IS NOT NULL`, { id }, c)) > 0;
