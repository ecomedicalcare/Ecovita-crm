import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AREAS_CFG, CFG_SOLO_SUPER, type AreaCfg, type SeccionCfg } from '@ecovita/shared';
import { BotonEnlace, Icono, Tarjeta } from '@/kit';
import { AYUDA, CHIPS, ICONO_TONO, SUBTITULO } from './clases';

/**
 * Paneles de una sección que no se dibuja: sin permiso (tarjeta «No tienes permiso…» del CRM, RONDA 37, con lo que sí
 * puede configurar), área en espera (decisión de Carlos) y sección todavía no migrada (se abre en la pantalla de Ecognia
 * donde ya vive). El color de la sección viaja en --k.
 */
const tono = (color: string) => ({ ['--k' as string]: color });
const TEXTO = 'm-0 leading-relaxed text-muted-foreground';
const TITULO = 'm-0 text-lg font-bold';

export function SinPermiso({ s, permitidas }: { s: SeccionCfg; permitidas: string[] }) {
  const solo = (CFG_SOLO_SUPER as readonly string[]).includes(s.tab);
  const suyas = AREAS_CFG.flatMap((a) => a.secciones.filter((x) => permitidas.includes(x.tab)).map((x) => ({ a, x })));
  return (
    <div className="grid gap-6" style={tono(s.color)}>
      <Tarjeta clase="flex-row items-center max-sm:flex-col max-sm:items-start" role="alert">
        <div className="relative grid size-22 flex-none place-items-center" aria-hidden="true">
          <span className="absolute inset-0 rounded-full bg-k/12" />
          <span className="relative grid size-14 place-items-center rounded-2xl bg-k text-white [&_svg]:size-6"><Icono n={s.icono} /></span>
          <span className="absolute right-1 bottom-1 grid size-8 place-items-center rounded-full bg-card text-destructive-texto shadow-md"><Icono n="lock" /></span>
        </div>
        <div className="flex min-w-0 flex-col gap-2"><small className={SUBTITULO}>Configuraciones · {s.titulo}</small><h2 className={TITULO}>No tienes permiso para configurar esta sección</h2>
          <p className={TEXTO}>{solo ? <>«{s.titulo}» la configura únicamente el superadministrador, porque protege el acceso de todos.</>
            : <>Para cambiar algo en «{s.titulo}», contacta al superadministrador: puede darte el permiso en <b>Usuarios › Permisos › Configuraciones por sección</b>.</>}</p></div>
      </Tarjeta>
      {suyas.length > 0 && (
        <div className="flex flex-col gap-2"><span className="flex items-center gap-2 text-sm font-bold text-muted-foreground"><Icono n="key-round" /> Lo que sí puedes configurar</span>
          <div className={CHIPS}>{suyas.map(({ a, x }) => (
            <Link key={a.clave + x.clave} style={tono(x.color)} to={`/configuracion/${a.clave}?s=${x.clave}`}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-k/30 bg-k/12 px-4 text-sm font-bold text-foreground no-underline pointer-coarse:min-h-12 [&_svg]:text-k">
              <Icono n={x.icono} /> {x.titulo}</Link>))}</div>
        </div>)}
    </div>
  );
}

/** Tarjeta con el ícono de la sección o del área, para lo que todavía no se configura aquí. */
function Aviso({ color, icono, rotulo, titulo, children }: { color: string; icono: string; rotulo: string; titulo: string; children: ReactNode }) {
  return (
    <Tarjeta clase="flex-row items-start max-sm:flex-col" style={tono(color)}>
      <span className={ICONO_TONO}><Icono n={icono} /></span>
      <div className="flex min-w-0 flex-col gap-2"><small className={SUBTITULO}>{rotulo}</small><h2 className={TITULO}>{titulo}</h2>{children}</div>
    </Tarjeta>
  );
}

export function EnEspera({ a }: { a: AreaCfg }) {
  return (
    <Aviso color={a.color} icono="hourglass" rotulo={`${a.titulo} · en espera`} titulo="Esta área se define más adelante">
      <p className={TEXTO}>{a.espera}</p><p className={AYUDA}>Se construye en Ecognia en una próxima ronda.</p>
    </Aviso>
  );
}

export function Pendiente({ s }: { s: SeccionCfg }) {
  return s.enlace
    ? <Aviso color={s.color} icono={s.icono} rotulo={s.titulo} titulo="Se configura en su propia pantalla">
      <p className={TEXTO}>{s.desc}. Ya está en Ecognia: ábrela desde aquí.</p>
      <div><BotonEnlace variante="primary" tamano="sm" icono="arrow-right" href={s.enlace.ruta}>{s.enlace.texto}</BotonEnlace></div>
    </Aviso>
    : <Aviso color={s.color} icono={s.icono} rotulo={s.titulo} titulo="Esta sección llega en una próxima ronda">
      <p className={TEXTO}>{s.desc}. Se construye en Ecognia; todavía no se puede configurar.</p>
    </Aviso>;
}
