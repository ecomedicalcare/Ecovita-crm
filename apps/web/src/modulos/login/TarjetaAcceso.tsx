import type { ReactNode, RefObject } from 'react';
import { Link } from 'react-router-dom';
import { Icono } from '@/kit';
import { FondoAcceso } from './Marca';
import { AvisoAcceso, type Aviso } from './piezas';
import { MARCA, tituloPestana } from '@/marco/marca';
import { useHojaAcceso } from './useHojaAcceso';
import { PuntoLuz } from '@/marco/barra/PuntoLuz';

/**
 * Tarjeta de las páginas de acceso simples = au_inicio() / au_fin() de includes/auth_layout.php (verificar-2fa,
 * recuperar / restablecer / cambiar contraseña, verificar correo): marca de la clínica, electrocardiograma, ícono,
 * título y subtítulo, aviso, contenido y «Volver al inicio de sesión».
 */
const LATIDO = 'M0 36 H150 l6 -5 l6 5 H200 l5 6 l8 -32 l8 38 l6 -12 H270 l9 -6 l9 6 H640';

interface Props {
  titulo: string;
  icono: string;
  tono?: string;
  sub?: string;
  aviso: Aviso | null;
  ecg?: RefObject<HTMLDivElement | null>;
  volver?: boolean;
  children: ReactNode;
}

/** Las pantallas de acceso son de la plataforma: siempre el logo de Ecognia, nunca el de la clínica (docs/marca-ecognia.md §2). */
export function TarjetaAcceso({ titulo, icono, tono, sub, aviso, ecg, volver = true, children }: Props) {
  useHojaAcceso('au-body', tituloPestana(titulo));
  return (
    <>
      <FondoAcceso />
      <main className="au-card" id="auShell">
        <div className="au-card__brand">
          <span className="relative inline-flex"><img src={MARCA.logoSinPunto} alt={MARCA.nombre} className="au-card__marca eco-solo-claro" /><img src={MARCA.logoBlancoSinPunto} alt={MARCA.nombre} className="au-card__marca eco-solo-oscuro" /><PuntoLuz abierto /></span>
        </div>
        <div className="au-card__ecg au-ecg" id="auEcg" aria-hidden="true" ref={ecg}>
          <svg viewBox="0 0 640 60" preserveAspectRatio="none">
            <path className="au-ecg__base" d={LATIDO} />
            <path className="au-ecg__pulse" d={LATIDO} />
          </svg>
        </div>
        <header className="au-card__head">
          <span className={`au-card__ico${tono ? ` au-card__ico--${tono}` : ''}`}>
            <Icono n={icono} />
          </span>
          <div>
            <h1>{titulo}</h1>
            {sub && <p>{sub}</p>}
          </div>
        </header>
        <AvisoAcceso aviso={aviso} />
        {children}
        {volver && (
          <Link className="au-volver" to="/login">
            <Icono n="arrow-left" /> Volver al inicio de sesión
          </Link>
        )}
      </main>
    </>
  );
}
