import { useEffect, type RefObject } from 'react';
import { MARCA } from '@/marco/marca';
import { Icono } from '@/kit';
import { HiloPanel } from './HiloNeuronal';

/**
 * Panel de marca del login: el login es de la plataforma, así que siempre lleva Ecognia (docs/marca-ecognia.md §2): título, frase, resumen de lo que abarca el CRM, electrocardiograma y garantías.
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

const MODULOS: [string, string][] = [
  ['calendar-days', 'Agenda y turnos'],
  ['clipboard-list', 'Historia clínica'],
  ['scan-line', 'PACS e imágenes'],
  ['file-text', 'Recetas y certificados'],
  ['wallet', 'Finanzas y caja'],
  ['package', 'Inventario'],
];

export function PanelMarca({ ecg }: { ecg: RefObject<HTMLDivElement | null> }) {
  return (
    <section className="au-brand" aria-label={MARCA.nombre}>
      <div className="au-brand__top">
        <span className="au-brand__logo eco-sin-caja">
          <img src={MARCA.letraOscuro} alt="" />
        </span>
        <span className="au-brand__name">
          <b>{MARCA.nombre}</b>
          <small>CRM clínico</small>
        </span>
      </div>
      <div className="au-brand__mid">
        <h1 className="au-brand__title">
          <span className="au-brand__lema">Tu clínica, conectada.</span>
          <span className="au-brand__frase">Cada dato, cuidado como cada paciente.</span>
        </h1>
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
        <HiloPanel />
      </div>
      <ul className="au-trust">
        <li><Icono n="lock-keyhole" /> Conexión cifrada</li>
        <li><Icono n="shield-check" /> Verificación en dos pasos</li>
        <li><Icono n="scan-eye" /> Cada acceso queda registrado</li>
      </ul>
    </section>
  );
}
