import type { MarcaCorreo } from '@ecovita/shared';
import { env } from '@/lib/env';
import { cfgTexto } from '../acceso/config';
import { logoDeGrupo } from '../marco/identidad';

/** Encabezado y pie de los correos: el logo de «Correos a pacientes» (URL pública) y los datos de la clínica. */
export async function marcaCorreo(): Promise<MarcaCorreo> {
  const base = env().APP_URL.replace(/\/$/, '');
  const ruta = (await logoDeGrupo('correos', 'clinic_icono_path')) || (await logoDeGrupo('correos'));
  return {
    clinica: (await cfgTexto('clinic_nombre_com', '')) || (await cfgTexto('clinic_name', '')) || 'Ecognia',
    logo: base && ruta ? `${base}/api/publico/logo?r=${encodeURIComponent(ruta)}` : null,
    telefono: await cfgTexto('clinic_phone', ''),
    direccion: await cfgTexto('clinic_address', ''),
  };
}
