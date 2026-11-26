import type { Certificacion } from '@ecovita/shared';
import { Icono } from '@/kit';

/** Columna de la izquierda: el progreso y los 12 pasos (✓ listo, ● el abierto, ◐ en curso). */
export function Pasos({ c, abierto, abrir }: { c: Certificacion; abierto: number; abrir: (n: number) => void }) {
  return (
    <aside className="ck-card cert-lado" aria-label="Pasos de la certificación">
      <div className="cert-prog"><span>Progreso</span><b>{c.progreso}%</b></div>
      <div className="cert-barra" role="progressbar" aria-valuenow={c.progreso} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${c.progreso}%` }} /></div>
      <ol className="cert-pasos">{c.pasos.map((p) => (
        <li key={p.clave}><button type="button" className={`cert-paso is-${p.estado}${p.n === abierto ? ' is-on' : ''}`} aria-current={p.n === abierto ? 'step' : undefined} onClick={() => abrir(p.n)}>
          <span className="cert-paso__ico"><Icono n={p.estado === 'listo' ? 'circle-check' : p.estado === 'en_curso' ? 'loader' : 'circle'} /></span>
          <span className="cert-paso__t">{p.titulo}</span></button></li>))}</ol>
    </aside>
  );
}
