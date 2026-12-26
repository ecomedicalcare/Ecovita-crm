import { useEffect, useRef, useState } from 'react';
import { COLORES_ESFERA, ECO_ESFERA, NOMBRE_COLOR, ajustesAspectoSchema, esferaDe, type AjustesAspecto, type AjustesEsfera, type EsferaEco as Esfera, type EstiloEsfera, type PanelAspecto, type TamanoEsfera } from '@ecovita/shared';
import { Alternar, Boton, Deslizador, Interruptor, toast } from '@/kit';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { Vacio } from '@/components/ecognia/Vacio';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useConsulta } from '@/lib/consulta';
import { useNombreEco } from '@/marco/eco/identidad';
import { OrbeEco } from '@/marco/eco/OrbeEco';
import type { ModoEsfera } from '@/marco/eco/esfera';
import { ponerTraje } from '@/marco/eco/traje';
import { BarraCambios, textoCambios } from '../BarraCambios';
import * as api from './api';
import { SaludoEco } from './SaludoEco';

/** eco-12 (Carlos, 26-dic-2026) · Configuraciones › Asistente IA › Esfera y saludo: cómo se ve, cuándo saluda y qué cambia cada quien. */
const SECCION = 'm-0 text-base font-semibold', APAGADO = 'm-0 text-sm text-muted-foreground';
const porciento = (v: number) => (v === 1 ? 'Normal' : `${Math.round(v * 100)} %`);
const redondo = (v: number) => Math.round(v * 100) / 100;

/** Lo elegido, en vivo: la pantalla de Eco y su botón sobre claro y sobre oscuro. */
function Muestra({ e }: { e: Esfera }) {
  const caja = useRef<HTMLDivElement>(null), [modo, setModo] = useState<ModoEsfera>('reposo'), [traje, setTraje] = useState('');
  useEffect(() => { if (caja.current) { ponerTraje(caja.current, e); setTraje(JSON.stringify(e)); } }, [e]);
  const boton = <span aria-hidden="true" className="eco-orbe eco-lado-orbe relative block flex-none"><i className="eco-orbe-luz absolute inset-0 animable:animate-eco-orbe" /></span>;
  return (
    <div className="flex flex-col gap-4">
      <div ref={caja} aria-hidden="true" className="grid grid-cols-3 gap-4 max-sm:gap-2">
        <div className="eco-muestra col-span-2 row-span-2 grid min-w-0 grid-cols-1 place-items-center overflow-hidden rounded-md max-sm:col-span-3"><OrbeEco modo={modo} medida="muestra" traje={traje} /></div>
        <div className="eco-muestra-clara grid min-h-24 place-items-center rounded-md border border-border max-sm:col-span-3 max-sm:hidden">{boton}</div>
        <div className="eco-muestra grid min-h-24 place-items-center rounded-md max-sm:hidden">{boton}</div>
      </div>
      <Alternar className="self-start" etiqueta="Cómo ver la muestra" valor={modo} onCambiar={(v) => setModo(v as ModoEsfera)}
        opciones={[{ valor: 'reposo', etiqueta: 'En reposo' }, { valor: 'habla', etiqueta: 'Hablando' }, { valor: 'piensa', etiqueta: 'Buscando' }]} />
    </div>
  );
}

function Formulario({ d }: { d: PanelAspecto }) {
  const nombre = useNombreEco(), [a, setA] = useState<AjustesAspecto>(d.ajustes), [ocupado, setOcupado] = useState(false), [error, setError] = useState('');
  // Lo guardado llega de nuevo al guardar o si lo cambia otra persona: solo entra si aquí no hay nada a medias
  const [base, setBase] = useState(d.ajustes), igual = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y);
  if (!igual(d.ajustes, base)) { if (igual(a, base)) setA(d.ajustes); setBase(d.ajustes); }
  const vestir = (x: Partial<AjustesEsfera>) => setA((y) => ({ ...y, esfera: { ...y.esfera, ...x } })), e = a.esfera;
  const distintas = <T extends object>(x: T, y: T) => (Object.keys(x) as (keyof T)[]).filter((k) => !igual(x[k], y[k])).length;
  const cambios = distintas(e, base.esfera) + distintas(a.saludo, base.saludo) + (a.personal === base.personal ? 0 : 1);
  const texto = JSON.stringify(esferaDe(e, d.personaje)), [vista, setVista] = useState<Esfera>(() => esferaDe(e, d.personaje));
  useEffect(() => setVista(JSON.parse(texto) as Esfera), [texto]);
  const guardar = async () => {
    const r = ajustesAspectoSchema.safeParse(a);
    if (!r.success) return setError(r.error.issues[0]!.message);
    setOcupado(true); setError('');
    try { toast('ok', await api.guardarAspecto(a)); } catch (x) { setError((x as Error).message); } finally { setOcupado(false); }
  };
  return (
    <form className="flex flex-col gap-6" noValidate onSubmit={(x) => { x.preventDefault(); void guardar(); }}>
      <Card className="gap-6 p-6 max-sm:p-4">
        <h3 className={SECCION}>Esfera</h3>
        <Muestra e={vista} />
        <div className="flex flex-col gap-2">
          <h4 className="m-0 text-sm font-semibold">Color</h4>
          <GrupoOpciones etiqueta="Color de la esfera">
            {(['personalidad', ...COLORES_ESFERA] as const).map((c) => {
              const tono = esferaDe({ ...e, color: c }, d.personaje).color;
              return (
                <Opcion key={c} seleccionado={e.color === c} detalle={c === 'personalidad' ? `Ahora, ${NOMBRE_COLOR[tono]}` : undefined} onClick={() => vestir({ color: c })}>
                  <span className="flex items-center gap-2"><span aria-hidden="true" data-eco-color={tono} className="eco-orbe block size-4 flex-none" /><span className="min-w-0">{c === 'personalidad' ? 'El de su personalidad' : NOMBRE_COLOR[c]}</span></span>
                </Opcion>
              );
            })}
          </GrupoOpciones>
        </div>
        <div className="grid grid-cols-2 gap-6 max-md:grid-cols-1">
          <div className="flex min-w-0 flex-col gap-2">
            <h4 className="m-0 text-sm font-semibold">Estilo</h4>
            <Alternar className="self-start" etiqueta="Estilo de la esfera" valor={e.estilo} onCambiar={(v) => vestir({ estilo: v as EstiloEsfera })} opciones={[{ valor: 'red', etiqueta: 'Red' }, { valor: 'ondas', etiqueta: 'Ondas' }, { valor: 'anillos', etiqueta: 'Anillos' }]} />
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <h4 className="m-0 text-sm font-semibold">Tamaño</h4>
            <Alternar className="self-start" etiqueta="Tamaño de la esfera" valor={e.tamano} onCambiar={(v) => vestir({ tamano: v as TamanoEsfera })} opciones={[{ valor: 'chica', etiqueta: 'Chica' }, { valor: 'mediana', etiqueta: 'Mediana' }, { valor: 'grande', etiqueta: 'Grande' }]} />
          </div>
          <Deslizador etiqueta="Brillo" valor={e.brillo} min={ECO_ESFERA.brillo.min} max={ECO_ESFERA.brillo.max} paso={0.05} formato={porciento} onCambiar={(v) => vestir({ brillo: redondo(v) })} />
          <Deslizador etiqueta="Movimiento" valor={e.movimiento} min={ECO_ESFERA.movimiento.min} max={ECO_ESFERA.movimiento.max} paso={0.1} formato={(v) => (v === 0 ? 'Quieta' : porciento(v))} onCambiar={(v) => vestir({ movimiento: redondo(v) })} />
        </div>
        <p className={APAGADO}>En la cabecera siempre es pequeña. En un equipo que pide menos movimiento, se queda quieta.</p>
      </Card>
      <SaludoEco s={a.saludo} nombre={nombre} onCambiar={(x) => setA((y) => ({ ...y, saludo: { ...y.saludo, ...x } }))} />
      <Card className="gap-6 p-6 max-sm:p-4">
        <h3 className={SECCION}>Lo que cambia cada persona</h3>
        <div className="flex flex-col gap-2">
        <div className="pointer-coarse:*:min-h-12"><Interruptor checked={a.personal} onChange={(x) => setA((y) => ({ ...y, personal: x.target.checked }))} etiqueta="Dejar que cada quien ajuste lo suyo" /></div>
        <p className={APAGADO}>{a.personal ? `Al abrir a ${nombre}, cada persona puede silenciar la voz, ocultar el globito y mover la esfera, solo para sí misma.` : 'Todos la ven como la pone la clínica. Lo que alguien ya había cambiado se guarda por si lo vuelves a permitir.'}</p>
        </div>
      </Card>
      {error && <p role="alert" className="m-0 text-sm text-destructive">{error}</p>}
      {cambios > 0 && (
        <BarraCambios texto={textoCambios(cambios)}>
          <Boton variante="ghost" tamano="sm" icono="undo-2" onClick={() => { setA(base); setError(''); }} disabled={ocupado}>Descartar</Boton>
          <Boton type="submit" variante="primary" tamano="sm" icono="save" ocupado={ocupado}>Guardar</Boton>
        </BarraCambios>
      )}
    </form>
  );
}

export function EsferaEco() {
  const { datos: d, error, recargar } = useConsulta(api.CLAVE_ASPECTO, api.panelAspecto);
  if (!d) return error ? <Vacio caso="error" titulo="No se pudo cargar la esfera" detalle={error} onReintentar={recargar} /> : <div className="flex flex-col gap-6" aria-busy="true"><Skeleton className="h-96" /><Skeleton className="h-64" /></div>;
  return <Formulario d={d} />;
}
