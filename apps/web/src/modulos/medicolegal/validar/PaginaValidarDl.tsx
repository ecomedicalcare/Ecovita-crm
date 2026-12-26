import { useEffect, useState } from 'react';
import type { VerificacionDl } from '@ecovita/shared';
import {
  CargandoValidacion, DatoValidacion, DatosValidacion, ErrorValidacion, EstadoValidacion, EtiquetaValidacion, IdValidacion,
  PaginaValidacion, SeccionValidacion, TarjetaValidacion, type TonoValidacion,
} from '@/components/ecognia/Validacion';
import { api } from '@/lib/api';
import '@/estilos/modulos-propios.css';

/**
 * Verificación pública del QR del PDF médico-legal, sin sesión: auténtico / anulado / revocado / alterado / no
 * encontrado, con solo las iniciales del paciente y los primeros 16 caracteres del SHA-256. No se indexa en buscadores.
 * Piezas comunes en components/ecognia/Validacion (ronda id-6).
 */
const VISTA: Record<VerificacionDl['resultado'], [TonoValidacion, string, string, (c: string) => string]> = {
  valido: ['ok', 'shield-check', 'Documento válido', (c) => `La huella de verificación coincide con el registro de ${c}.`],
  anulado: ['peligro', 'ban', 'Documento anulado', () => 'El documento existe, pero fue anulado y ya no tiene validez.'],
  revocado: ['aviso', 'undo-2', 'Consentimiento revocado', () => 'El documento es auténtico, pero el paciente retiró su consentimiento después de firmarlo.'],
  alterado: ['aviso', 'triangle-alert', 'No se pudo verificar', () => 'El código existe, pero la huella no coincide: el documento pudo ser modificado. Comuníquese con la clínica.'],
  invalido: ['neutro', 'search-x', 'Código no encontrado', () => 'No existe un documento con ese código. Revise que el QR o el enlace estén completos.'],
};
const fh = (f: string | null) => (f ? `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}${f.length > 11 ? ` ${f.slice(11, 16)}` : ''}` : '—');

/**
 * token: viene de /validar/ML-<token> (qr-1): el código opaco del QR nuevo, o «DL-…~HUELLA» del QR viejo
 * (/validar/medico-legal?c=&h= lleva aquí).
 */
export default function PaginaValidarDl({ token }: { token: string }) {
  const [c, h = ''] = token.split('~');
  const [r, setR] = useState<VerificacionDl | null>(null), [err, setErr] = useState('');
  useEffect(() => {
    const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex,nofollow'; document.head.appendChild(m);
    api<VerificacionDl>(`/api/publico/medico-legal?c=${encodeURIComponent(c ?? '')}&h=${encodeURIComponent(h)}`)
      .then(setR).catch((e: Error) => setErr(e.message));
    return () => m.remove();
  }, [c, h]);
  const centro = r ? { nombre: r.clinica } : null, d = r?.doc;
  const [tono, ico, t, txt] = VISTA[r?.resultado ?? 'invalido'] ?? VISTA.invalido;
  return (
    <PaginaValidacion titulo={r ? `Verificación de documento · ${r.clinica}` : 'Verificación de documento'} centro={centro} sub="Verificación de documentos médico-legales">
      {err ? <ErrorValidacion titulo="No se pudo verificar" mensaje={err} />
        : !r ? <CargandoValidacion /> : <TarjetaValidacion>
          <EstadoValidacion tono={tono} icono={ico} titulo={t}>{txt(r.clinica)}</EstadoValidacion>
          {d && ['valido', 'anulado', 'revocado'].includes(r.resultado) && <>
            <IdValidacion numero={d.codigo}><EtiquetaValidacion icono="file-text">{d.tipo}</EtiquetaValidacion><EtiquetaValidacion suave>{d.estado}</EtiquetaValidacion></IdValidacion>
            <SeccionValidacion icono="file-text" titulo="Documento">
              <DatosValidacion>
                <DatoValidacion et="Paciente">{d.paciente}</DatoValidacion>
                {d.medico && <DatoValidacion et="Médico">{d.medico}</DatoValidacion>}
                {d.representante && <DatoValidacion et="Firmó">Representante legal</DatoValidacion>}
                <DatoValidacion et="Fecha de firma">{fh(d.fecha)}</DatoValidacion>
                {r.resultado === 'revocado' && <DatoValidacion et="Revocado">{fh(d.revocado).slice(0, 10)}</DatoValidacion>}
                {d.sha && <DatoValidacion et="Huella SHA-256" mono ancho>{d.sha}…</DatoValidacion>}
              </DatosValidacion>
            </SeccionValidacion>
          </>}
          <div className="h-4" />
        </TarjetaValidacion>}
    </PaginaValidacion>
  );
}
