import { z } from 'zod';
import { celda, idOpcional, siNo, texto } from '../../lib/esquema';

/** N3-03 · Lo que acepta cada acción de /api/vademecum. Lo obligatorio y las filas con error las dice el servicio. */
export const TOPE_LISTA = 10 * 1024 * 1024; // el Excel, ya leído en el navegador
const soloId = z.object({ id: idOpcional });
export const esquemasVademecum = {
  guardar: z.object({ id: idOpcional, nombre_comercial: texto(1000), principio_activo: texto(1000), concentracion: texto(500), forma_farmaceutica: texto(300), laboratorio: texto(1000),
    categoria: texto(500), dosis_usual: texto(1000), indicaciones: texto(50_000), contraindicaciones: texto(50_000), reacciones_adversas: texto(50_000), via_usual: texto(200),
    frecuencia_usual: texto(500), duracion_usual: texto(500), es_controlado: celda, requiere_receta: celda }),
  desactivar: soloId, reactivar: soloId,
  importar: z.object({ filas: z.array(z.array(celda).max(200)).max(20_000, 'El archivo trae demasiadas filas.').nullish(), previsualizar: siNo, duplicados: texto(20), activar: siNo }),
};
