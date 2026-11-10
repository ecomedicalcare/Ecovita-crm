import type { RefObject } from 'react';
import { Icono } from '@/kit';
import { urlCrm } from '@/lib/crm';

/**
 * Fondo y panel de marca de login.php (Rondas 21 y 31): manchas de color, puntos y cruces que caen con destello;
 * logo blanco + nombre de la clínica, lema, resumen de lo que abarca el CRM, electrocardiograma y garantías.
 */
export function FondoAcceso({ cruces }: { cruces?: boolean }) {
  return (
    <div className="au-bg" aria-hidden="true">
      <span className="au-blob au-blob--1" />
      <span className="au-blob au-blob--2" />
      <span className="au-blob au-blob--3" />
      <svg className="au-dots" width="100%" height="100%">
        <defs>
          <pattern id="auDots" width="26" height="26" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.2" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#auDots)" />
      </svg>
      {cruces && (
        <div className="au-cruces au-cruces--pag">
          {Array.from({ length: 24 }, (_, i) => (
            <span key={i} className="au-cz">
              <i />
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

const LATIDO = '0,32 90,32 100,28 110,32 130,32 138,40 146,6 156,52 164,32 190,32 200,26 214,32 300,32 310,28 320,32 340,32 348,40 356,6 366,52 374,32 400,32 410,26 424,32 510,32 520,28 530,32 550,32 558,40 566,6 576,52 584,32 600,32';
const MODULOS: [string, string][] = [
  ['calendar-days', 'Agenda y turnos'],
  ['clipboard-list', 'Historia clínica'],
  ['scan-line', 'PACS e imágenes'],
  ['file-text', 'Recetas y certificados'],
  ['wallet', 'Finanzas y caja'],
  ['package', 'Inventario'],
];

export function PanelMarca({ nombre, logoBlanco, ecg }: { nombre: string; logoBlanco: string; ecg: RefObject<HTMLDivElement | null> }) {
  return (
    <section className="au-brand" aria-label={nombre}>
      <div className="au-brand__top">
        <span className="au-brand__logo">
          <img
            src={urlCrm(logoBlanco) ?? undefined}
            alt=""
            onError={(e) => {
              e.currentTarget.parentElement?.classList.add('is-sin');
              e.currentTarget.remove();
            }}
          />
        </span>
        <span className="au-brand__name">
          <b>{nombre}</b>
          <small>CRM clínico</small>
        </span>
      </div>
      <div className="au-brand__mid">
        <h1 className="au-brand__title">
          <span className="au-brand__lema">Sistema de gestión médica integral</span>
          <span className="au-brand__frase">Cada dato, cuidado como cada paciente.</span>
        </h1>
        <p className="au-brand__sub">Agenda y turnos, historia clínica, estudios PACS, recetas, certificados y las finanzas de la clínica, en un solo lugar seguro.</p>
        <ul className="au-mods">
          {MODULOS.map(([i, t]) => (
            <li key={t}>
              <Icono n={i} />
              {t}
            </li>
          ))}
        </ul>
      </div>
      <div className="au-ecg" id="auEcg" aria-hidden="true" ref={ecg}>
        <svg className="au-ecg__linea" viewBox="0 0 600 60" preserveAspectRatio="none">
          <polyline points={LATIDO} />
        </svg>
        <div className="au-ecg__on">
          <svg viewBox="0 0 600 60" preserveAspectRatio="none">
            <polyline points={LATIDO} />
          </svg>
        </div>
      </div>
      <ul className="au-trust">
        <li><Icono n="lock-keyhole" /> Conexión cifrada</li>
        <li><Icono n="shield-check" /> Verificación en dos pasos</li>
        <li><Icono n="scan-eye" /> Cada acceso queda registrado</li>
      </ul>
    </section>
  );
}
