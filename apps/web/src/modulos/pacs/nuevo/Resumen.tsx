import { MODALIDAD_PACS } from '@ecovita/shared';
import { Icono } from '@/kit';
import { TagModal, nombrePac } from '../comun/piezas';
import { tipoFinal, type FormNuevo } from './estado';

/** Resumen en vivo: así quedará el estudio (número, tipo, paciente, etiquetas y los pasos del flujo). */
export function Resumen({ f }: { f: FormNuevo }) {
  const tipo = tipoFinal(f), anio = new Date().getFullYear();
  return (
    <aside className="px-new__side">
      <div className="ck-card px-resumen" style={{ ['--k' as string]: MODALIDAD_PACS[f.modalidad].color }}>
        <span className="ck-lbl">Así quedará el estudio</span>
        <div className="px-resumen__num">{f.modalidad}-{anio}-······</div>
        <div className={`px-resumen__tipo${tipo ? '' : ' is-vacio'}`}>{tipo || 'Elige el tipo de estudio'}</div>
        <div className={`px-resumen__pac${f.paciente ? '' : ' is-vacio'}`}><Icono n="user-round" /> {f.paciente ? nombrePac(f.paciente) : 'Sin paciente'}</div>
        <div className="px-resumen__tags">
          <TagModal m={f.modalidad} />
          {f.prioridad !== 'normal' && <span className={`ck-tag ck-tag--${f.prioridad === 'stat' ? 'danger' : 'warn'}`}><Icono n={f.prioridad === 'stat' ? 'zap' : 'siren'} /> {f.prioridad === 'stat' ? 'STAT' : 'Urgente'}</span>}
          {f.urgente && f.prioridad === 'normal' && <span className="ck-tag ck-tag--danger"><Icono n="siren" /> Urgente</span>}
          {f.vigencia && <span className="ck-tag ck-tag--info"><Icono n="hourglass" /> Imágenes {f.vigencia} días</span>}
        </div>
        <ol className="px-mini-steps"><li className="is-on">Solicitado</li><li>Imágenes</li><li>Informe</li><li>Entrega</li></ol>
      </div>
    </aside>
  );
}
