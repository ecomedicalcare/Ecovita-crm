import { useState } from 'react';
import { MOTIVO_SIN_ASIGNAR, type GrupoSinAsignar } from '@ecovita/shared';
import { Boton, Icono, Vacio, confirmar, nf, toast } from '@/kit';
import { Skeleton } from '@/components/ui/skeleton';
import { useConsulta } from '@/lib/consulta';
import { Migas } from '../comun/Bloques';
import * as api from '../api';
import { ModalAsignar } from './ModalAsignar';

/**
 * pacs-d3 · «Imágenes sin asignar» (Carlos 22-dic-2026, con el ejemplo de otro sistema): lo que llegó de los equipos y no
 * se pudo unir solo, agrupado por estudio del equipo, con su motivo, miniaturas, «Asignar a estudio» y «Descartar».
 */
const fechaEq = (f: string | null) => (f && /^\d{8}$/.test(f) ? `${f.slice(6, 8)}/${f.slice(4, 6)}/${f.slice(0, 4)}` : '');
const fecha = (f: string) => new Date(f).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' });

function Grupo({ g, asignar }: { g: GrupoSinAsignar; asignar: () => void }) {
  const descartar = async () => {
    const r = await confirmar({ title: '¿Descartar estas imágenes?', text: 'Salen de la bandeja. Siguen guardadas por si hace falta revisarlas.', input: 'text',
      inputPlaceholder: 'Por qué (por ejemplo «prueba del equipo»)', confirmButtonText: 'Descartar',
      inputValidator: (v) => (v.trim().length < 3 ? 'Escribe por qué se descartan.' : undefined) });
    if (!r.isConfirmed) return;
    try { toast('ok', (await api.descartarImagenes(g.clave, String(r.value ?? ''))).msg); } catch (e) { toast('error', (e as Error).message); }
  };
  return (
    <article className="ck-card grid gap-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="grid min-w-0 gap-2">
          <h2 className="m-0 text-base font-semibold break-words">{g.paciente_nombre?.replace(/\^/g, ' ') || 'Sin nombre en el equipo'}</h2>
          <p className="m-0 text-sm text-muted-foreground">
            {[g.paciente_id_equipo && `ID en el equipo: ${g.paciente_id_equipo}`, g.accession && `Número: ${g.accession}`, fechaEq(g.fecha_estudio), g.modalidad, g.estacion_ae && `Equipo ${g.estacion_ae}`,
              `${nf(g.imagenes)} ${g.imagenes === 1 ? 'imagen' : 'imágenes'}`].filter(Boolean).join(' · ')}</p>
          <p className="m-0 text-sm text-warning">{MOTIVO_SIN_ASIGNAR[g.motivo]}{g.propuesto ? ` · ¿Es ${g.propuesto.numero} (${g.propuesto.paciente})?` : ''}</p>
          <p className="m-0 text-xs text-muted-foreground">Recibido el {fecha(g.recibida_en)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Boton variante="soft" icono="link" onClick={asignar}>Asignar a estudio</Boton>
          <Boton variante="ghost" icono="x" onClick={() => void descartar()}>Descartar</Boton>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {g.miniaturas.map((id) => <img key={id} src={api.urlSinAsignar(id)} alt="" loading="lazy" className="h-24 w-32 rounded-md border border-border bg-muted object-cover" />)}
        {g.imagenes > g.miniaturas.length && <span className="grid h-24 w-32 place-items-center rounded-md border border-border text-sm text-muted-foreground">+{nf(g.imagenes - g.miniaturas.length)}</span>}
      </div>
    </article>
  );
}

export default function PaginaSinAsignar() {
  const { datos, error } = useConsulta(api.CLAVE_SIN_ASIGNAR, api.sinAsignar, { cadaMs: 60_000 });
  const [grupo, setGrupo] = useState<GrupoSinAsignar | null>(null);
  return (
    <div className="ck-page ck-apilado">
      <Migas tramos={[{ t: 'PACS', a: api.rutas.lista, icono: 'monitor' }, { t: 'Imágenes sin asignar' }]} />
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="inbox" /></span> Imágenes sin asignar</h1>
          <p className="ck-sub">Lo que llegó de los equipos y no se pudo unir solo a un estudio. Para que lleguen solas, el técnico elige al paciente en la lista de trabajo del equipo.</p></div>
      </header>
      <section className="grid min-w-0 gap-6" aria-live="polite">
        {error ? <Vacio error icono="circle-x" titulo="No se pudieron cargar las imágenes sin asignar" detalle={String(error)} />
          : !datos ? <div className="grid gap-6" aria-busy="true"><Skeleton className="h-40" /><Skeleton className="h-40" /></div>
          : !datos.grupos.length ? <Vacio icono="circle-check" titulo="No hay imágenes sin asignar" detalle="Todo lo que mandaron los equipos ya está en su estudio." />
          : <>
            <p className="m-0 text-sm font-semibold text-muted-foreground"><b className="text-foreground">{nf(datos.total)}</b> {datos.total === 1 ? 'estudio del equipo espera' : 'estudios del equipo esperan'}</p>
            {datos.grupos.map((g) => <Grupo key={g.clave} g={g} asignar={() => setGrupo(g)} />)}
          </>}
      </section>
      {grupo && <ModalAsignar key={grupo.clave} g={grupo} onCerrar={() => setGrupo(null)} />}
    </div>
  );
}
