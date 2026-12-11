import { useState } from 'react';
import type { ConfigReserva } from '@ecovita/shared';
import { MENSAJES_RESERVA } from '@ecovita/shared';
import { Icono } from '@/kit';
import { Aviso, ANTETITULO } from '@/components/ecognia/Bloques';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { Campo } from '@/components/ecognia/Campos';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { moneyCorto } from '@/kit/formato';
import { agruparServicios, iconoServicio } from './servicios';
import type { Reserva } from './useReserva';

/** Con más de estos servicios se muestra el buscador. */
const CON_BUSCADOR = 6;

/**
 * Paso 1 (res-2): buscador, «Más pedidos» y un grupo por categoría con su ícono; cada servicio con duración, precio y
 * preparación. Elegir uno avanza solo. Si la clínica no publicó servicios, se escribe el estudio.
 */
export function PasoServicio({ cfg, r }: { cfg: ConfigReserva; r: Reserva }) {
  const [q, setQ] = useState('');
  if (!cfg.servicios.length)
    return (
      <Campo etiqueta="¿Qué estudio o consulta necesitas?" obligatorio value={r.estudio} maxLength={100}
        onChange={(e) => r.setEstudio(e.target.value)} error={r.errores.estudio} ayuda={MENSAJES_RESERVA.estudio} placeholder="Ej.: Sonografía abdominal" />
    );
  const grupos = agruparServicios(cfg.servicios, q);
  return (
    <div className="grid gap-6">
      {cfg.servicios.length > CON_BUSCADOR && (
        <InputGroup>
          <InputGroupAddon><Icono n="search" /></InputGroupAddon>
          <InputGroupInput type="search" aria-label="Buscar servicio" placeholder="Busca: doppler, sonografía, certificado…" value={q}
            maxLength={60} onChange={(e) => setQ(e.target.value)} />
        </InputGroup>
      )}
      {!grupos.length && <Aviso tono="info" icono="search-x">No hay servicios con «{q.trim()}». Prueba con otra palabra.</Aviso>}
      {grupos.map((g) => (
        <section key={g.titulo} className="grid gap-2">
          <h2 className={`${ANTETITULO} m-0 inline-flex items-center gap-2`}><Icono n={g.icono} className="size-4" /> {g.titulo}</h2>
          <GrupoOpciones etiqueta={g.titulo} columnas={2} className="max-sm:grid-cols-1">
            {g.servicios.map((s) => (
              <Opcion key={s.id} seleccionado={r.item === s.id} icono={g.destacados ? iconoServicio(s.categoria) : g.icono} onClick={() => r.elegirServicio(s.id)}
                detalle={
                  <>
                    {[s.duracion ? `${s.duracion} min` : '', s.precio ? moneyCorto(s.precio) : ''].filter(Boolean).join(' · ')}
                    {s.preparacion && <span className="block break-words">{s.preparacion}</span>}
                  </>
                }>
                {s.nombre}
              </Opcion>
            ))}
          </GrupoOpciones>
        </section>
      ))}
    </div>
  );
}
