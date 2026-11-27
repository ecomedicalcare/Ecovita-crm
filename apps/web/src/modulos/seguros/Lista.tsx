import type { Ars } from '@ecovita/shared';
import { BotonIcono, Icono, nf } from '@/kit';

/** Lista de ARS con la tabla del kit (.ck-lista + .ck-filas, título «Acciones»). */
interface Props { items: Ars[]; editable: boolean; abrir: (a: Ars) => void; alternar: (a: Ars) => void; tarifario: (a: Ars) => void }

export function ListaArs({ items, editable, abrir, alternar, tarifario }: Props) {
  return (
    <div className="ck-filas-cont"><div className="ck-filas is-sinchk sg-filas" role="table" aria-label="ARS">
      <div className="ck-fila is-cab" role="row"><span role="columnheader">ARS</span><span role="columnheader">RNC</span><span role="columnheader">Autorizaciones</span>
        <span role="columnheader">Por cobrar</span><span role="columnheader" className="ck-fila__acts">Acciones</span></div>
      {items.map((a, i) => (
        <div key={a.id} role="row" className={`ck-fila is-click${a.activa ? '' : ' is-off'}`} style={{ ['--i' as string]: Math.min(i, 12) }} onClick={(e) => { if (!(e.target as HTMLElement).closest('button')) abrir(a); }}>
          <div className="ck-fila__main ck-rec"><span className="ck-rec__ico"><Icono n="shield-plus" /></span>
            <div className="ck-rec__t"><b className="ck-rec__name">{a.nombre}</b>
              <span className="ck-rec__sub"><span className={`ck-tag ck-tag--${a.publica ? 'viol' : 'info'}`}>{a.publica ? 'Pública · B15/E45' : 'Privada · B01/E31'}</span>
                {!a.activa && <span className="ck-tag">Inactiva</span>}</span></div></div>
          <div className="ck-fila__t"><span className="ck-fila__lbl">RNC</span>{a.rnc ? <span className="ck-code">{a.rnc}</span> : <small>Falta el RNC</small>}</div>
          <div className="ck-fila__t"><span className="ck-fila__lbl">Autorizaciones</span><b>{a.telefono || a.correo || '—'}</b>{a.telefono && a.correo && <small>{a.correo}</small>}</div>
          <div className="ck-fila__t"><span className="ck-fila__lbl">Por cobrar</span><b className="sg-monto">RD$ {nf(a.por_cobrar, 2)}</b>
            <small>Glosas: {a.glosa_asume === 'paciente' ? 'las paga el paciente' : 'las asume la clínica'}</small></div>
          <div className="ck-fila__acts">
            <BotonIcono icono={editable ? 'pencil' : 'eye'} etiqueta={editable ? 'Editar' : 'Ver'} onClick={() => abrir(a)} />
            <BotonIcono icono="list-checks" etiqueta="Tarifario" onClick={() => tarifario(a)} />
            {editable && <BotonIcono icono={a.activa ? 'archive' : 'rotate-ccw'} etiqueta={a.activa ? 'Desactivar' : 'Activar'} onClick={() => alternar(a)} />}
          </div>
        </div>))}
    </div></div>
  );
}
