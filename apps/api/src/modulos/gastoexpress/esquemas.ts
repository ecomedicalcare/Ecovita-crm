import { z } from 'zod';
import { idOpcional, numero, siNo, texto } from '../../lib/esquema';

/** N3-03 · Lo que acepta cada acción de /api/gasto-express (la foto va aparte, con su propio tope). */
export const esquemasGasto = {
  interpretar: z.object({ texto: texto(50_000), modo: texto(20), token: texto(200) }),
  clasificar: z.object({ proveedor: texto(1000), rnc: texto(100), texto: texto(50_000) }),
  descartar: z.object({ token: texto(200) }),
  guardar: z.object({ fecha: texto(40), total: numero, itbis: numero, proveedor: texto(1000), rnc: texto(100), ncf: texto(100), concepto_id: idOpcional, centro_costo_id: idOpcional,
    cuenta_id: idOpcional, descripcion: texto(5000), estado: texto(20), origen: texto(40), metodo_pago: texto(40), via: texto(20), token: texto(200), capa: texto(100), confirmar_duplicado: siNo }),
  regla_guardar: z.object({ palabra: texto(500), concepto_id: idOpcional }),
  regla_borrar: z.object({ id: idOpcional }),
};
