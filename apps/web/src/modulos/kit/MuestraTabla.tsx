import { useState } from 'react';
import { abrirMenu, Autocompletar, BotonIcono, FilaError, FilasCargando, FilaVacia, Icono, iniciales, Paginacion } from '@/kit';

/** Muestra: filtros (buscador, chips, autocompletar), tabla que pasa a tarjetas, estados y paginación. */
const DEMO = [
  { id: 1, nombre: 'Paciente de prueba Uno', codigo: 'PAC-2026-00001', estado: 'ok', etiqueta: 'Activo' },
  { id: 2, nombre: 'Paciente de prueba Dos', codigo: 'PAC-2026-00002', estado: 'warn', etiqueta: 'Por vencer' },
  { id: 3, nombre: 'Paciente de prueba Tres', codigo: 'PAC-2026-00003', estado: 'danger', etiqueta: 'Vencido' },
];

export function MuestraTabla() {
  const [chip, setChip] = useState('todos');
  const [pag, setPag] = useState(3);
  const [elegido, setElegido] = useState('');

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '1rem', marginTop: '1rem' }}>
      <div className="ck-card ck-filters">
        <div className="ck-search">
          <Icono n="search" />
          <Autocompletar
            placeholder="Buscar (escribe «pa»)…"
            buscar={async (q) => DEMO.filter((d) => d.nombre.toLowerCase().includes(q.toLowerCase()))}
            pintar={(d) => (
              <>
                <span className="ck-rec__ico ck-rec__ico--av">{iniciales(d.nombre)}</span>
                <span className="ck-ac__t">
                  <b>{d.nombre}</b>
                  <small>{d.codigo}</small>
                </span>
              </>
            )}
            elegir={(d) => setElegido(d.nombre)}
            vacio={(q) => `Sin resultados para «${q}»`}
          />
          <span className="ck-kbd">/</span>
        </div>
        <div className="ck-chips">
          {['todos', 'activos', 'vencidos'].map((c) => (
            <button key={c} type="button" className={`ck-chip ${chip === c ? 'is-active' : ''}`} onClick={() => setChip(c)}>
              <Icono n="tag" /> {c} <b>{c === 'todos' ? 3 : 1}</b>
            </button>
          ))}
        </div>
        {elegido && <span className="ck-mini-note">Elegido: {elegido}</span>}
      </div>

      <div className="ck-card ck-tablecard">
        <div className="ck-tools">
          <div className="ck-tools__left">
            <label className="ck-check-all">
              <input type="checkbox" /> Seleccionar todo
            </label>
          </div>
          <div className="ck-tools__right">
            <span className="ck-mini-note">
              <Icono n="info" /> La tabla pasa a tarjetas en pantallas angostas
            </span>
          </div>
        </div>
        <div className="ck-tablewrap">
          <table className="ck-table">
            <thead>
              <tr>
                <th className="c-chk" />
                <th>Paciente</th>
                <th>Código</th>
                <th>Estado</th>
                <th className="c-act">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {DEMO.map((d, i) => (
                <tr key={d.id} className="ck-row" style={{ ['--i' as string]: i }}>
                  <td className="c-chk">
                    <input type="checkbox" className="ck-chk" aria-label="Seleccionar" />
                  </td>
                  <td className="c-main" data-label="Paciente">
                    <div className="ck-rec">
                      <span className="ck-rec__ico ck-rec__ico--av">{iniciales(d.nombre)}</span>
                      <span className="ck-rec__t">
                        <span className="ck-rec__name">{d.nombre}</span>
                        <span className="ck-rec__sub">Datos ficticios</span>
                      </span>
                    </div>
                  </td>
                  <td data-label="Código">
                    <span className="ck-code">{d.codigo}</span>
                  </td>
                  <td data-label="Estado">
                    <span className={`ck-tag ck-tag--${d.estado}`}>{d.etiqueta}</span>
                  </td>
                  <td className="c-act">
                    <div className="ck-acts">
                      <BotonIcono icono="eye" etiqueta="Ver" />
                      <BotonIcono
                        icono="ellipsis"
                        etiqueta="Más acciones"
                        onClick={(e) =>
                          abrirMenu(e.currentTarget, [
                            { txt: 'Editar', ico: 'pencil', fn: () => undefined },
                            { txt: 'Imprimir', ico: 'printer', fn: () => undefined },
                            '-',
                            { txt: 'Enviar a la papelera', ico: 'trash-2', danger: true, fn: () => undefined },
                          ])
                        }
                      />
                    </div>
                  </td>
                </tr>
              ))}
              <FilasCargando columnas={5} filas={1} />
              <FilaVacia columnas={5} icono="users" titulo="No hay pacientes" detalle="Así se ve una lista vacía." />
              <FilaError columnas={5} mensaje="Así se ve un error de carga." onReintentar={() => undefined} />
            </tbody>
          </table>
        </div>
        <Paginacion pagina={pag} paginas={12} total={290} desde={(pag - 1) * 25 + 1} hasta={Math.min(290, pag * 25)} onIr={setPag} />
      </div>
    </div>
  );
}
