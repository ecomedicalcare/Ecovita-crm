import { tienePermiso } from '@ecovita/shared';
import { Apilado, Vacio } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_PARAMETROS, CLAVE_RESUMEN, parametros, resumen } from './api';
import { Categoria } from './Categoria';
import { Estructura } from './Estructura';
import { Parametros } from './Parametros';
import { BancoNomina } from './banco/BancoNomina';
import { Conceptos } from './conceptos/Conceptos';
import { FormatosDecl } from './declaraciones/FormatosDecl';
import { Horarios } from './ponche/Horarios';
import { ReglasPonche } from './ponche/ReglasPonche';
import { Relojes } from './ponche/Relojes';
import { CfgHonorarios } from './honorarios/CfgHonorarios';

/**
 * Configuraciones › Nómina y personal (cfg-nom, Carlos 16-dic-2026): los ajustes de Nómina viven aquí y solo aquí (C3).
 * Son las mismas pantallas que antes estaban en las pestañas Parámetros y Estructura y en Ponche › Horarios, con sus
 * mismos permisos (C5): quien no puede cambiar, las ve en solo lectura.
 */
function Ley() {
  const { usuario } = useAuth();
  const { datos: par, error } = useConsulta(CLAVE_PARAMETROS, parametros);
  const { datos: r } = useConsulta(CLAVE_RESUMEN, resumen);
  if (error && !par) return <Vacio error icono="wifi-off" titulo="No se pudieron cargar los parámetros" detalle={String(error)} />;
  if (!par) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;
  const aprobar = tienePermiso(usuario?.permisos ?? [], usuario?.rol, 'puede_aprobar_nomina');
  return <Parametros d={par} aprobar={aprobar} categoria={<Categoria c={r?.categoria} />} />;
}

export default function ConfigNomina({ tab }: { tab: string }) {
  const { usuario } = useAuth();
  const editar = tienePermiso(usuario?.permisos ?? [], usuario?.rol, 'puede_calcular_nomina');
  switch (tab) {
    case 'nomina_ley': return <Ley />;
    case 'nomina_conceptos': return <Conceptos editar={editar} />;
    case 'nomina_estructura': return <Estructura editar={editar} />;
    case 'nomina_banco': return <Apilado><BancoNomina /><FormatosDecl /></Apilado>;
    case 'ponche_turnos': return <Horarios parte="turnos" />;
    case 'ponche_reglas': return <ReglasPonche />;
    case 'ponche_relojes': return <Relojes />;
    case 'nomina_honorarios': return <CfgHonorarios />;
    default: return <Vacio icono="settings" titulo="Sección no encontrada" detalle="Elige otra sección en el menú de Configurar." />;
  }
}
