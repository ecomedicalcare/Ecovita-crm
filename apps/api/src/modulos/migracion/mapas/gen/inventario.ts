/* Generado por tools/pg/generar.py: no editar a mano (cambiar tools/pg/reglas.py y volver a generar). */
import { m } from '../../dsl';
import type { Mapa } from '../../tipos';

export const INVENTARIO: Mapa[] = [
  m('inventario_articulos', 'Artículos', 'inventario_articulos', 'inventario.articulos', 'codigo categoria area nombre descripcion unidad presentacion marca stock_minimo:n stock_maximo:n stock_inicial:n entradas_total:n salidas_total:n stock_actual:n ubicacion proveedor costo_unitario:n valor_total:n ult_entrada:f ult_salida:f estatus notas creado_por=created_by>seguridad.usuarios creado_en=created_at:t actualizado_en=updated_at:t deleted_at:t lote fecha_vencimiento:f codigo_barras'),
  m('inventario_documentos', 'Documentos de inventario', 'inventario_documentos', 'inventario.documentos', 'numero tipo subtipo referencia proveedor area_destino receptor_nombre responsable_id>seguridad.usuarios responsable_nombre notas firma_responsable firma_receptor lineas:i total_valor:n creado_en=created_at:t'),
  m('inventario_movimientos', 'Movimientos de inventario', 'inventario_movimientos', 'inventario.movimientos', 'articulo_id>inventario.articulos grupo tipo subtipo cantidad:n motivo referencia responsable_id>seguridad.usuarios responsable_nombre receptor_nombre firma_responsable firma_receptor costo_unitario:n notas creado_en=created_at:t area_destino lote vencimiento:f stock_anterior:n stock_resultante:n revierte_id>inventario.movimientos'),
];
