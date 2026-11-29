import { Link } from 'react-router-dom';
import { AREAS_CFG, CFG_SOLO_SUPER, type AreaCfg, type SeccionCfg } from '@ecovita/shared';
import { BotonEnlace, Icono } from '@/kit';
import { paginaCrmPendiente } from '@/lib/crm-pendiente';

/**
 * Paneles de una sección que no se dibuja: sin permiso (tarjeta «No tienes permiso…» del CRM, RONDA 37, con lo que sí
 * puede configurar), área en espera (decisión de Carlos) y sección todavía no migrada (se abre en el CRM o en la
 * pantalla de Ecognia donde ya vive).
 */
export function SinPermiso({ s, permitidas }: { s: SeccionCfg; permitidas: string[] }) {
  const solo = (CFG_SOLO_SUPER as readonly string[]).includes(s.tab);
  const suyas = AREAS_CFG.flatMap((a) => a.secciones.filter((x) => permitidas.includes(x.tab)).map((x) => ({ a, x })));
  return (
    <div className="cfg-bloq" style={{ ['--tc' as string]: s.color }}>
      <div className="ck-card cfg-bloq__card" role="alert">
        <div className="cfg-bloq__arte" aria-hidden="true"><span className="cfg-bloq__halo" /><span className="cfg-bloq__sec"><Icono n={s.icono} /></span><span className="cfg-bloq__candado"><Icono n="lock" /></span></div>
        <div><small>Configuraciones · {s.titulo}</small><h2>No tienes permiso para configurar esta sección</h2>
          <p>{solo ? <>«{s.titulo}» la configura únicamente el superadministrador, porque protege el acceso de todos.</>
            : <>Para cambiar algo en «{s.titulo}», contacta al superadministrador: puede darte el permiso en <b>Usuarios › Permisos › Configuraciones por sección</b>.</>}</p></div>
      </div>
      {suyas.length > 0 && (
        <div className="cfg-bloq__suyas"><span><Icono n="key-round" /> Lo que sí puedes configurar</span>
          <div>{suyas.map(({ a, x }) => <Link key={a.clave + x.clave} className="cfg-chip" style={{ ['--tc' as string]: x.color }} to={`/configuracion/${a.clave}?s=${x.clave}`}><Icono n={x.icono} /> {x.titulo}</Link>)}</div>
        </div>)}
    </div>
  );
}

export function EnEspera({ a }: { a: AreaCfg }) {
  return (
    <div className="ck-card cfg-espera" style={{ ['--tc' as string]: a.color }}>
      <span className="cfg-espera__ico"><Icono n="hourglass" /></span>
      <div><small>{a.titulo} · en espera</small><h2>Esta área se define más adelante</h2><p>{a.espera}</p>
        <p className="cfg-hint">Mientras tanto, lo que hoy existe se sigue configurando donde está.</p>
        <div className="cfg-espera__btns">{a.secciones.map((s) => (
          <BotonEnlace key={s.clave} variante="ghost" tamano="sm" icono="external-link" href={paginaCrmPendiente(`configuracion?tab=${s.tab}`) ?? undefined} target="_blank" rel="noopener">{s.titulo} en el CRM</BotonEnlace>))}</div>
      </div>
    </div>
  );
}

export function Pendiente({ s }: { s: SeccionCfg }) {
  return (
    <div className="ck-card cfg-espera" style={{ ['--tc' as string]: s.color }}>
      <span className="cfg-espera__ico"><Icono n={s.icono} /></span>
      <div><small>{s.titulo}</small>
        {s.enlace
          ? <><h2>Se configura en su propia pantalla</h2><p>{s.desc}. Ya está en Ecognia: ábrela desde aquí.</p>
            <div className="cfg-espera__btns"><Link className="ck-btn ck-btn--primary ck-btn--sm" to={s.enlace.ruta}><Icono n="arrow-right" /> {s.enlace.texto}</Link></div></>
          : <><h2>Esta sección se migra en una próxima ronda</h2><p>{s.desc}. Por ahora se configura en el CRM, con la misma vista de siempre.</p>
            <div className="cfg-espera__btns"><BotonEnlace variante="primary" tamano="sm" icono="external-link" href={paginaCrmPendiente(`configuracion?tab=${s.tab}`) ?? undefined} target="_blank" rel="noopener">Abrir en el CRM</BotonEnlace></div></>}
      </div>
    </div>
  );
}
