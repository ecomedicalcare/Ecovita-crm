import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Dialog as D } from 'radix-ui';
import type { AccionEco, RespuestaEco, TarjetaEco, TemaEco } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, useDesvanecer } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import { rutaDeClave } from '../catalogo';
import { abrirModalNuevaCita, hayModalNuevaCita } from '../nuevaCita';
import { abrirEco, type PedidoEco } from './abrir';
import * as api from './api';
import { Campana } from './Campana';
import { Conversacion } from './Conversacion';
import { Detalle } from './Detalle';
import { Escrito, RespuestaEnEsfera } from './Dicho';
import { botonEco, montarEscena, sinMovimiento, type Escena } from './escena';
import type { Lugar } from './esfera';
import { Temas } from './Mensaje';
import { useNombreEco } from './identidad';
import { Preguntas } from './Preguntas';
import { Recorrido } from './Recorrido';
import { Redactar } from './Redactar';
import { Recorridos } from './Recorridos';
import { Resultados } from './Resultados';
import { useMio } from './traje';
import { ModalMemoria } from './ModalMemoria';
import { ModalMio } from './ModalMio';
import { useEco } from './useEco';
import { useGuion } from './useGuion';
import { useSaludo } from './useSaludo';
import { enVacio } from './vacio';
import { borrarLoViejo } from './oido';
import type { FaseOido } from './oido/useOido';
import { aterrizar, despegar } from './viajera';
import { useVozEncendida } from './voz/encendida';

type Vista = 'esfera' | 'detalle' | 'chat' | 'recorridos' | 'preguntas';
/** eco-17 (Carlos, 28-dic-2026) · Eco contesta desde la esfera; el chat sale solo si hay pasos que seguir, algo que elegir o confirmar, o un texto largo. */
const CABE = 420;
const pideChat = (r: RespuestaEco) => !!(r.pasos.length || r.opciones.length || r.elegir?.length || r.propuesta || r.pendiente || r.ia === 'texto' || r.hice || r.documento || r.imagen || r.fuentes?.length) || r.texto.length > CABE;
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
  // Hasta qué respuesta ya contó: la que llegue antes de que Eco termine de abrirse también se dice
  const contada = useRef(0);
  // eco-16: la esfera emprende el regreso a su botón y el telón se cierra detrás de ella
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cerrar = () => { clearTimeout(espera.current); volver.current(); setTimeout(onCerrar, sinMovimiento() ? 0 : 300); };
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
  if (recorrido) return <Recorrido clave={recorrido} voz={voz} setVoz={setVoz} alCerrar={alCerrar} onSalir={() => setRecorrido(null)} onElegir={setRecorrido} onPreguntar={(t) => { setRecorrido(null); setVista0('esfera'); eco.tocar(t); setTimeout(abrirEco, 60); }} onOtro={() => { setRecorrido(null); setVista0('recorridos'); setTimeout(abrirEco, 60); }} />;
  return (
    <D.Root open={abierto} onOpenChange={(o) => !o && cerrar()}>
      <D.Portal>
        <D.Content data-theme="dark" aria-describedby="eco-saludo" onOpenAutoFocus={(e) => e.preventDefault()} onCloseAutoFocus={alCerrar}
          className="eco-noche eco-telon fixed inset-0 text-foreground outline-none">
          <Interior eco={eco} pagina={pagina} onCerrar={cerrar} onIrse={onCerrar} volver={volver} soltar={soltar} contada={contada} abierto={abierto} voz={voz} setVoz={setVoz} vista0={pedido?.pregunta ? 'esfera' : vista0} onRecorrer={recorrer} />
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

/** Al cerrar, el foco vuelve al botón de Eco; si no se ve, al de la cuenta; en el punto de venta, que no los lleva, al buscador. */
function alCerrar(e: Event) {
  e.preventDefault();
  (botonEco() ?? document.querySelector<HTMLElement>('main input[type="search"]'))?.focus({ preventScroll: true });
}

interface P { eco: ReturnType<typeof useEco>; pagina: string; onCerrar: () => void; onIrse: () => void; volver: { current: () => void }; soltar: { current: () => Lugar | null }; contada: { current: number }; abierto: boolean; voz: boolean; setVoz: (v: boolean) => void; vista0: Vista; onRecorrer: (clave: string) => void }

function Interior({ eco, pagina, onCerrar, onIrse, volver, soltar, contada, abierto, voz, setVoz, vista0, onRecorrer }: P) {
  const nombre = useNombreEco(), { callada, ajusta, esfera: traje } = useMio(), [ajustes, setAjustes] = useState(false), [memoria, setMemoria] = useState(false), navegar = useNavigate(), raiz = useRef<HTMLDivElement>(null), nacio = useRef(Date.now()), lienzo = useRef<HTMLCanvasElement>(null), escena = useRef<Escena | null>(null), ventana = useRef<HTMLElement>(null);
  useDesvanecer(ventana, 'y');
  const [vista, setVista] = useState<Vista>(vista0), [desde, setDesde] = useState(() => Math.max(contada.current, eco.turnos.filter((t) => t.error).at(-1)?.id ?? 0)), [leyendo, setLeyendo] = useState(0), [elegida, setElegida] = useState<string | null>(null), [salidas, setSalidas] = useState(0);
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
    return () => { e?.fin(); escena.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Lo elegido en Configuraciones viste la página; el lienzo lo lee un instante después
  useEffect(() => { const id = setTimeout(() => escena.current?.vestir(), 60); return () => clearTimeout(id); }, [traje]);
  // Si se vuelve a abrir mientras se estaba cerrando, la esfera regresa a su sitio
  // Si se cerró por otro lado (abrió una pantalla), regresa mientras baja el telón
  useEffect(() => { if (abierto) escena.current?.quedarse(); else escena.current?.volver(true); }, [abierto]);

  // Saluda al abrirse, mientras la esfera llega al centro; al tocarla, pregunta en qué ayuda
  const total = tarjetas.length, hay = !!res, { que, otra } = useSaludo(), hola = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (vista !== 'esfera' || eco.pensando) return;
    hola.current = setTimeout(() => decir(que, voz), sinMovimiento() ? 0 : 500);
    return () => clearTimeout(hola.current);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Si en ese instante ya eligió otra cosa o cerró, no lo interrumpe
  useEffect(() => { if (vista !== 'esfera' || !abierto || eco.pensando) clearTimeout(hola.current); }, [vista, abierto, eco.pensando]);
  // Las tarjetas salen una a una, cuando la esfera ya llegó
  useEffect(() => {
    if (vista !== 'esfera' || !hay) return;
    if (sinMovimiento()) { setSalidas(total); return; }
    setSalidas(0);
    const ids = Array.from({ length: total }, (_, i) => setTimeout(() => { setSalidas(i + 1); escena.current?.esfera.destello(); }, 1000 + i * 240));
    return () => ids.forEach(clearTimeout);
  }, [hay, total, vista]); // eslint-disable-line react-hooks/exhaustive-deps
  // Cada cambio de vista mueve la esfera a su hueco y los hilos a lo que ya salió (otra vez cuando termina la entrada)
  useEffect(() => {
    if (!salidas && vista === 'esfera') return;
    escena.current?.colocar();
    const id = setTimeout(() => escena.current?.colocar(), 520);
    return () => clearTimeout(id);
  }, [vista, elegida, salidas, res, guion.frase]);

  const contar = (id: number, r: RespuestaEco, con = voz) => { setLeyendo(id); decir({ texto: r.voz, firma: r.firma }, con, (r.texto || r.titulo).replaceAll('**', '')); };
  // La respuesta: se escribe a medida que la dice, en la esfera o, si trae pasos u opciones, en el chat
  const ultimo = eco.turnos.at(-1), resp = ultimo?.respuesta;
  useEffect(() => {
    if (!ultimo || contada.current === ultimo.id) return;
    if (!ultimo.error) clearTimeout(hola.current);
    if (resp) contada.current = ultimo.id;
    // Fuera del chat no interrumpe lo que Eco está diciendo
    if (vista !== 'chat' && vista !== 'esfera') return;
    if (ultimo.error) return reposar();
    if (!resp) return pensar();
    escena.current?.esfera.destello();
    if (vista === 'esfera' && pideChat(resp)) setVista('chat');
    contar(ultimo.id, resp);
  }, [ultimo?.id, resp, ultimo?.error]); // eslint-disable-line react-hooks/exhaustive-deps

  // Lo que Eco acaba de hacer, o deshacer
  useEffect(() => {
    if (!ultimo?.hecho || vista !== 'chat') return;
    escena.current?.esfera.destello();
    decir(ultimo.hecho.voz ?? ultimo.hecho.texto, voz, false);
  }, [ultimo?.hecho]); // eslint-disable-line react-hooks/exhaustive-deps

  const alChat = () => setVista('chat'), aqui = vista === 'esfera' && ultimo && ultimo.id > desde ? ultimo : null;
  useEffect(() => { void borrarLoViejo().catch(() => undefined); }, []);
  const olvidar = () => setDesde(ultimo?.id ?? 0), oido = useRef<FaseOido>('reposo');
  const esfera = () => { setElegida(null); setVista('esfera'); if (eco.pensando) return pensar(); olvidar(); decir(que.texto, false); };
  const preguntar = () => { if (eco.pensando) return; clearTimeout(hola.current); olvidar(); escena.current?.esfera.destello(); decir(otra(), voz); };
  const chat = () => { if (eco.pensando) pensar(); else reposar(); setVista('chat'); };
  const guiar = (v: Vista = 'recorridos') => {
    reposar(); setVista(v);
    requestAnimationFrame(() => raiz.current?.querySelector<HTMLElement>('[data-eco-foco]')?.focus({ preventScroll: true }));
  };
  // eco-16: los montos se leen en la pantalla, nunca en voz alta (en recepción los oiría cualquiera)
  const abrir = (t: TarjetaEco) => {
    setElegida(t.clave); setVista('detalle'); decir({ texto: t.frase, firma: t.firma }, voz && !t.dinero, false); escena.current?.esfera.destello();
    requestAnimationFrame(() => raiz.current?.querySelector<HTMLElement>('[data-eco-foco]')?.focus({ preventScroll: true }));
  };
  /** Quien ya está en el chat sigue ahí; de cualquier otra parte, contesta la esfera. */
  const alPreguntar = () => { clearTimeout(hola.current); setElegida(null); if (vista !== 'chat') setVista('esfera'); };
  const tocar = (t: TemaEco, de?: (typeof eco.turnos)[number]) => { alPreguntar(); eco.tocar(t, de); };
  const mandar = (t: string, hablado?: boolean) => { if (eco.modo === 'ia') setVista('chat'); else alPreguntar(); eco.escribir(t, hablado); };
  const ir = (a: AccionEco) => {
    if (a.tipo === 'preguntas') return guiar('preguntas');
    if (a.tipo === 'memoria') return setMemoria(true);
    if (a.tipo === 'recorrido') return a.clave ? onRecorrer(a.clave) : guiar();
    onIrse();
    if (a.tipo === 'cita') return hayModalNuevaCita() ? abrirModalNuevaCita() : navegar('/agenda?nueva=1');
    navegar(a.tipo === 'modulo' ? rutaDeClave(a.clave) : a.ruta);
  };
  // eco-17: tocar donde no hay nada lo cierra, salvo que haya algo a medio escribir o esté oyendo
  const alVacio = (e: MouseEvent) => {
    if (Date.now() - nacio.current < 700 || ['permiso', 'escucha', 'entiende'].includes(oido.current) || ultimo?.haciendo || !enVacio(e, raiz.current) || raiz.current?.querySelector<HTMLInputElement>('#eco-pregunta')?.value.trim()) return;
    onCerrar();
  };
  const lista = vista === 'recorridos' || vista === 'preguntas';
  // Lo que se parece a lo que acaba de contestar; si no, lo de la pantalla abierta. En el chat ya salen debajo de cada respuesta
  const ofrece = (aqui?.respuesta?.relacionadas.length ? aqui.respuesta.relacionadas : vista === 'chat' && eco.turnos.length ? [] : ini?.sugerencias ?? []).slice(0, 3);
  const conVoz = () => { if (!guion.alternarVoz()) return; if (resp && !resp.dinero && (aqui || vista === 'chat')) return contar(ultimo.id, resp, true); if (vista === 'esfera' && !aqui) return decir(que, true); decir(vista === 'detalle' && tarjeta && !tarjeta.dinero ? { texto: tarjeta.frase, firma: tarjeta.firma } : 'Voz encendida.', true, false); };

  const hueco = (clase: string, etiqueta: string, alTocar = esfera) => (
    <div data-eco-hueco className={cn('eco-hueco grid place-items-center', clase)}>
      <button type="button" aria-label={etiqueta} title={alTocar === preguntar ? etiqueta : undefined} onClick={alTocar} className="eco-hueco-toque cursor-pointer rounded-full bg-transparent focus-visible:outline-2 focus-visible:outline-ring" />
    </div>
  );
  return (
    <div ref={raiz} onClick={alVacio} className="absolute inset-0 flex flex-col gap-4 p-4 max-xs:gap-2 max-xs:p-2 md:gap-6 md:p-6 apaisado:gap-2 apaisado:p-2">
      <canvas ref={lienzo} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />
      <header className="relative flex items-center gap-2 max-sm:flex-wrap max-sm:justify-end">
        <div className="mr-auto min-w-0 xxs:sr-only">
          <D.Title className="m-0 text-lg leading-tight font-semibold">{nombre}</D.Title>
          <p role="status" className="m-0 text-xs text-muted-foreground">{ESTADO[guion.modo]}</p>
        </div>
        {/* En el celular no cabe junto a los botones: baja a su propia fila */}
        <div className="max-sm:order-last max-sm:flex max-sm:w-full max-sm:justify-center apaisado:order-none apaisado:w-auto">
          <Alternar etiqueta={`Cómo ver a ${nombre}`} valor={vista === 'detalle' || vista === 'preguntas' ? 'esfera' : vista} opciones={[{ valor: 'esfera', etiqueta: 'Esfera' }, { valor: 'chat', etiqueta: 'Chat' }, { valor: 'recorridos', etiqueta: 'Recorridos' }]} onCambiar={(v) => (v === 'chat' ? chat() : v === 'recorridos' ? guiar() : esfera())} />
        </div>
        <Campana />
        {ajusta && <BotonIcono icono="sliders-horizontal" etiqueta={`Ajustar a ${nombre} a tu manera`} className="pointer-coarse:size-12" onClick={() => setAjustes(true)} />}
        {!callada && <BotonIcono icono={voz ? 'volume-2' : 'volume-x'} etiqueta="Leer en voz alta" aria-pressed={voz} className={cn('pointer-coarse:size-12', voz && 'border-menta text-menta')} onClick={conVoz} />}
        <BotonIcono icono="x" etiqueta="Cerrar" data-eco-cerrar="" className="pointer-coarse:size-12" onClick={onCerrar} />
      </header>
      {ajustes && <ModalMio onCerrar={() => setAjustes(false)} onMemoria={ini?.ia ? () => setMemoria(true) : undefined} />}
      {memoria && <ModalMemoria onCerrar={() => setMemoria(false)} />}

      {/* En pantallas muy chicas todo se desliza junto: la esfera, los resultados y la frase */}
      <main ref={ventana} data-eco-ventana className="relative flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto scroll-oculto max-md:scroll-pb-2 max-md:pb-2 max-xs:gap-2 md:gap-6 apaisado:gap-2">
        {vista === 'esfera' && (
          <>
            <Resultados tarjetas={tarjetas} salidas={salidas} onAbrir={abrir}>{hueco('absolute inset-0', '¿En qué me ayudas?', preguntar)}</Resultados>
            {error && !res ? (
              <div role="alert" className="flex flex-col items-center gap-2 text-center text-sm"><p className="m-0">No pude leer los resultados. Puedes escribir tu pregunta.</p><Boton tamano="sm" icono="rotate-ccw" className="pointer-coarse:min-h-12" onClick={() => void recargar()}>Reintentar</Boton></div>
            ) : aqui ? <RespuestaEnEsfera t={aqui} dichas={leyendo === aqui.id ? guion.dichas : 0} onAccion={ir} onChat={alChat} onReintentar={() => eco.reintentar(aqui)} /> : (
              // En el celular va sobre la esfera: debajo de las tarjetas no se veía lo que dice al tocarla
              <p className="mx-auto my-0 min-h-14 w-full max-w-3xl text-center text-lg leading-snug font-medium text-balance max-md:order-first max-md:min-h-12 max-md:text-base">
                <span id="eco-saludo" data-eco-frase="" className="sr-only" aria-live="polite">{que.texto}</span>
                <span aria-hidden="true"><Escrito t={guion.frase} hasta={guion.dichas} /></span>
              </p>
            )}
            {!!res?.fallas.length && <p className="m-0 text-center text-xs text-muted-foreground">No pude leer {res.fallas.join(', ')}. <button type="button" className="cursor-pointer font-semibold text-menta underline pointer-coarse:min-h-12" onClick={() => void recargar()}>Reintentar</button></p>}
          </>
        )}
        {vista === 'detalle' && tarjeta && <>{hueco('h-1/3 min-h-32 flex-none md:h-2/5', 'Volver a la esfera')}<Detalle t={tarjeta} onAccion={ir} onTocar={(x) => tocar(x)} onVolver={esfera} /></>}
        {(vista === 'recorridos' || vista === 'preguntas') && (
          <div className="flex min-h-0 flex-1 flex-col gap-4 max-xs:flex-none lg:flex-row lg:gap-6 apaisado:flex-none">
            {hueco('h-16 flex-none lg:h-auto lg:flex-1', 'Volver a la esfera')}
            <div className="flex min-h-0 flex-1 flex-col max-xs:flex-none lg:w-sm lg:flex-none lg:rounded-xl lg:border lg:border-menta/40 lg:bg-noche-2/80 lg:p-6 apaisado:flex-none">{vista === 'preguntas' ? <Preguntas modulo={ini?.modulo ?? null} onTocar={(t) => tocar(t)} /> : <Recorridos onElegir={onRecorrer} />}</div>
          </div>
        )}
        {vista === 'chat' && <>{hueco('h-16 flex-none', 'Volver a la esfera')}<Conversacion leyendo={leyendo ? { id: leyendo, dichas: guion.dichas } : null} eco={eco} ia={ini?.ia ?? null} onAccion={ir} onTocar={tocar} /></>}
      </main>

      <footer className={cn('relative mx-auto flex w-full max-w-3xl flex-col gap-2', lista && 'max-xs:hidden lg:max-w-none lg:pr-102 apaisado:hidden')}>
        {/* Con el celular acostado no hay alto para las sugerencias: quedan en el chat */}
        {(eco.modo === 'eco' || !ini?.ia) && vista !== 'detalle' && !lista && <div className={cn(vista === 'esfera' && 'apaisado:hidden')}><Temas enLinea etiqueta="Preguntas para empezar" temas={ofrece} onTocar={(t) => tocar(t)} onTodas={() => guiar('preguntas')} /></div>}
        {/* eco-19 · Con la lista abierta en escritorio, el campo queda centrado bajo la esfera y no de borde a borde */}
        <div className={cn('contents', lista && 'lg:mx-auto lg:flex lg:w-full lg:max-w-3xl lg:flex-col lg:gap-2')}>
          <Redactar eco={eco} ia={ini?.ia ?? null} suave={vista === 'detalle' || lista || (vista === 'chat' && !!resp?.propuesta && !ultimo?.hecho)} onMandar={mandar}
            onOido={(f) => { oido.current = f; if (f === 'escucha') escuchar(); else if (f === 'entiende') pensar(); else reposar(); }} onNivel={(n) => { if (escena.current) escena.current.esfera.nivel = n; }} />
        </div>
      </footer>
    </div>
  );
}
