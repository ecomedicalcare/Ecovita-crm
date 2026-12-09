import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { FichaEmp } from '@ecovita/shared';
import { BotonIcono, Celda, Filas, Icono, Vacio } from '@/kit';
import { INICIALES } from '../clases';

const iniciales = (n: string) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

/** Pestaña Empleados: los pacientes vinculados a la empresa, con buscador por nombre, código, cédula, cargo o área. */
export function Empleados({ d }: { d: FichaEmp }) {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const t = q.trim().toLowerCase();
  const filas = d.pacientes.filter((p) => !t || `${p.nombre} ${p.codigo} ${p.cedula} ${p.cargo} ${p.area}`.toLowerCase().includes(t));
  if (!d.pacientes.length) return <Vacio icono="hard-hat" titulo="Sin empleados vinculados todavía"
    detalle="Se vinculan al registrar al paciente (paso Empresa) o desde su ficha." />;
  return (
    <section className="ck-card ck-lista">
      <div className="ck-lista__tools">
        <div className="ck-search min-w-0 flex-1"><Icono n="search" />
          <input type="search" className="ck-input" placeholder="Empleado, código, cédula, cargo o área…" value={q} onChange={(x) => setQ(x.target.value)} aria-label="Buscar empleado" /></div>
        <span className="ck-mini-note">{filas.length} de {d.pacientes.length}</span>
      </div>
      {!filas.length ? <Vacio icono="search-x" titulo={`Nadie coincide con «${q}»`} detalle="Prueba con otra búsqueda." /> : (
        <Filas etiqueta="Empleados vinculados" cols="minmax(14rem, 2fr) minmax(8rem, 1fr) minmax(8rem, 1fr) minmax(8rem, .9fr) 3.5rem"
          cabeceras={['Empleado', 'Cargo', 'Área', 'Cédula']}>
          {filas.map((p) => (
            <div key={p.id} role="row" className="ck-fila">
              <div className="ck-fila__main ck-rec" role="cell"><span className={INICIALES}>{iniciales(p.nombre)}</span>
                <div className="ck-rec__t"><b className="ck-rec__name">{p.nombre}</b><span className="ck-rec__sub"><span className="ck-code">{p.codigo}</span></span></div></div>
              <Celda etiqueta="Cargo">{p.cargo || '—'}</Celda>
              <Celda etiqueta="Área">{p.area || '—'}</Celda>
              <Celda etiqueta="Cédula"><span className="tabular-nums">{p.cedula || '—'}</span></Celda>
              <div className="ck-fila__acts" role="cell"><BotonIcono icono="eye" etiqueta={`Ver la ficha de ${p.nombre}`} onClick={() => nav(`/pacientes/${p.id}`)} /></div>
            </div>
          ))}
        </Filas>
      )}
    </section>
  );
}
