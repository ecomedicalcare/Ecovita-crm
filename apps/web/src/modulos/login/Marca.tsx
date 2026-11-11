import { useEffect, type RefObject } from 'react';
import { logoO, MARCA } from '@/marco/marca';
import { Icono } from '@/kit';

/**
 * Panel de marca de login.php (Rondas 21 y 31): logo blanco + nombre de la clínica, lema, resumen de lo que abarca el CRM, electrocardiograma y garantías.
 */
/**
 * Fondo de las pantallas de acceso: la MISMA corriente sutil del resto del CRM (.crm-bg-flow de shell-v2.css, que
 * prepintarMarco() pone en el <body>). Decisión de Carlos: no se replican las manchas, los puntos ni las cruces que caen
 * de login.php. Si la capa no está (p. ej. la quitó otra pantalla), se vuelve a poner.
 */
export function FondoAcceso() {
  useEffect(() => {
    if (document.querySelector('.crm-bg-flow') || !document.body) return;
    const f = document.createElement('div');
    f.className = 'crm-bg-flow';
    f.setAttribute('aria-hidden', 'true');
    f.innerHTML = '<i></i><i></i><i></i><b></b><b></b>';
    document.body.insertBefore(f, document.body.firstChild);
  }, []);
  return null;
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
        <span className={`au-brand__logo${logoBlanco ? '' : ' eco-sin-caja'}`}>
          <img
            src={logoO(logoBlanco, MARCA.letraOscuro)}
            alt=""
            onError={(e) => {
              e.currentTarget.parentElement?.classList.add('is-sin');
              e.currentTarget.remove();
            }}
          />
        </span>
        <span className="au-brand__name">
          <b>{nombre}</b>
          <small>{MARCA.nombre} · CRM clínico</small>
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
