import { useEffect, useMemo, useState } from 'react';
import { TIPOS_NOVEDAD, type ItemNovedad } from '@ecovita/shared';
import { Alternar, Boton, Buscador, CabeceraPagina, Pagina, Tarjeta } from '@/kit';
import { Vacio } from '@/components/ecognia/Vacio';
import { useAuth } from '@/auth/AuthContext';
import { leerVistas, marcarVistas } from '@/marco/novedades';
import { NOVEDADES } from './datos';
import { DiaNovedades } from './DiaNovedades';

/**
 * Novedades (Carlos, 29-dic-2026): cada mejora publicada en Ecognia, por día y en palabras de la clínica, y lo que está
 * «En camino». Sale de docs/novedades.md. Al abrirla se marca todo como visto y el aviso de la campana se apaga; lo
 * publicado desde la visita anterior lleva «Nuevo para ti» hasta salir de la pantalla.
 */
const POR_TANDA = 8;
const sinTildes = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const coincide = (x: ItemNovedad, q: string) => {
  const t = sinTildes(`${TIPOS_NOVEDAD[x.tipo].etiqueta} ${x.donde} ${x.texto}`);
  return sinTildes(q).split(/\s+/).filter(Boolean).every((p) => t.includes(p));
};

export function PaginaNovedades() {
  const uid = useAuth().usuario?.id;
  const [vistasAntes] = useState(() => (uid ? leerVistas(uid) : null));
  const [vista, setVista] = useState('publicadas');
  const [q, setQ] = useState('');
  const [mostrar, setMostrar] = useState(POR_TANDA);
  const ultima = NOVEDADES.dias[0]?.fecha;
  useEffect(() => { if (uid && ultima) marcarVistas(uid, ultima); }, [uid, ultima]);

  const dias = useMemo(() => NOVEDADES.dias.map((d) => ({ ...d, items: q.trim() ? d.items.filter((x) => coincide(x, q)) : d.items })).filter((d) => d.items.length), [q]);
  const enCamino = useMemo(() => NOVEDADES.enCamino.filter((x) => !q.trim() || coincide(x, q)), [q]);
  // Quien nunca abrió Novedades ve como nuevo solo el último día (como cuenta la campana)
  const desde = vistasAntes ?? NOVEDADES.dias[1]?.fecha ?? '';
  const vacio = vista === 'publicadas' ? !dias.length : !enCamino.length;

  return (
    <Pagina>
      <CabeceraPagina icono="sparkles" titulo="Novedades" sub="Cada mejora que se publica en Ecognia y lo que se está preparando." />
      <Tarjeta libre clase="flex flex-wrap items-center gap-2 p-2">
        <Alternar etiqueta="Qué ver" valor={vista} onCambiar={(v) => { setVista(v); setMostrar(POR_TANDA); }} opciones={[
          { valor: 'publicadas', etiqueta: 'Publicadas', icono: 'sparkles' },
          { valor: 'camino', etiqueta: `En camino · ${NOVEDADES.enCamino.length}`, icono: 'hourglass' },
        ]} />
        <Buscador clase="min-w-48 flex-1" valor={q} onCambiar={(v) => { setQ(v); setMostrar(POR_TANDA); }} placeholder="Ej.: Agenda, arreglo, PACS…" etiqueta="Buscar en las novedades" />
      </Tarjeta>

      {vacio ? (
        <Vacio caso={q.trim() ? 'sinResultados' : 'vacio'} icono="sparkles" titulo={q.trim() ? `Sin novedades para «${q.trim()}»` : 'Todavía no hay nada en camino'} onLimpiar={q.trim() ? () => setQ('') : undefined} />
      ) : vista === 'camino' ? (
        <div className="grid gap-2">
          <p className="m-0 text-sm text-muted-foreground">Lo que falta por mejorar o se está haciendo. Cuando se publique, pasa a «Publicadas» y te avisamos en la campana.</p>
          <DiaNovedades titulo="En camino" items={enCamino} />
        </div>
      ) : (
        <div className="grid gap-2">
          {dias.slice(0, mostrar).map((d) => <DiaNovedades key={d.fecha} titulo={d.titulo} items={d.items} nuevo={d.fecha > desde} />)}
          {dias.length > mostrar && (
            <div className="flex justify-center"><Boton variante="ghost" icono="chevron-down" onClick={() => setMostrar((n) => n + POR_TANDA)}>Ver anteriores</Boton></div>
          )}
        </div>
      )}
    </Pagina>
  );
}

export default PaginaNovedades;
