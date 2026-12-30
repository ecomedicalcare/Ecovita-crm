import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Boton, BotonIcono, CabeceraPagina, Icono, Pagina, alternarTemaGota, useTema } from '@/kit';
import { useBarra } from '@/marco/estado';
import { abrirCrear, accionesCrear } from '@/marco/crear';
import { useFavoritos } from '@/marco/barra/useFavoritos';
import { moduloPorClave, puedeVer, rutaDeClave } from '@/marco/catalogo';
import { abrirPersonalizar } from '@/marco/encabezado/Personalizar';
import { useMarco } from '@/marco/useDatosMarco';
import { cn } from '@/lib/utils';
import { areasApps, filtrar, porClaves, recientes, resumir } from './areas';
import { KpisApps } from './Kpis';
import { FILA, PrimerosPasos } from './PrimerosPasos';
import { Fichas, Rejilla } from './Rejilla';
import { VolverLateral } from './VolverLateral';

/**
 * Vista aplicaciones (app-4, plan-vista-app.md; Carlos 12-dic-2026). En el celular es la pestaña «Apps» de la barra
 * (reemplaza «Más»); en escritorio se abre desde «Vista aplicaciones» del menú lateral. Buscador, recientes,
 * favoritos, módulos por área con su color y su número pendiente, y la cuenta.
 */
const TITULO_SEC = 'm-0 text-sm font-semibold text-muted-foreground';

export function PaginaApps() {
  const { usuario, salir } = useAuth();
  const { favs } = useFavoritos();
  const marco = useMarco();
  const sb = marco?.contadores ?? null;
  const clinica = marco?.clinica.nombreCom.trim();
  const h = new Date().getHours(), saludo = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  const oscuro = useTema().tema === 'dark';
  const [q, setQ] = useState('');
  const acceso = useMemo(() => ({ permisos: usuario?.permisos ?? [], rol: usuario?.rol }), [usuario]);
  const { alternarPanel, movil, abierto } = useBarra();
  const areas = useMemo(() => areasApps(acceso, !movil), [acceso, movil]);
  const resumidas = useMemo(() => resumir(areas, movil), [areas, movil]);
  const vistas = useMemo(() => (q.trim() ? filtrar(areas, q) : resumidas), [areas, resumidas, q]);
  const rec = useMemo(() => recientes(acceso), [acceso]);
  const fav = useMemo(() => porClaves(favs, acceso), [favs, acceso]);
  const ayuda = moduloPorClave.get('ayuda');
  const buscando = q.trim() !== '';
  const crea = useMemo(() => accionesCrear(acceso).length > 0, [acceso]);

  return (
    // Centrada en tablet y escritorio, como el lanzador de Kontab (Carlos, 12-dic-2026)
    // Pagina del kit (HOM-1, map-final): dentro de .ck-page las tarjetas toman el radio, la sombra y el acento del kit
    <Pagina clase="mx-auto w-full max-w-5xl">
      {/* Cabecera del kit con el saludo y la empresa activa (map-2, HOM-3); en el celular el título ya está arriba */}
      <CabeceraPagina
        icono="layout-grid"
        titulo="Aplicaciones"
        sub={`${saludo}, ${(usuario?.nombreCompleto ?? '').trim().split(/\s+/)[0] || 'de nuevo'}${clinica ? ` · ${clinica}` : ''}`}
        clase="max-md:sr-only"
      />
      {!buscando && <VolverLateral />}
      {/* «Crear» a la derecha del buscador, en la misma línea (Carlos, 12-dic-2026); en el celular está el + */}
      <div className="flex items-center gap-2">
        <InputGroup className="min-w-0 flex-1">
          <InputGroupAddon>
            <Icono n="search" />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label="Buscar aplicación"
            placeholder="Buscar aplicación…"
            value={q}
            maxLength={40}
            onChange={(e) => setQ(e.target.value)}
          />
        </InputGroup>
        {/* El menú lateral también se abre desde aquí en el celular (Carlos, 30-dic-2026: antes no había cómo) */}
        <BotonIcono icono="panel-left" etiqueta="Abrir el menú lateral" className="size-12 shrink-0 md:hidden" onClick={alternarPanel} aria-controls="crmSidebar" aria-expanded={abierto} />
        {crea && (
          <Boton
            variante="primary"
            icono="plus"
            className="shrink-0 max-md:hidden"
            onClick={abrirCrear}
            aria-haspopup="dialog"
          >
            Crear
          </Boton>
        )}
      </div>

      {!buscando && <KpisApps className="max-md:hidden" />}
      {!buscando && <PrimerosPasos />}

      {!buscando && rec.length > 0 && (
        <section className="flex flex-col gap-2" aria-labelledby="apps-rec">
          <h2 id="apps-rec" className={TITULO_SEC}>
            Recientes
          </h2>
          <Fichas mods={rec} etiqueta="Recientes" />
        </section>
      )}
      {!buscando && fav.length > 0 && (
        <section className="flex flex-col gap-2" aria-labelledby="apps-fav">
          <h2 id="apps-fav" className={TITULO_SEC}>
            Favoritos
          </h2>
          <Rejilla mods={fav} sb={sb} etiqueta="Favoritos" />
        </section>
      )}

      {vistas.map((ar) => (
        <section key={ar.t} className="flex flex-col gap-2" aria-label={ar.t}>
          <h2 className={TITULO_SEC}>{ar.t}</h2>
          <Rejilla mods={ar.mods} sb={sb} etiqueta={ar.t} />
        </section>
      ))}
      {buscando && !vistas.length && (
        <p className="m-0 text-sm text-muted-foreground">No hay aplicaciones con «{q.trim()}».</p>
      )}

      {!buscando && (
        // En el celular, Cuenta también lleva novedades y privacidad (en tablet y escritorio van en «Cuenta y ayuda»)
        <section className="flex flex-col gap-2 md:hidden" aria-labelledby="apps-cuenta">
          <h2 id="apps-cuenta" className={TITULO_SEC}>
            Cuenta
          </h2>
          <div className="ck-card flex flex-col divide-y divide-border overflow-hidden p-0">
            <Link to="/perfil" className={FILA}>
              <Icono n="user-round" />
              Mi perfil
            </Link>
            <Link to={rutaDeClave('novedades')} className={FILA}>
              <Icono n="sparkles" />
              Novedades
            </Link>
            <button type="button" className={FILA} onClick={(e) => abrirPersonalizar(e.currentTarget)}>
              <Icono n="palette" />
              Personalizar
            </button>
            <button
              type="button"
              className={FILA}
              role="switch"
              aria-checked={oscuro}
              onClick={(e) => alternarTemaGota(e.currentTarget)}
            >
              <Icono n={oscuro ? 'moon' : 'sun'} />
              <span className="flex-1">Modo oscuro</span>
              <span aria-hidden="true" className="text-xs text-muted-foreground">
                {oscuro ? 'Activado' : 'Desactivado'}
              </span>
            </button>
            {ayuda && puedeVer(ayuda, acceso) && (
              <Link to={rutaDeClave('ayuda')} className={FILA}>
                <Icono n="circle-help" />
                Ayuda
              </Link>
            )}
            <Link to={rutaDeClave('privacidad')} className={FILA}>
              <Icono n="shield-check" />
              Privacidad y términos
            </Link>
            <button
              type="button"
              className={cn(FILA, 'text-destructive-texto [&_svg]:text-destructive-texto')}
              onClick={() => void salir()}
            >
              <Icono n="log-out" />
              Cerrar sesión
            </button>
          </div>
        </section>
      )}
    </Pagina>
  );
}
