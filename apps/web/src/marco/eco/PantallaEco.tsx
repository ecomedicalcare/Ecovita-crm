import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Dialog as D } from 'radix-ui';
import type { AccionEco, TarjetaEco, TemaEco } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import { rutaDeClave } from '../catalogo';
import { abrirModalNuevaCita, hayModalNuevaCita } from '../nuevaCita';
import { abrirEco, type PedidoEco } from './abrir';
import * as api from './api';
import { Campana } from './Campana';
import { Conversacion } from './Conversacion';
import { Detalle } from './Detalle';
import { botonEco, montarEscena, sinMovimiento, type Escena } from './escena';
import type { Lugar } from './esfera';
import { Temas } from './Mensaje';
import { useNombreEco } from './identidad';
import { Recorrido } from './Recorrido';
import { Redactar } from './Redactar';
import { Recorridos } from './Recorridos';
import { Resultados } from './Resultados';
import { useMio } from './traje';
import { ModalMio } from './ModalMio';
import { useEco } from './useEco';
import { useGuion } from './useGuion';
import { useSaludo } from './useSaludo';
import { aterrizar, despegar } from './viajera';
import { useVozEncendida } from './voz/encendida';

type Vista = 'esfera' | 'detalle' | 'chat' | 'recorridos';
const ESTADO = { reposo: 'Listo', habla: 'Hablando', piensa: 'Buscando', escucha: 'Escuchando' } as const;

/**
 * Eco a pantalla completa (eco-1b, Carlos 25-dic-2026): la esfera nace del botón, saluda y enseña el resultado
 * de cada módulo que la persona puede ver; tocar uno lo abre de cerca, y el modo chat sigue ahí. Todo sale de Ecognia.
 * Queda montada mientras se usa la aplicación: así la conversación sigue al volver a abrir.
 */
export function PantallaEco({ abierto, onCerrar, pedido }: { abierto: boolean; onCerrar: () => void; pedido: PedidoEco | null }) {
  // Solo la pantalla, nunca el número del registro abierto
  const pagina = useLocation().pathname.replace(/\/(?=[^/]*\d).*$/, '') || '/', eco = useEco(pagina);
  const [encendida, setVoz] = useVozEncendida(), { callada } = useMio(), voz = encendida && !callada;
  const [recorrido, setRecorrido] = useState<string | null>(null), [vista0, setVista0] = useState<Vista>('esfera');
  const volver = useRef<() => void>(() => undefined), soltar = useRef<() => Lugar | null>(() => null);
  // Primero la esfera regresa a su botón y luego se cierra el fondo
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cerrar = () => { clearTimeout(espera.current); volver.current(); setTimeout(onCerrar, sinMovimiento() ? 0 : 240); };
  // eco-15: la esfera no regresa a su botón, se va volando a guiar el recorrido, que empieza cuando la pantalla de Eco ya se fue
  const recorrer = (clave: string) => { clearTimeout(espera.current); despegar(soltar.current()); onCerrar(); setVista0('esfera'); espera.current = setTimeout(() => setRecorrido(clave), sinMovimiento() ? 60 : 450); };
  // Si vuelve a abrir a Eco antes de que empiece, manda lo último; y durante el recorrido Eco queda cerrado
  useEffect(() => { if (abierto) { clearTimeout(espera.current); aterrizar(true); } }, [abierto]);
  useEffect(() => () => aterrizar(true), []);
  useEffect(() => { if (recorrido && abierto) onCerrar(); }, [recorrido, abierto, onCerrar]);
  // Lo que se tocó en el globito (eco-10): una pregunta que Eco contesta en el chat, o un recorrido
  useEffect(() => {
    if (pedido?.recorrido) setRecorrido(pedido.recorrido);
    else if (pedido?.pregunta) { setRecorrido(null); eco.consultar(pedido.pregunta); }
  }, [pedido]); // eslint-disable-line react-hooks/exhaustive-deps
  if (recorrido) return <Recorrido clave={recorrido} voz={voz} setVoz={setVoz} alCerrar={alCerrar} onSalir={() => setRecorrido(null)} onElegir={setRecorrido} onPreguntar={(t) => { setRecorrido(null); setVista0('chat'); eco.tocar(t); setTimeout(abrirEco, 60); }} onOtro={() => { setRecorrido(null); setVista0('recorridos'); setTimeout(abrirEco, 60); }} />;
  return (
    <D.Root open={abierto} onOpenChange={(o) => !o && cerrar()}>
      <D.Portal>
        <D.Content data-theme="dark" aria-describedby="eco-saludo" onOpenAutoFocus={(e) => e.preventDefault()} onCloseAutoFocus={alCerrar}
          className="eco-noche fixed inset-0 text-foreground outline-none animable:data-[state=closed]:animate-eco-cierra animable:data-[state=open]:animate-eco-abre">
          <Interior eco={eco} pagina={pagina} onCerrar={cerrar} onIrse={onCerrar} volver={volver} soltar={soltar} abierto={abierto} voz={voz} setVoz={setVoz} vista0={pedido?.pregunta ? 'chat' : vista0} onRecorrer={recorrer} />
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

/** Al cerrar, el foco vuelve al botón de Eco; si no se ve, al de la cuenta. */
function alCerrar(e: Event) {
  e.preventDefault();
  botonEco()?.focus({ preventScroll: true });
}

interface P { eco: ReturnType<typeof useEco>; pagina: string; onCerrar: () => void; onIrse: () => void; volver: { current: () => void }; soltar: { current: () => Lugar | null }; abierto: boolean; voz: boolean; setVoz: (v: boolean) => void; vista0: Vista; onRecorrer: (clave: string) => void }

function Interior({ eco, pagina, onCerrar, onIrse, volver, soltar, abierto, voz, setVoz, vista0, onRecorrer }: P) {
  const nombre = useNombreEco(), { callada, ajusta, esfera: traje } = useMio(), [ajustes, setAjustes] = useState(false), navegar = useNavigate(), raiz = useRef<HTMLDivElement>(null), lienzo = useRef<HTMLCanvasElement>(null), escena = useRef<Escena | null>(null);
  const [vista, setVista] = useState<Vista>(vista0), [elegida, setElegida] = useState<string | null>(null), [salidas, setSalidas] = useState(0);
  const [raton] = useState(() => matchMedia('(pointer: fine)').matches);
  const guion = useGuion(useCallback((m) => { if (escena.current) escena.current.esfera.modo = m; }, []), voz, setVoz);
  const { decir, pensar, reposar, escuchar } = guion;
  const { datos: res, error, recargar } = useConsulta(api.CLAVE_RESUMEN, api.resumen, { frescoMs: 20_000 });
  const clave = api.claveInicio(pagina), { datos: ini } = useConsulta(clave, () => api.inicio(clave));
  const tarjetas = res?.tarjetas ?? [], tarjeta = tarjetas.find((t) => t.clave === elegida) ?? null;

  useLayoutEffect(() => {
    const e = raiz.current && lienzo.current ? montarEscena(lienzo.current, raiz.current) : null;
    escena.current = e;
    volver.current = () => e?.volver();
    soltar.current = () => e?.soltar() ?? null;
    raiz.current?.querySelector<HTMLElement>(raton ? '#eco-pregunta' : '[data-eco-cerrar]')?.focus({ preventScroll: true });
    // La esfera sale del botón un instante después que el fondo
    const id = setTimeout(() => { e?.colocar(); e?.esfera.destello(); }, sinMovimiento() ? 0 : 140);
    return () => { clearTimeout(id); e?.fin(); escena.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Lo elegido en Configuraciones viste la página; el lienzo lo lee un instante después
  useEffect(() => { const id = setTimeout(() => escena.current?.vestir(), 60); return () => clearTimeout(id); }, [traje]);
  // Si se vuelve a abrir mientras se estaba cerrando, la esfera regresa a su sitio
  useEffect(() => { if (abierto) escena.current?.quedarse(); }, [abierto]);

  // Saluda al abrirse; cómo va el día lo dice al tocar la esfera (y si todavía se está leyendo, en cuanto llega)
  const [vuelta, setVuelta] = useState(0), hay = !!res, total = tarjetas.length, { saludo, contar, setContar, que } = useSaludo(res), hola = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (vista !== 'esfera' || (contar && !hay)) { if (vista === 'esfera') { if (error) reposar(); else pensar(); } return; }
    hola.current = setTimeout(() => decir(que, voz), contar || sinMovimiento() ? 0 : 500);
    return () => clearTimeout(hola.current);
  }, [contar, vuelta, contar && hay, contar && !!error]); // eslint-disable-line react-hooks/exhaustive-deps
  // Si en ese instante ya eligió otra cosa o cerró, no lo interrumpe
  useEffect(() => { if (vista !== 'esfera' || !abierto) clearTimeout(hola.current); }, [vista, abierto]);
  // Las tarjetas salen una a una; al tocar la esfera, otra vez
  useEffect(() => {
    if (vista !== 'esfera' || !hay) return;
    if (sinMovimiento()) { setSalidas(total); return; }
    setSalidas(0);
    const ids = Array.from({ length: total }, (_, i) => setTimeout(() => { setSalidas(i + 1); escena.current?.esfera.destello(); }, (vuelta ? 200 : 800) + i * 240));
    return () => ids.forEach(clearTimeout);
  }, [hay, total, vista, vuelta]); // eslint-disable-line react-hooks/exhaustive-deps
  // Los datos cambiaron con la frase ya dicha: se escribe la nueva, para que nunca contradiga las cifras
  useEffect(() => {
    if (vista === 'esfera' && contar && res && guion.frase && guion.frase !== res.frase) decir(res.frase, false);
  }, [res?.frase]); // eslint-disable-line react-hooks/exhaustive-deps
  // Cada cambio de vista mueve la esfera a su hueco y los hilos a lo que ya salió (otra vez cuando termina la entrada)
  useEffect(() => {
    if (!vuelta && !salidas && vista === 'esfera') return;
    escena.current?.colocar();
    const id = setTimeout(() => escena.current?.colocar(), 520);
    return () => clearTimeout(id);
  }, [vista, elegida, salidas, vuelta, res, guion.frase]);

  // La respuesta del chat: se lee si la voz está encendida
  const ultimo = eco.turnos.at(-1), resp = ultimo?.respuesta;
  const visto = useRef(ultimo?.respuesta ? ultimo.id : 0);
  useEffect(() => {
    if (!ultimo || visto.current === ultimo.id) return;
    if (resp) visto.current = ultimo.id;
    // Fuera del chat no interrumpe lo que Eco está diciendo
    if (vista !== 'chat') return;
    if (ultimo.error) return reposar();
    if (!resp) return pensar();
    escena.current?.esfera.destello();
    decir({ texto: resp.voz, firma: resp.firma }, voz, false);
  }, [ultimo?.id, resp, ultimo?.error]); // eslint-disable-line react-hooks/exhaustive-deps

  // Lo que Eco acaba de hacer, o deshacer
  useEffect(() => {
    if (!ultimo?.hecho || vista !== 'chat') return;
    escena.current?.esfera.destello();
    decir(ultimo.hecho.voz ?? ultimo.hecho.texto, voz, false);
  }, [ultimo?.hecho]); // eslint-disable-line react-hooks/exhaustive-deps

  /** De vuelta a la esfera no repite nada; tocarla ahí es pedirle cómo va el día. */
  const esfera = () => { setElegida(null); setVista('esfera'); setContar(false); decir(saludo.texto, false); };
  const contarDia = () => { setContar(true); setVuelta((v) => v + 1); };
  const chat = () => { if (eco.pensando) pensar(); else reposar(); setVista('chat'); };
  const guiar = () => {
    reposar(); setVista('recorridos');
    requestAnimationFrame(() => raiz.current?.querySelector<HTMLElement>('[data-eco-foco]')?.focus({ preventScroll: true }));
  };
  const abrir = (t: TarjetaEco) => {
    setElegida(t.clave); setVista('detalle'); decir({ texto: t.frase, firma: t.firma }, voz, false); escena.current?.esfera.destello();
    requestAnimationFrame(() => raiz.current?.querySelector<HTMLElement>('[data-eco-foco]')?.focus({ preventScroll: true }));
  };
  const tocar = (t: TemaEco, de?: (typeof eco.turnos)[number]) => { setVista('chat'); eco.tocar(t, de); };
  const mandar = (t: string, hablado?: boolean) => { setVista('chat'); eco.escribir(t, hablado); };
  const ir = (a: AccionEco) => {
    if (a.tipo === 'recorrido') return a.clave ? onRecorrer(a.clave) : guiar();
    onIrse();
    if (a.tipo === 'cita') return hayModalNuevaCita() ? abrirModalNuevaCita() : navegar('/agenda?nueva=1');
    navegar(a.tipo === 'modulo' ? rutaDeClave(a.clave) : a.ruta);
  };
  const conVoz = () => { if (!guion.alternarVoz()) return; if (vista === 'esfera') return decir(que, true); decir(vista === 'detalle' && tarjeta ? { texto: tarjeta.frase, firma: tarjeta.firma } : resp ? { texto: resp.voz, firma: resp.firma } : 'Voz encendida.', true, false); };

  const hueco = (clase: string, etiqueta: string, alTocar = esfera) => (
    <div data-eco-hueco className={cn('eco-hueco grid place-items-center', clase)}>
      <button type="button" aria-label={etiqueta} title={alTocar === contarDia ? etiqueta : undefined} onClick={alTocar} className="eco-hueco-toque cursor-pointer rounded-full bg-transparent focus-visible:outline-2 focus-visible:outline-ring" />
    </div>
  );
  const palabras = guion.frase.split(' ');
  return (
    <div ref={raiz} className="absolute inset-0 flex flex-col gap-4 p-4 max-xs:gap-2 max-xs:p-2 md:gap-6 md:p-6 apaisado:gap-2 apaisado:p-2">
      <canvas ref={lienzo} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />
      <header className="relative flex items-center gap-2 max-sm:flex-wrap max-sm:justify-end">
        <div className="mr-auto min-w-0 xxs:sr-only">
          <D.Title className="m-0 text-lg leading-tight font-semibold">{nombre}</D.Title>
          <p role="status" className="m-0 text-xs text-muted-foreground">{ESTADO[guion.modo]}</p>
        </div>
        {/* En el celular no cabe junto a los botones: baja a su propia fila */}
        <div className="max-sm:order-last max-sm:flex max-sm:w-full max-sm:justify-center apaisado:order-none apaisado:w-auto">
          <Alternar etiqueta={`Cómo ver a ${nombre}`} valor={vista === 'detalle' ? 'esfera' : vista} opciones={[{ valor: 'esfera', etiqueta: 'Esfera' }, { valor: 'chat', etiqueta: 'Chat' }, { valor: 'recorridos', etiqueta: 'Recorridos' }]} onCambiar={(v) => (v === 'chat' ? chat() : v === 'recorridos' ? guiar() : esfera())} />
        </div>
        <Campana />
        {ajusta && <BotonIcono icono="sliders-horizontal" etiqueta={`Ajustar a ${nombre} a tu manera`} className="pointer-coarse:size-12" onClick={() => setAjustes(true)} />}
        {!callada && <BotonIcono icono={voz ? 'volume-2' : 'volume-x'} etiqueta="Leer en voz alta" aria-pressed={voz} className={cn('pointer-coarse:size-12', voz && 'border-menta text-menta')} onClick={conVoz} />}
        <BotonIcono icono="x" etiqueta="Cerrar" data-eco-cerrar="" className="pointer-coarse:size-12" onClick={onCerrar} />
      </header>
      {ajustes && <ModalMio onCerrar={() => setAjustes(false)} />}

      {/* En pantallas muy chicas todo se desliza junto: la esfera, los resultados y la frase */}
      <main data-eco-ventana className="relative flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto scroll-oculto max-xs:gap-2 md:gap-6 apaisado:gap-2">
        {vista === 'esfera' && (
          <>
            <Resultados tarjetas={tarjetas} salidas={salidas} onAbrir={abrir}>{hueco('absolute inset-0', 'Cuéntame cómo va el día', contarDia)}</Resultados>
            {error && !res ? (
              <div role="alert" className="flex flex-col items-center gap-2 text-center text-sm"><p className="m-0">No pude leer los resultados. Puedes escribir tu pregunta.</p><Boton tamano="sm" icono="rotate-ccw" className="pointer-coarse:min-h-12" onClick={() => void recargar()}>Reintentar</Boton></div>
            ) : (
              <p className="mx-auto my-0 min-h-14 w-full max-w-3xl text-center text-lg leading-snug font-medium text-balance max-md:text-base">
                <span id="eco-saludo" data-eco-frase="" className="sr-only" aria-live="polite">{contar && !res ? 'Leyendo cómo va el día' : que.texto}</span>
                <span aria-hidden="true">{!contar || res ? palabras.map((w, i) => <span key={i} className={cn('transition-opacity duration-150', i < guion.dichas ? 'opacity-100' : 'opacity-15')}>{w} </span>) : 'Leyendo cómo va el día…'}</span>
              </p>
            )}
            {!!res?.fallas.length && <p className="m-0 text-center text-xs text-muted-foreground">No pude leer {res.fallas.join(', ')}. <button type="button" className="cursor-pointer font-semibold text-menta underline pointer-coarse:min-h-12" onClick={() => void recargar()}>Reintentar</button></p>}
          </>
        )}
        {vista === 'detalle' && tarjeta && <>{hueco('h-1/3 min-h-32 flex-none md:h-2/5', 'Volver a la esfera')}<Detalle t={tarjeta} onAccion={ir} onTocar={(x) => tocar(x)} onVolver={esfera} /></>}
        {vista === 'recorridos' && (
          <div className="flex min-h-0 flex-1 flex-col gap-4 max-xs:flex-none lg:flex-row lg:gap-6 apaisado:flex-none">
            {hueco('h-16 flex-none lg:h-auto lg:flex-1', 'Volver a la esfera')}
            <div className="flex min-h-0 flex-1 flex-col max-xs:flex-none lg:w-sm lg:flex-none lg:rounded-xl lg:border lg:border-menta/40 lg:bg-noche-2/80 lg:p-4 apaisado:flex-none"><Recorridos onElegir={onRecorrer} /></div>
          </div>
        )}
        {vista === 'chat' && <>{hueco('h-16 flex-none', 'Volver a la esfera')}<Conversacion eco={eco} ia={ini?.ia ?? null} onAccion={ir} onTocar={tocar} /></>}
      </main>

      <footer className={cn('relative mx-auto flex w-full max-w-3xl flex-col gap-2', vista === 'recorridos' && 'max-xs:hidden lg:max-w-none lg:pr-102 apaisado:hidden')}>
        {/* Con el celular acostado no hay alto para las sugerencias: quedan en el chat */}
        {(eco.modo === 'eco' || !ini?.ia) && vista !== 'detalle' && vista !== 'recorridos' && !(vista === 'chat' && eco.turnos.length) && !!ini?.sugerencias.length && <div className={cn(vista === 'esfera' && 'apaisado:hidden')}><Temas enLinea etiqueta="Preguntas para empezar" temas={ini.sugerencias.slice(0, 4)} onTocar={(t) => tocar(t)} /></div>}
        <Redactar eco={eco} ia={ini?.ia ?? null} suave={vista === 'detalle' || vista === 'recorridos' || (vista === 'chat' && !!resp?.propuesta && !ultimo?.hecho)} onMandar={mandar}
          onOido={(f) => (f === 'escucha' ? escuchar() : f === 'entiende' ? pensar() : reposar())} onNivel={(n) => { if (escena.current) escena.current.esfera.nivel = n; }} />
      </footer>
    </div>
  );
}
