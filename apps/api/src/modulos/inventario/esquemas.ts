import { z } from 'zod';
import { idOpcional, numero, numeroSiViene, siNo, texto } from '../../lib/esquema';

/** N3-03 · Lo que acepta cada acción de /api/inventario. Lo obligatorio, las existencias y sus mensajes los da el servicio. */
const firma = texto(700_000); // un PNG en base64; su formato lo revisa registrar.ts
const lineas = <E extends z.ZodType>(e: E) => z.array(e).max(5000, 'Son demasiadas líneas.').nullish();
export const esquemasInventario = {
  guardar_articulo: z.object({ id: idOpcional, codigo: texto(200), nombre: texto(1000), descripcion: texto(20_000), categoria: texto(300), area: texto(300), unidad: texto(200), presentacion: texto(500),
    marca: texto(500), stock_inicial: numero, stock_minimo: numero, stock_maximo: numeroSiViene, ubicacion: texto(500), proveedor: texto(1000), costo_unitario: numero, notas: texto(20_000),
    estatus: texto(20), lote: texto(300), fecha_vencimiento: texto(40), codigo_barras: texto(300) }),
  estatus: z.object({ id: idOpcional, estatus: texto(20) }),
  eliminar: z.object({ id: idOpcional, ids: lineas(idOpcional) }),
  registrar: z.object({
    doc: z.object({ tipo: texto(20), subtipo: texto(40), referencia: texto(1000), proveedor: texto(1000), area_destino: texto(500), receptor_nombre: texto(500), notas: texto(10_000),
      firma_responsable: firma, firma_receptor: firma, almacen_id: idOpcional, almacen_destino_id: idOpcional }).nullish(),
    lineas: lineas(z.object({ articulo_id: idOpcional, cantidad: numero, costo_unitario: numeroSiViene, lote: texto(300), vencimiento: texto(40), lote_id: idOpcional })) }),
  revertir: z.object({ id: idOpcional, motivo: texto(2000) }),
  aplicar_conteo: z.object({ notas: texto(5000), almacen_id: idOpcional, lineas: lineas(z.object({ articulo_id: idOpcional, contado: numeroSiViene, esperado: numeroSiViene })) }),
  cargar_catalogo: z.object({ categorias: z.array(texto(300)).max(500).nullish() }),
  guardar_almacen: z.object({ id: idOpcional, nombre: texto(500), area: texto(500), activo: siNo }),
  guardar_proveedor: z.object({ id: idOpcional, nombre: texto(1000), nombre_comercial: texto(1000), rnc: texto(100), telefono: texto(200), correo: texto(500), direccion: texto(2000),
    persona_contacto: texto(500), dias_credito: numero, notas: texto(5000), activo: siNo }),
  guardar_orden: z.object({ id: idOpcional, proveedor_id: idOpcional, almacen_id: idOpcional, fecha_esperada: texto(40), notas: texto(5000),
    lineas: lineas(z.object({ articulo_id: idOpcional, cantidad: numero, costo_unitario: numero })) }),
  estado_orden: z.object({ id: idOpcional, accion: texto(20), motivo: texto(2000) }),
  recibir_orden: z.object({ id: idOpcional, almacen_id: idOpcional, notas: texto(5000), firma_responsable: firma, firma_receptor: firma,
    lineas: lineas(z.object({ linea_id: idOpcional, cantidad: numero, costo_unitario: numeroSiViene, lote: texto(300), vencimiento: texto(40) })) }),
  guardar_insumos: z.object({ item_id: idOpcional, lineas: lineas(z.object({ articulo_id: idOpcional, cantidad: numero, almacen_id: idOpcional })) }),
};
