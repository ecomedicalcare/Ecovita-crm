import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { OpcionesMedicos, VistaMedicos } from '@ecovita/shared';
import { AccionesCabecera, Boton, Buscador, CabeceraPagina, EnVivo, FranjaResumen, Pagina, PestanasGoo, Seleccion, Tarjeta as Caja, Vacio, Reintentar } from '@/kit';
import { useConsulta, useVista } from '@/lib/consulta';
import { CLAVE_RESUMEN, FILTROS_DIR, claveLista, listar, resumen } from './api';
import type { PedidoForm } from './FormMedico';
import { HoyEnConsulta, PulsoMedicos, cifrasMedicos } from './PulsoMedicos';
import { Tarjeta } from './Tarjeta';

const Especialidades = lazy(() => import('./Especialidades').then((m) => ({ default: m.Especialidades })));

/** Directorio (medicos.php › directorio): encabezado, pulso, filtros, vistas y tarjetas. */
const VISTAS: [VistaMedicos, string, string, string][] = [
  ['activos', 'Activos', 'circle-check', 'var(--ck-acc)'], ['sin_firma', 'Sin firma o sello', 'signature', 'var(--color-aviso)'],
  ['inactivos', 'Inactivos', 'eye-off', 'var(--color-muted-foreground)'], ['todos', 'Todos', 'users-round', 'var(--color-muted-foreground)'],
];
/** Tarjetas de 1 a 4 columnas según el ancho. */
const REJILLA = 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4';

export function Directorio({ op, abrirForm }: { op: OpcionesMedicos; abrirForm: (p: PedidoForm) => void }) {
  const ir = useNavigate();
  const [f, setF] = useVista('medicos', FILTROS_DIR);
  const [q, setQ] = useState(f.q);
  const [esp, setEsp] = useState(false);
  const buscar = useRef<HTMLInputElement>(null);
  const { datos: d, error, recargar } = useConsulta(claveLista(f), () => listar(f), { mantener: true });
  const { datos: pulso, recargar: rePulso, en } = useConsulta(CLAVE_RESUMEN, resumen, { cadaMs: 90_000 });
  useEffect(() => {
    const t = window.setTimeout(() => setF((x) => (x.q === q.trim() ? x : { ...x, q: q.trim() })), 280);
    return () => window.clearTimeout(t);
  }, [q, setF]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === '/' && !/input|textarea|select/i.test((document.activeElement as HTMLElement | null)?.tagName ?? '')) (e.preventDefault(), buscar.current?.focus());
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, []);
  const sinFirma = () => setF((x) => ({ ...x, vista: 'sin_firma' }));
  const cambio = () => void Promise.all([recargar(), rePulso()]);

  const grid = error && !d ? <Vacio error icono="wifi-off" titulo={error} extra={<Reintentar fn={recargar} />} />
    : !d ? <div className={REJILLA} aria-busy="true">{[0, 1, 2, 3, 4, 5].map((i) => <Caja key={i} libre clase="h-56 animable:animate-pulse" aria-hidden="true"><span /></Caja>)}</div>
      : d.rows.length ? <div className={REJILLA}>{d.rows.map((m) => <Tarjeta key={m.id} m={m} perm={op.perm} editar={() => abrirForm({ id: m.id })} cambio={cambio} />)}</div>
        : <Vacio icono="stethoscope" titulo={f.q ? 'Sin resultados' : 'No hay médicos en esta vista'} detalle={f.q ? 'Prueba con otro nombre o especialidad.' : undefined} />;

  return (
    <Pagina>
      <CabeceraPagina icono="stethoscope" titulo="Médicos" sub="El cuerpo médico del centro: quién atiende hoy, a cuántos pacientes y qué firmas o documentos faltan."
        acciones={<AccionesCabecera celular={[
          op.mio ? { ico: 'sun', txt: 'Mi consultorio', fn: () => ir(`/medicos/${op.mio!.id}`) }
            : op.autoperfil && { ico: 'user-round-plus', txt: 'Crear mi perfil de médico', fn: () => abrirForm({ id: null, propio: true }) },
          op.perm.especialidades && { ico: 'layers', txt: 'Especialidades', fn: () => setEsp(true) }]}>
          {op.mio ? <Boton icono="sun" onClick={() => ir(`/medicos/${op.mio!.id}`)}>Mi consultorio</Boton>
            : op.autoperfil && <Boton icono="user-round-plus" onClick={() => abrirForm({ id: null, propio: true })}>Crear mi perfil de médico</Boton>}
          {op.perm.especialidades && <Boton icono="layers" onClick={() => setEsp(true)}>Especialidades</Boton>}
          {op.perm.crearOtros && <Boton variante="primary" icono="plus" onClick={() => abrirForm({ id: null })}>Nuevo médico</Boton>}
        </AccionesCabecera>} />
      <FranjaResumen tarjetas titulo="Pulso del cuerpo médico" cifras={cifrasMedicos(pulso, sinFirma)} cabecera={<HoyEnConsulta d={pulso} />}
        pestanas={<PestanasGoo etiqueta="Vistas del directorio" activa={f.vista} onCambiar={(v) => setF((x) => ({ ...x, vista: v as VistaMedicos }))}
        pestanas={VISTAS.map(([v, l, ico, color]) => ({ valor: v, etiqueta: l, icono: ico, color, contador: d?.conteos[v], aviso: v === 'sin_firma' && d?.conteos.sin_firma ? 'warn' : undefined }))} />}
        meta={<EnVivo desde={en || Date.now()} />}>
        {(cerrar) => <PulsoMedicos d={pulso} verSinFirma={() => { cerrar(); sinFirma(); }} />}
      </FranjaResumen>
      <Caja libre clase="flex flex-wrap items-center gap-2 p-4" role="search" aria-label="Buscar médicos">
        <Buscador valor={q} onCambiar={setQ} refEntrada={buscar} tecla="/" placeholder="Nombre, cédula, exequátur, CMD o especialidad…" etiqueta="Buscar médico" />
        <Seleccion aria-label="Especialidad" className="w-full sm:w-64" valor={String(f.esp || '')} onCambiar={(v) => setF((x) => ({ ...x, esp: Number(v) || 0 }))}
          opciones={[{ valor: '', etiqueta: 'Todas las especialidades' }, ...op.especialidades.map((e) => ({ valor: String(e.id), etiqueta: e.nombre }))]} />
      </Caja>
      <section aria-label="Médicos">{grid}</section>
      {op.perm.especialidades && esp && <Suspense fallback={null}><Especialidades abierto onCerrar={() => setEsp(false)} /></Suspense>}
    </Pagina>
  );
}
