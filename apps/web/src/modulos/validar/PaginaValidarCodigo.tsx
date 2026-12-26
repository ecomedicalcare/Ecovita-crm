import { lazy, Suspense, type ComponentType } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { leerCodigo, rutaValidar, type TipoValidacion } from '@ecovita/shared';
import { ErrorValidacion, PaginaValidacion } from '@/components/ecognia/Validacion';

/**
 * Validación pública única (qr-1, Q1 de Carlos, 18-dic-2026): /validar/:codigo, con el tipo delante del token
 * (IN-, CE-, EV-, PA-, RS-, ML-, NE-). Cada tipo abre su página con el mismo diseño (components/ecognia/Validacion). Los QR
 * ya impresos con la dirección vieja (/validar/<tipo>?token=…) llegan aquí por RedirigirValidar.
 */
const PAGINAS: Record<TipoValidacion, ComponentType<{ token: string }>> = {
  indicacion: lazy(() => import('@/modulos/docmed/validar/PaginaValidar')),
  certificado: lazy(() => import('@/modulos/certificados/validar/PaginaValidarCert')),
  evaluacion: lazy(() => import('@/modulos/evaluaciones/validar/PaginaValidarEval')),
  pacs: lazy(() => import('@/modulos/pacs/validar/PaginaValidarPacs')),
  'reporte-salud': lazy(() => import('@/modulos/reporte-salud/validar/PaginaValidarRs')),
  'medico-legal': lazy(() => import('@/modulos/medicolegal/validar/PaginaValidarDl')),
  nota: lazy(() => import('@/modulos/notas/validar/PaginaValidarNota')),
};

export default function PaginaValidarCodigo() {
  const { codigo = '' } = useParams(), c = leerCodigo(codigo);
  if (!c) return (
    <PaginaValidacion titulo="Validar documento" centro={null} sub="Verificación de documentos">
      <ErrorValidacion titulo="Código no válido" mensaje="Este enlace de validación no es válido. Escanee de nuevo el QR del documento."
        ayuda="Si cree que es un error, comuníquese con el centro médico que lo emitió." />
    </PaginaValidacion>
  );
  const P = PAGINAS[c.tipo];
  return <Suspense fallback={null}><P key={codigo} token={c.token} /></Suspense>;
}

/** Dirección vieja → nueva, para los QR ya impresos: ?token=, el código corto del certificado y el ?c=&h= del médico-legal. */
export function RedirigirValidar({ tipo }: { tipo: TipoValidacion }) {
  const [sp] = useSearchParams();
  const token = tipo === 'medico-legal' ? `${sp.get('c') ?? ''}~${sp.get('h') ?? ''}` : sp.get('token') || sp.get('codigo') || '';
  return <Navigate replace to={token ? rutaValidar(tipo, token) : '/validar/-'} />;
}
