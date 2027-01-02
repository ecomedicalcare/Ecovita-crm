import { useNavigate } from 'react-router-dom';
import { NOMBRES_PESTANA_PAPELERA, nombreFilaPapelera, tipoPapelera, type FilaPapeleraGeneral } from '@ecovita/shared';
import { BotonIcono, Celda, CeldaAcciones, CeldaPrincipal, Codigo, Fila, Marca, Paginacion, Tabla, abrirMenu, hace } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { Insignia } from '@/components/ecognia/Insignias';
import { moduloDeRuta, puedeVer } from '@/marco/catalogo';
import { plazo } from './plazo';
import { claveFila, type EstadoPapelera } from './usePapelera';

/** Las filas de la Papelera (boceto aprobado): qué es, quién y cuándo lo borró, cuánto le queda y sus acciones. */
export function TablaPapelera({ p }: { p: EstadoPapelera }) {
  const { usuario } = useAuth(), ir = useNavigate(), d = p.lista.datos!;
  const todos = p.elegibles.length > 0 && p.elegidas.length === p.elegibles.length;
  const marcar = (c: string) => p.setSel((a) => { const n = new Set(a); if (!n.delete(c)) n.add(c); return n; });
  const abreSuModulo = (f: FilaPapeleraGeneral) => {
    const ruta = tipoPapelera(f.tipo)?.ruta, m = ruta ? moduloDeRuta(ruta) : null;
    return ruta && m && usuario && puedeVer(m, usuario) ? ruta : null;
  };
  const desde = (d.pagina - 1) * d.por_pagina;
  return (
    <Tabla etiqueta="Papelera" cols="minmax(15rem, 2.2fr) minmax(11rem, 1.3fr) minmax(8rem, .8fr) 7.5rem" cabeceras={['Elemento', 'Borrado por', 'Plazo']}
      seleccion={p.elegibles.length ? { todos, parcial: !todos && p.elegidas.length > 0, alternar: () => p.setSel(new Set(todos ? [] : p.elegibles.map(claveFila))) } : undefined}
      paginacion={<Paginacion pagina={d.pagina} paginas={d.paginas} total={d.total} desde={desde + 1} hasta={desde + d.filas.length} onIr={(n) => p.poner({ p: n > 1 ? String(n) : null }, true)} />}>
      {d.filas.map((f) => {
        const c = claveFila(f), nombre = nombreFilaPapelera(f), v = plazo(f), ruta = abreSuModulo(f);
        return (
          <Fila key={c} marcada={p.sel.has(c)}>
            {p.elegibles.length > 0 && (f.puede_restaurar ? <Marca marcada={p.sel.has(c)} alternar={() => marcar(c)} etiqueta={`Elegir ${nombre}`} />
              : <span className="ck-fila__chk" role="cell" />)}
            <CeldaPrincipal nombre={f.titulo} onAbrir={() => p.setVer(f)}
              detalle={<span className="flex flex-wrap items-center gap-x-2 gap-y-1">{f.codigo && <Codigo>{f.codigo}</Codigo>}{f.paciente && f.paciente !== f.titulo && <span>{f.paciente}</span>}{f.subtitulo && <span>{f.subtitulo}</span>}
                {p.filtros.pestana === 'todo' && <Insignia>{NOMBRES_PESTANA_PAPELERA[f.pestana]}</Insignia>}
                {f.proteccion.clase === 'expediente' && <Insignia tono="info" icono="lock">Expediente</Insignia>}</span>} />
            <Celda etiqueta="Borrado por"><b className="font-semibold">{f.borrado_por ?? 'Sin registrar'}</b><small className="whitespace-normal wrap-anywhere">{hace(f.borrado_en)}{f.motivo ? ` · ${f.motivo}` : ''}</small></Celda>
            <Celda etiqueta="Plazo"><Insignia className="[&>span]:whitespace-normal" tono={v.tono} icono={v.icono}>{v.texto}</Insignia></Celda>
            <CeldaAcciones>
              <BotonIcono icono="eye" etiqueta={`Ver ${nombre}`} onClick={() => p.setVer(f)} />
              {f.puede_restaurar && <BotonIcono icono="rotate-ccw" etiqueta={`Restaurar ${nombre}`} disabled={p.ocupado} onClick={() => void p.restaurar([f])} />}
              {(ruta || f.puede_borrar) && <BotonIcono icono="ellipsis-vertical" etiqueta={`Más acciones de ${nombre}`}
                onClick={(x) => abrirMenu(x.currentTarget, [
                  ...(ruta ? [{ ico: 'external-link', txt: 'Ir a su módulo', fn: () => void ir(ruta) }] : []),
                  ...(f.puede_borrar ? [{ ico: 'trash', txt: 'Borrar para siempre', danger: true, fn: () => void p.borrar([f]) }] : []),
                ])} />}
            </CeldaAcciones>
          </Fila>
        );
      })}
    </Tabla>
  );
}
