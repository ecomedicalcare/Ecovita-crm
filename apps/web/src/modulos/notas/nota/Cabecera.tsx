import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { NotaCompleta, OrigenNotaInfo } from '@ecovita/shared';
import { BotonEnlace, Codigo, Icono, Tarjeta, iniciales } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { rutaHc } from '../../historia/rutas';
import { InsigniaEstado } from '../Piezas';
import { sexoTxt } from '../util';
import * as api from './api';

/** Dónde estoy y de quién es la nota (siempre a la vista), con su estado y sus acciones: la misma cabecera de Evaluación. */
const MIGA = 'inline-flex min-w-0 items-center gap-2 rounded-sm font-medium text-muted-foreground no-underline outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:min-h-12 [&>svg]:size-4 [&>svg]:flex-none';
const DATO = 'inline-flex min-w-0 items-center gap-2 [&>svg]:size-4 [&>svg]:flex-none';

export function Cabecera({ o, titulo, nota, acciones }: { o: OrigenNotaInfo; titulo: string; nota?: Pick<NotaCompleta, 'codigo' | 'estado'> | null; acciones?: ReactNode }) {
  const p = o.paciente, ev = o.origen === 'evaluacion', episodio = nota === undefined;
  return (
    <>
      <nav className="flex min-w-0 flex-wrap items-center gap-x-2 text-sm text-muted-foreground" aria-label="Ruta">
        <Link className={MIGA} to={api.rutas.lista}><Icono n="arrow-left" /> Notas de evolución</Link><span aria-hidden="true">/</span>
        {episodio ? <span className="font-medium text-foreground" aria-current="page">{o.codigo}</span>
          : <><Link className={MIGA} to={api.rutas.episodio(o.origen, o.id)}>{o.codigo}</Link><span aria-hidden="true">/</span>
            <span className="font-medium text-foreground" aria-current="page">{nota?.codigo ?? 'Nota nueva'}</span></>}
      </nav>
      <Tarjeta aria-label="Paciente y estado de la nota">
        <div className="flex min-w-0 flex-wrap items-start gap-4">
          <span className="grid size-12 flex-none place-items-center rounded-full bg-muted text-base font-semibold text-foreground" aria-hidden="true">{iniciales(p.nombre)}</span>
          <div className="grid min-w-0 flex-1 basis-56 gap-2">
            <h1 className="m-0 text-pagina font-semibold break-words text-foreground">{p.nombre}</h1>
            <p className="m-0 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span className={DATO}><Icono n="cake" /> {[p.edad || 'Edad sin registrar', sexoTxt(p.sexo)].filter(Boolean).join(' · ')}</span>
              {p.documento && <span className={DATO}><Icono n="id-card" /> {p.documento}</span>}
              <span className={DATO}><Icono n={ev ? 'stethoscope' : 'dna'} /> {ev ? 'Evaluación' : 'Consulta'} {o.codigo}</span>
            </p>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h2 className="m-0 text-sm font-semibold text-foreground">{titulo}</h2>
            {nota && <><Codigo>{nota.codigo}</Codigo><InsigniaEstado e={nota.estado} /></>}
            {nota === null && <Insignia tono="info" icono="file-plus-2">Sin guardar</Insignia>}
          </div>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {acciones}
          {!episodio && <BotonEnlace variante="ghost" icono="files" href={api.rutas.episodio(o.origen, o.id)}>Todas sus notas</BotonEnlace>}
          {ev ? <BotonEnlace variante="ghost" icono="stethoscope" href={api.rutas.evaluacion(o.id)}>Evaluación médica</BotonEnlace>
            : <BotonEnlace variante="ghost" icono="dna" href={rutaHc(o.historia_id, p.id, { consulta: o.id })}>Historia clínica</BotonEnlace>}
        </div>
      </Tarjeta>
    </>
  );
}
