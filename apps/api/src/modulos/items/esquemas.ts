import { z } from 'zod';
import { DATOS_INVALIDOS, idOpcional, numero, numeroSiViene, siNo, siViene, texto } from '../../lib/esquema';

/**
 * N3-03 · Lo que acepta cada acción de /api/items. Lo obligatorio y sus mensajes los da el servicio. Los campos con `siViene` solo
 * se cambian si la pantalla los manda (la sala, la reserva en línea y el mapeo).
 */
export const TOPE_ITEM = 8 * 1024 * 1024; // la imagen en base64; su peso y su formato los revisa guardar.ts
const ids = z.array(idOpcional).max(5000).nullish();
const soloId = z.object({ id: idOpcional });
const varios = z.object({ id: idOpcional, ids });
/** Celda de un Excel: el servicio dice qué fila está mal y sigue con las demás. */
const celda = z.union([z.string().max(5000, 'Una de las celdas es demasiado larga.'), z.number(), z.boolean()], { error: DATOS_INVALIDOS }).nullish();

export const esquemasItems = {
  guardar: z.object({ id: idOpcional, nombre: texto(1000), tipo_item: texto(20), descripcion: texto(20_000), categoria_id: idOpcional, subcategoria_id: idOpcional, unidad_id: idOpcional,
    marca: texto(500), sku: texto(300), codigo_barra: texto(300), referencia: texto(300), precio: numero, itbis_pct: numero, duracion_minutos: numero, stock_actual: numero, stock_minimo: numero,
    costo_promedio: numero, cuenta_compra_id: idOpcional, cuenta_venta_id: idOpcional, cuenta_costo_id: idOpcional, estatus: texto(20), requiere_cita: siNo, imagen_b64: texto(TOPE_ITEM),
    quitar_imagen: siNo, recurso_id: siViene(idOpcional), web_visible: siNo, web_categoria: texto(500), web_preparacion: texto(5000), web_destacado: siNo,
    mapeo_region: siViene(texto(20)), vascular_region: siViene(texto(20)), vascular_sistema: siViene(texto(40)) }),
  estatus: z.object({ id: idOpcional, ids, estatus: texto(20) }),
  eliminar: z.object({ id: idOpcional, ids, motivo: texto(2000) }),
  restaurar: varios,
  reordenar_codigo: z.object({ id: idOpcional, destino_id: idOpcional, numero, modo: texto(20) }),
  clasificar: z.object({ cambios: z.array(z.object({ id: idOpcional, categoria_id: idOpcional, subcategoria_id: idOpcional })).max(5000).nullish() }),
  renumerar: z.object({}),
  guardar_categoria: z.object({ id: idOpcional, nombre: texto(500), tipo_item: texto(20), activo: siNo }),
  eliminar_categoria: soloId,
  reordenar_categorias: z.object({ orden: ids }),
  guardar_subcategoria: z.object({ id: idOpcional, nombre: texto(500), categoria_id: idOpcional, pacs_modalidad: texto(100), activo: siNo }),
  mover_subcategoria: z.object({ id: idOpcional, categoria_id: idOpcional }),
  eliminar_subcategoria: soloId,
  guardar_unidad: z.object({ id: idOpcional, nombre: texto(500), abreviatura: texto(100), es_inventariable: siNo, activo: siNo }),
  eliminar_unidad: soloId,
  alternar: z.object({ id: idOpcional, tipo: texto(20) }),
  guardar_prefs: z.object({ vista: texto(20), per: numero, orden: texto(20), modo: texto(20), arrastre: siNo, confirmar: siNo,
    nuevo: z.object({ tipo_item: texto(20), itbis_pct: numero, duracion_minutos: numero, categoria_id: idOpcional, unidad_id: idOpcional }).nullish() }),
  guardar_masivo: z.object({ cambios: z.array(z.object({ id: idOpcional, nombre: texto(1000), categoria_id: idOpcional, subcategoria_id: idOpcional, unidad_id: idOpcional, precio: numeroSiViene,
    estatus: texto(20) })).max(5000).nullish() }),
  importar: z.object({ filas: z.array(z.object({ fila: celda, id: celda, codigo: celda, nombre: celda, categoria: celda, subcategoria: celda, unidad: celda, precio: celda, estatus: celda }))
    .max(20_000, 'El archivo trae demasiadas filas.').nullish() }),
};
