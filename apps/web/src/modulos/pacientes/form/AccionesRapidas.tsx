import { Link } from 'react-router-dom';
import { Icono, Modal } from '@/kit';
import { enCrm, rutaHistoria } from '../api';

/** «Paciente registrado · ¿Qué deseas hacer ahora?» (pacMostrarAccionesRapidas del CRM). */
export interface Registrado { id: number; nombreCompleto: string; codigo: string | null }

export function AccionesRapidas({ p, onCerrar }: { p: Registrado | null; onCerrar: () => void }) {
  const items: [string, string, string, boolean?][] = p
    ? [
        [enCrm.evaluacion(p.id), 'stethoscope', 'Evaluación médica', true], [enCrm.certificado(p.id), 'scroll-text', 'Certificado'],
        [enCrm.factura(p.id), 'credit-card', 'Factura'], [rutaHistoria(p.id, true), 'clipboard-list', 'Historia clínica'],
        [enCrm.agendar(p.id), 'calendar-plus', 'Agendar cita'], [`/pacientes/${p.id}`, 'eye', 'Ver expediente'],
      ]
    : [];
  return (
    <Modal abierto={!!p} onCerrar={onCerrar} titulo="Paciente registrado" icono="circle-check" acento="#059669" tamano="sm">
      {p && (
        <div className="eco-pac-quick">
          <div className="eco-pac-quick__n">{p.nombreCompleto}</div>
          {p.codigo && <div className="eco-pac-quick__c">{p.codigo}</div>}
          <div className="eco-pac-quick__q">¿Qué deseas hacer ahora?</div>
          <div className="eco-pac-quick__grid">
            {items.map(([href, ico, t, prim]) => (
              href.startsWith('/') ? <Link key={t} className={`eco-pac-quick__btn${prim ? ' is-primary' : ''}`} to={href} onClick={onCerrar}><Icono n={ico} /> {t}</Link>
                : <a key={t} className={`eco-pac-quick__btn${prim ? ' is-primary' : ''}`} href={href} target="_blank" rel="noopener"><Icono n={ico} /> {t}</a>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}
