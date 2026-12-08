import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import { Icono } from '@/kit';
import { pedirConfig } from './api';
import { FondoAcceso } from './Marca';
import { AvisoAcceso, type Aviso } from './piezas';
import { logoO, MARCA, tituloPestana } from '@/marco/marca';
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
  /** Solo la marca Ecognia (sin el nombre de la clínica): p. ej. al elegir la empresa. */
  soloMarca?: boolean;
  children: ReactNode;
}

export function TarjetaAcceso({ titulo, icono, tono, sub, aviso, ecg, volver = true, soloMarca = false, children }: Props) {
  const [marca, setMarca] = useState<{ nombre: string; logo: string }>({ nombre: MARCA.nombre, logo: '' });
  useEffect(() => {
    void pedirConfig().then((c) => setMarca({ nombre: c.clinica.nombre, logo: c.clinica.logo })).catch(() => undefined);
  }, []);
  useHojaAcceso('au-body', tituloPestana(titulo));
  return (
    <>
      <FondoAcceso />
      <main className="au-card" id="auShell">
        <div className="au-card__brand">
          {soloMarca ? <span className="relative inline-flex"><img src={MARCA.logoSinPunto} alt={MARCA.nombre} className="au-card__marca eco-solo-claro" /><img src={MARCA.logoBlancoSinPunto} alt={MARCA.nombre} className="au-card__marca eco-solo-oscuro" /><PuntoLuz abierto /></span>
            : marca.logo ? <img src={logoO(marca.logo, MARCA.icono)} alt="" onError={(e) => e.currentTarget.remove()} /> : <><img src={MARCA.letra} alt="" className="eco-solo-claro" /><img src={MARCA.letraOscuro} alt="" className="eco-solo-oscuro" /></>} {!soloMarca && <>{marca.nombre} · {MARCA.nombre}</>}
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
