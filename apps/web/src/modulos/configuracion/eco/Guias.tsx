import { useState } from 'react';
import { NOMBRE_PUBLICO, type GuiaEco } from '@ecovita/shared';
import { Boton, BotonIcono, Celda, Tabla, abrirMenu, confirmar } from '@/kit';
import { CeldaAcciones, CeldaPrincipal, Fila, Lista } from '@/kit/Lista';
import { Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { Skeleton } from '@/components/ui/skeleton';
import { useConsulta } from '@/lib/consulta';
import { useNombreEco } from '@/marco/eco/identidad';
import * as api from './api';
import { hacer, usePaginas } from './comun';
import { GUIA_EJEMPLO, GUIA_NUEVA, ModalGuia } from './ModalGuia';

/** eco-21 (Carlos, 29-dic-2026) · Configuraciones › Asistente IA › IA de pago: las guías de trabajo que la IA sigue sin que se las repitan. */
function Filas({ l, editar }: { l: GuiaEco[]; editar: (g: GuiaEco) => void }) {
  const { filas, pie } = usePaginas(l);
  const quitar = async (g: GuiaEco) => {
    if ((await confirmar({ title: '¿Quitar esta guía?', text: `«Cuando ${g.cuando}» deja de seguirse.`, confirmButtonText: 'Quitar' })).isConfirmed) await hacer(api.quitarGuia(g.id));
  };
  if (!l.length) return <Vacio icono="list-checks" titulo="Todavía no hay guías" detalle="Escribe cómo se trabaja en la clínica, por ejemplo qué se hace cuando alguien falta a su cita." accion={<Boton icono="sparkles" className="pointer-coarse:min-h-12" onClick={() => editar(GUIA_EJEMPLO)}>Empezar con ese ejemplo</Boton>} />;
  return (
    <Tabla etiqueta="Guías de trabajo" cols="minmax(10rem,1.2fr) minmax(14rem,2.4fr) minmax(8rem,1fr) 7rem 9rem" cabeceras={['Cuando…', 'Qué hay que hacer', 'Quién la usa', 'Estado']} paginacion={pie}>
      {filas.map((g) => (
        <Fila key={g.id}>
          <CeldaPrincipal nombre={g.cuando} />
          <Celda etiqueta="Qué hay que hacer">{g.haz}</Celda>
          <Celda etiqueta="Quién la usa">{g.publico.length ? g.publico.map((p) => NOMBRE_PUBLICO[p]).join(', ') : 'Todos'}</Celda>
          <Celda etiqueta="Estado"><Insignia tono={g.activa ? 'ok' : 'neutro'}>{g.activa ? 'Encendida' : 'Apagada'}</Insignia></Celda>
          <CeldaAcciones>
            <Boton tamano="sm" aria-label={`Editar «${g.cuando}»`} onClick={() => editar(g)}>Editar</Boton>
            <BotonIcono icono="ellipsis-vertical" etiqueta={`Más acciones de «${g.cuando}»`} onClick={(e) => abrirMenu(e.currentTarget, [
              { ico: g.activa ? 'bell-off' : 'bell', txt: g.activa ? 'Apagar' : 'Encender', fn: () => void hacer(api.guardarGuia({ ...g, activa: !g.activa })) },
              { ico: 'trash-2', txt: 'Quitar', fn: () => void quitar(g) }])} />
          </CeldaAcciones>
        </Fila>
      ))}
    </Tabla>
  );
}

export function Guias() {
  const nombre = useNombreEco(), { datos: d, error, recargar } = useConsulta(api.CLAVE_GUIAS, api.panelGuias), [edita, setEdita] = useState<GuiaEco | null>(null);
  if (!d) return error ? <Vacio caso="error" titulo="No se pudieron cargar las guías" detalle={error} onReintentar={recargar} /> : <Skeleton className="h-64" />;
  return (
    <section aria-labelledby="eco-guias" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 basis-80 flex-col gap-2 max-sm:basis-full">
          <h3 id="eco-guias" className="m-0 text-base font-semibold">Guías de trabajo</h3>
          <p className="m-0 text-sm text-muted-foreground">{nombre} las sigue sin que nadie se las repita. Lo que cambia algo sigue esperando el «Sí, hazlo». Cada vez que se usa una cuenta como una pregunta a la IA.{d.lista ? '' : ' Ahora no se siguen: enciende la IA de pago y «Que ayude sola».'}</p>
        </div>
        <Boton icono="plus" className="max-sm:w-full pointer-coarse:min-h-12" onClick={() => setEdita(GUIA_NUEVA)}>Nueva guía</Boton>
      </div>
      <Lista etiqueta="Guías de trabajo"><Filas l={d.guias} editar={setEdita} /></Lista>
      {edita && <ModalGuia g={edita} nombre={nombre} onCerrar={() => setEdita(null)} />}
    </section>
  );
}
