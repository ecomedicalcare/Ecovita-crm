import { useConsulta } from '@/lib/consulta';
import { ClasifContenido } from '../../items/clasif/ClasifContenido';
import { CLAVE_OPC, opciones } from '../../items/api';

/** Configuración › Maestros › Ítems (ui-marco-1, I1): la clasificación y numeración del catálogo, con los permisos de Ítems. */
export function ItemsCfg() {
  const { datos: op } = useConsulta(CLAVE_OPC, opciones, { mantener: true });
  return <ClasifContenido op={op} editar={!!op?.perm.editar} cfg={!!op?.perm.cfg} />;
}
