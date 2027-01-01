import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { AdminEco, PendienteEco } from '@ecovita/shared';
import { PestanasGoo, Boton, BotonIcono, Celda, abrirMenu, TarjetasCifra, Tabla, confirmar } from '@/kit';
import { CeldaAcciones, CeldaPrincipal, Fila, Lista } from '@/kit/Lista';
import { Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { Skeleton } from '@/components/ui/skeleton';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { EsferaEco } from './EsferaEco';
import { Globito } from './Globito';
import { IaPago } from './IaPago';
import { useNombreEco } from '@/marco/eco/identidad';
import { TableroRecorridos } from './recorridos/TableroRecorridos';
import { RecepcionistaMudada } from './RecepcionistaMudada';
import { hacer, usePaginas } from './comun';
import { ModalEnsenar } from './ModalEnsenar';
import { VozNombre } from './VozNombre';

/**
 * Configuración › Inteligencia › Asistente IA (eco-1, solo superadministrador). Lo que Eco no supo contestar, junto por
 * pregunta y por veces, para unirlo a su respuesta; y lo que ya se le enseñó. Las preguntas se guardan sin nombres,
 * cédulas ni teléfonos y se borran a los 90 días (lo hace la API).
 */
const MOTIVO: Record<PendienteEco['motivo'], [string, 'peligro' | 'aviso' | 'neutro']> = {
  no_entendida: ['No la supo', 'peligro'], no_sirvio: ['No le sirvió', 'aviso'], opciones: ['Dudó', 'neutro'],
};
const fecha = (s: string) => new Date(s.replace(' ', 'T')).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' });

async function descartar(p: PendienteEco) {
  if ((await confirmar({ title: '¿Descartar esta pregunta?', text: `«${p.pregunta}» sale de la lista y queda sin contestar.`, confirmButtonText: 'Descartar' })).isConfirmed) await hacer(api.descartar(p.clave));
}

function Pendientes({ d, onEnsenar }: { d: AdminEco; onEnsenar: (p: PendienteEco) => void }) {
  const { filas, pie } = usePaginas(d.pendientes), titulo = new Map(d.temas.map((t) => [t.id, t.titulo]));
  if (!d.pendientes.length) return <Vacio icono="circle-check" titulo="Nada pendiente" detalle="Aquí salen las preguntas que no supo contestar, en las que dudó y las que no sirvieron." />;
  return (
    <Tabla etiqueta="Preguntas sin respuesta" cols="minmax(12rem,2.4fr) minmax(7rem,.8fr) minmax(4rem,.4fr) minmax(7rem,.8fr) 9rem" cabeceras={['Pregunta', 'Qué pasó', { texto: 'Veces', num: true }, 'Última vez']} paginacion={pie}>
      {filas.map((p) => (
        <Fila key={p.clave}>
          <CeldaPrincipal nombre={p.pregunta} detalle={p.sugerido ? `Se parece a «${titulo.get(p.sugerido) ?? p.sugerido}»` : undefined} />
          <Celda etiqueta="Qué pasó"><Insignia tono={MOTIVO[p.motivo][1]}>{MOTIVO[p.motivo][0]}</Insignia></Celda>
          <Celda etiqueta="Veces" num>{p.veces}</Celda>
          <Celda etiqueta="Última vez">{fecha(p.ultima)}</Celda>
          <CeldaAcciones>
            <Boton tamano="sm" variante="soft" aria-label={`Enseñar «${p.pregunta}»`} onClick={() => onEnsenar(p)}>Enseñar</Boton>
            <BotonIcono icono="ellipsis-vertical" etiqueta={`Más acciones de «${p.pregunta}»`} onClick={(e) => abrirMenu(e.currentTarget, [{ ico: 'circle-x', txt: 'Descartar', fn: () => void descartar(p) }])} />
          </CeldaAcciones>
        </Fila>
      ))}
    </Tabla>
  );
}

function Ensenadas({ d }: { d: AdminEco }) {
  const { filas, pie } = usePaginas(d.frases);
  const quitar = async (id: number, frase: string) => {
    if ((await confirmar({ title: '¿Quitar esta frase?', text: `Dejará de reconocer «${frase}» como se la enseñaste.`, confirmButtonText: 'Quitar' })).isConfirmed) await hacer(api.quitar(id));
  };
  if (!d.frases.length) return <Vacio icono="graduation-cap" titulo="Todavía no le has enseñado nada" detalle="Cuando unas una pregunta con su respuesta, queda aquí por si quieres quitarla." />;
  return (
    <Tabla etiqueta="Frases enseñadas" cols="minmax(12rem,2fr) minmax(10rem,1.6fr) minmax(8rem,1fr) 6rem" cabeceras={['Pregunta', 'Contesta con', 'Enseñada']} paginacion={pie}>
      {filas.map((f) => (
        <Fila key={f.id}>
          <CeldaPrincipal nombre={f.frase} />
          <Celda etiqueta="Contesta con">{f.titulo}</Celda>
          <Celda etiqueta="Enseñada">{fecha(`${f.creada} 00:00`)}{f.por && <small className="block text-xs text-muted-foreground">{f.por}</small>}</Celda>
          <CeldaAcciones><Boton tamano="sm" aria-label={`Quitar «${f.frase}»`} onClick={() => void quitar(f.id, f.frase)}>Quitar</Boton></CeldaAcciones>
        </Fila>
      ))}
    </Tabla>
  );
}

export function AsistenteEco() {
  const nombre = useNombreEco(), { datos: d, error, recargar } = useConsulta(api.CLAVE_PANEL, api.panel);
  const [sp, setSp] = useSearchParams(), pedida = sp.get('ver'), [ver, setVer] = useState('pendientes'), [p, setP] = useState<PendienteEco | null>(null);
  const zona = useRef<HTMLDivElement>(null);
  // La fila enseñada desaparece con su botón: el foco pasa a la lista
  const cerrar = () => { setP(null); setTimeout(() => { if (document.activeElement === document.body) zona.current?.focus(); }, 350); };
  // Con el globito a medio cambiar, pregunta antes de soltar la pestaña (igual que al salir de la sección)
  const cambiar = async (v: string) => {
    if (document.querySelector('[data-cfg-sucio]') && !(await confirmar({ title: 'Tienes cambios sin guardar', html: 'Si cambias de pestaña, los cambios se pierden.', confirmButtonText: 'Salir sin guardar' })).isConfirmed) return;
    setVer(v);
  };
  // eco-15: el aviso de la campanita trae a su pestaña, también si esta pantalla ya estaba abierta. Se usa una vez y sale de la dirección
  useEffect(() => {
    if (!pedida) return;
    setSp((x) => { x.delete('ver'); return x; }, { replace: true });
    if (pedida === 'recorridos') void cambiar(pedida);
  }, [pedida]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d) return error ? <Vacio caso="error" titulo="No se pudo cargar el asistente" detalle={error} onReintentar={recargar} />
    : <div className="flex flex-col gap-6" aria-busy="true"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>;
  const r = d.resumen, pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)} %` : 'Sin datos');
  return (
    <div className="flex flex-col gap-6">
      <TarjetasCifra etiqueta="Últimos 30 días" className="max-lg:grid max-lg:grid-cols-2 xxs:grid-cols-1" cifras={[
        { icono: 'message-circle-question', etiqueta: 'Preguntas en 30 días', valor: r.preguntas }, { icono: 'circle-check', etiqueta: 'Contestadas', valor: pct(r.contestadas, r.preguntas) },
        { icono: 'smile', etiqueta: 'Dijeron que sirvió', valor: r.sirvio }, { icono: 'circle-x', etiqueta: 'Dijeron que no', valor: r.no_sirvio }]} />
      <PestanasGoo etiqueta={`Qué ver de ${nombre}`} controla="eco-admin" activa={ver} onCambiar={(v) => void cambiar(v)} pestanas={[{ valor: 'pendientes', etiqueta: 'Pendientes' }, { valor: 'frases', etiqueta: 'Enseñadas' }, { valor: 'voz', etiqueta: 'Voz y nombre' }, { valor: 'esfera', etiqueta: 'Esfera y saludo' }, { valor: 'globo', etiqueta: 'Globito' }, { valor: 'recorridos', etiqueta: 'Recorridos' }, { valor: 'ia', etiqueta: 'IA de pago' }, { valor: 'recepcion', etiqueta: 'Recepcionista' }]} />
      <div id="eco-admin" className="flex flex-col gap-6">{ver === 'ia' ? <IaPago /> : ver === 'voz' ? <VozNombre /> : ver === 'esfera' ? <EsferaEco /> : ver === 'globo' ? <Globito /> : ver === 'recorridos' ? <TableroRecorridos onGlobito={() => setVer('globo')} /> : ver === 'recepcion' ? <RecepcionistaMudada /> : <><div ref={zona} tabIndex={-1} role="group" aria-label={`Preguntas de ${nombre}`}><Lista etiqueta={`Preguntas de ${nombre}`}>
        {ver === 'pendientes' ? <Pendientes d={d} onEnsenar={setP} /> : <Ensenadas d={d} />}
      </Lista></div>
      <p className="m-0 text-xs text-muted-foreground">{nombre} contesta con la guía de Ecognia, sin gastar nada. De lo que no supo contestar guarda la pregunta 90 días, sin nombres, cédulas ni teléfonos.</p></>}</div>
      {p && <ModalEnsenar p={p} temas={d.temas} onCerrar={cerrar} />}
    </div>
  );
}
