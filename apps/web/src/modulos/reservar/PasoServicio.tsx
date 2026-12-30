import { t } from './idioma';
import { useState } from 'react';
import type { ConfigReserva } from '@ecovita/shared';
import { MENSAJES_RESERVA } from '@ecovita/shared';
import { Alternar, Icono } from '@/kit';
import { PestanasGoo } from '@/kit/goo/PestanasGoo';
import { Aviso, ANTETITULO } from '@/components/ecognia/Bloques';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { Campo } from '@/components/ecognia/Campos';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { moneyCorto } from '@/kit/formato';
import { iconoServicio, pestanasServicios, serviciosDePestana } from './servicios';
import type { Reserva } from './useReserva';

/** Con más de estos servicios se muestra el buscador. */
const CON_BUSCADOR = 6;

/**
 * Paso 1 (res-2; res-5, Carlos 14-dic-2026): buscador y una pestaña por categoría («Más pedidos» primero), así solo se
 * ven los estudios de la pestaña elegida y no todo el catálogo en una hoja. Al buscar se busca en todo. Cada servicio
 * con duración y preparación, y el precio a la derecha. Elegir uno avanza solo. Sin servicios publicados, se escribe.
 */
export function PasoServicio({ cfg, r }: { cfg: ConfigReserva; r: Reserva }) {
  const pestanas = pestanasServicios(cfg.servicios);
  const [q, setQ] = useState('');
  // Al volver del paso 2 se abre la pestaña del servicio elegido.
  const [tab, setTab] = useState(() => r.servicio?.categoria.trim() || pestanas[0]?.valor || '');
  if (!cfg.servicios.length)
    return (
      <Campo
        etiqueta={t('¿Qué estudio o consulta necesita?')}
        obligatorio
        value={r.estudio}
        maxLength={100}
        onChange={(e) => r.setEstudio(e.target.value)}
        error={t(r.errores.estudio)}
        ayuda={t(MENSAJES_RESERVA.estudio)}
        placeholder={t('Ej.: Sonografía abdominal')}
      />
    );
  const buscando = !!q.trim();
  // Con una sola categoría no hay pestañas; con 2, Alternar; con 3 o más, PestanasGoo (CLAUDE.md, pestañas y listas).
  const activa = pestanas.some((p) => p.valor === tab) ? tab : (pestanas[0]?.valor ?? '');
  const lista = serviciosDePestana(cfg.servicios, activa, q);
  return (
    <div className="grid min-w-0 grid-cols-1 gap-6">
      {cfg.servicios.length > CON_BUSCADOR && (
        <InputGroup className="h-12">
          <InputGroupAddon>
            <Icono n="search" />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label={t('Buscar servicio')}
            placeholder={t('Buscar un estudio o consulta')}
            value={q}
            maxLength={60}
            onChange={(e) => setQ(e.target.value)}
          />
        </InputGroup>
      )}
      {!buscando && pestanas.length >= 3 && (
        <PestanasGoo
          etiqueta={t('Categorías de servicios')}
          activa={activa}
          onCambiar={setTab}
          controla="servicios-reserva"
          pestanas={pestanas.map((p) => ({ valor: p.valor, etiqueta: t(p.etiqueta), contador: p.contador }))}
        />
      )}
      {!buscando && pestanas.length === 2 && (
        <Alternar
          etiqueta={t('Categorías de servicios')}
          valor={activa}
          onCambiar={setTab}
          opciones={pestanas.map((p) => ({ valor: p.valor, etiqueta: t(p.etiqueta) }))}
        />
      )}
      {buscando && !lista.length && (
        <Aviso tono="info" icono="search-x">
          {t('No hay servicios con «{q}». Pruebe con otra palabra.', { q: q.trim() })}
        </Aviso>
      )}
      <div id="servicios-reserva" className="grid gap-6">
        {lista.map((g) => (
          <section key={g.titulo} className="grid gap-2">
            {buscando && (
              <h2 className={`${ANTETITULO} m-0 inline-flex items-center gap-2`}>
                <Icono n={g.icono} className="size-4" /> {t(g.titulo)}
              </h2>
            )}
            <GrupoOpciones etiqueta={t(g.titulo)} columnas={2} className="max-sm:grid-cols-1">
              {g.servicios.map((s) => (
                <Opcion
                  key={s.id}
                  seleccionado={r.item === s.id}
                  icono={g.destacados ? iconoServicio(s.categoria) : g.icono}
                  onClick={() => r.elegirServicio(s.id)}
                  className="pointer-coarse:min-h-14"
                  fin={s.precio ? moneyCorto(s.precio) : undefined}
                  detalle={
                    <>
                      {s.duracion ? `${s.duracion} min` : ''}
                      {s.preparacion && <span className="block break-words">{s.preparacion}</span>}
                    </>
                  }
                >
                  {s.nombre}
                </Opcion>
              ))}
            </GrupoOpciones>
          </section>
        ))}
      </div>
    </div>
  );
}
