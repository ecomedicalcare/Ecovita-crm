import { z } from 'zod';
import { DATOS_INVALIDOS, idOpcional, numero, siNo, texto } from '../../lib/esquema';

/** N3-03 · Lo que acepta cada acción de /api/contabilidad. Que el asiento cuadre, los períodos y sus mensajes los revisa el servicio. */
const tipo = texto(40), fecha = texto(40), accion = texto(40), motivo = texto(2000);
const linea = z.object({ cuenta_id: idOpcional, descripcion: texto(2000), debe: numero, haber: numero, centro_costo_id: idOpcional }, { error: DATOS_INVALIDOS });

export const esquemasContabilidad = {
  cuenta: z.object({ id: idOpcional, codigo: texto(100), nombre: texto(500), tipo, naturaleza: texto(20), padre_id: idOpcional, movimiento: siNo, saldo_inicial: numero }),
  cuenta_accion: z.object({ id: idOpcional, accion }),
  catalogo_base: z.object({}),
  asiento: z.object({
    id: idOpcional, confirmar: siNo, fecha, diario_id: idOpcional, referencia: texto(500), descripcion: texto(5000), concepto_id: idOpcional, centro_costo_id: idOpcional,
    lineas: z.array(linea, { error: DATOS_INVALIDOS }).max(2000, 'El asiento tiene demasiadas líneas.').nullish(),
  }),
  asiento_accion: z.object({ id: idOpcional, accion, motivo }),
  catalogo: z.object({ catalogo: texto(40), id: idOpcional, nombre: texto(500), codigo: texto(100), tipo, cuenta_id: idOpcional, restringe: texto(20), requiere_referencia: siNo }),
  catalogo_accion: z.object({ catalogo: texto(40), id: idOpcional, accion }),
  periodo_fiscal: z.object({ id: idOpcional, fecha_inicio: fecha, fecha_fin: fecha, ejercicio: numero, nombre: texto(500) }),
  periodo: z.object({ id: idOpcional, periodo_fiscal_id: idOpcional, fecha_inicio: fecha, fecha_fin: fecha, nombre: texto(500), tipo, numero: z.union([z.string().max(20, DATOS_INVALIDOS), z.number()], { error: DATOS_INVALIDOS }).nullish() }),
  periodo_eliminar: z.object({ tipo, id: idOpcional }),
  periodo_generar: z.object({ id: idOpcional, tipo }),
  periodo_siguiente: z.object({ id: idOpcional, tipo }),
  periodo_accion: z.object({ id: idOpcional, accion, motivo, forzar: siNo, cerrar_meses: siNo }),
  cierre_anual: z.object({ id: idOpcional }),
  cierre_anual_revertir: z.object({ id: idOpcional, motivo }),
  alerta_descartar: z.object({ clave: texto(200) }),
  ventas_contabilizar: z.object({}),
};
