import { BotonEnlace, Codigo, Modal } from '@/kit';
import { enCrm, rutaHistoria } from '../api';

/** «Paciente registrado · ¿Qué deseas hacer ahora?». */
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
        <div className="flex flex-col items-center gap-4 text-center">
          <div>
            <div className="text-lg font-extrabold break-words">{p.nombreCompleto}</div>
            {p.codigo && <Codigo clase="mt-1 inline-block">{p.codigo}</Codigo>}
          </div>
          <div className="text-sm font-bold text-muted-foreground">¿Qué deseas hacer ahora?</div>
          <div className="grid w-full grid-cols-2 gap-2 max-xs:grid-cols-1">
            {items.map(([href, ico, t, prim]) => (
              href.startsWith('/') ? <BotonEnlace key={t} variante={prim ? 'primary' : undefined} icono={ico} href={href} onClick={onCerrar}>{t}</BotonEnlace>
                : <BotonEnlace key={t} variante={prim ? 'primary' : undefined} icono={ico} href={href} target="_blank" rel="noopener">{t}</BotonEnlace>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}
