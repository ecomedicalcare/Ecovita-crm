import { useState } from 'react';
import { Boton, BotonIcono, Icono, IndicadorVivo, Interruptor, PestanasGoo } from '@/kit';
import { PERFILES, RANGOS } from './datos';

/**
 * Capa «Ahora» (plan §1): cabecera fija con saludo, perfil, rango y comparar; «Ver como» para el administrador.
 * El rango usa PestanasGoo (6 opciones, como el período del PHP); «Más» abre mes anterior, trimestre y personalizado.
 */
export function Cabecera({ perfil, onPerfil, privado, onPrivado }: {
  perfil: string; onPerfil: (p: string) => void; privado: boolean; onPrivado: () => void;
}) {
  const [rango, setRango] = useState('mes');
  const [comparar, setComparar] = useState(true);
  const p = PERFILES.find((x) => x.valor === perfil) ?? PERFILES[0]!;
  return (
    <div className="bd-cab">
      <header className="bd-cab__fila">
        <span className="ck-title__ico" aria-hidden="true"><Icono n="layout-dashboard" /></span>
        <div className="bd-cab__id">
          <h1 className="bd-cab__hola">Buenos días, Carlos</h1>
          <p className="bd-cab__meta">
            <span className="bd-perfil"><Icono n={p.icono} />{p.etiqueta}</span>
            <span>sábado, 28 de noviembre · Mes: 1 – 28 nov</span>
            <IndicadorVivo>Actualizado 10:42</IndicadorVivo>
          </p>
        </div>
        <div className="bd-cab__acc">
          <BotonIcono icono={privado ? 'eye' : 'eye-off'} etiqueta={privado ? 'Mostrar montos y nombres' : 'Modo privado: ocultar montos y nombres'}
            onClick={onPrivado} aria-pressed={privado} />
          <BotonIcono icono="refresh-cw" etiqueta="Actualizar" />
          <Boton variante="primary" icono="calendar-plus">Nueva cita</Boton>
          <BotonIcono icono="ellipsis" etiqueta="Más acciones: exportar CSV, compartir instantánea, imprimir, modo reunión" />
        </div>
      </header>
      <div className="bd-cab__fila is-filtros">
        <PestanasGoo etiqueta="Período del panel" activa={rango} onCambiar={setRango} className="bd-rangos"
          pestanas={RANGOS.map((r) => ({ valor: r.valor, etiqueta: r.etiqueta, icono: r.icono }))} />
        <Interruptor etiqueta="Comparar con el período anterior" checked={comparar} onChange={(e) => setComparar(e.target.checked)} />
      </div>
      <nav className="bd-vercomo" aria-label="Ver el panel como otro perfil">
        <span className="bd-vercomo__l"><Icono n="eye" />Ver como</span>
        <div className="bd-vercomo__lista">
          {PERFILES.map((x) => (
            <button key={x.valor} type="button" className={`ck-btn ck-btn--ghost ck-btn--sm ${x.valor === perfil ? 'is-on' : ''}`}
              aria-pressed={x.valor === perfil} onClick={() => onPerfil(x.valor)}>
              <Icono n={x.icono} />{x.etiqueta}
            </button>
          ))}
        </div>
        <small className="bd-vercomo__n">Solo cambia el orden y el foco; los datos siguen siendo los tuyos.</small>
      </nav>
    </div>
  );
}
