import { useEffect, useRef, useState } from 'react';
import { ECO_VOZ, PERSONAJES, PERSONALIDADES, VOCES_GRATIS, ajustesVozSchema, fraseDePrueba, type AjustesVozEco, type MotorVoz, type PanelVozEco, type PersonajeEco } from '@ecovita/shared';
import { Acordeon, Alternar, Boton, Campo, Deslizador, Interruptor, TarjetasCifra, toast } from '@/kit';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { Vacio } from '@/components/ecognia/Vacio';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useConsulta } from '@/lib/consulta';
import { callar, probar } from '@/marco/eco/voz';
import { IconoEco } from '@/marco/eco/IconoEco';
import * as api from './api';
import { Pronunciacion } from './Pronunciacion';
import { VozEleven } from './VozEleven';

/** eco-9 (Carlos, 26-dic-2026) · Configuraciones › Asistente IA › Voz y nombre: cómo se llama Eco, con qué voz habla y cómo dice las siglas. */
const SECCION = 'm-0 text-base font-semibold';
const APAGADO = 'm-0 text-sm text-muted-foreground';
const MOTIVOS: Record<MotorVoz, string> = {
  elevenlabs: 'La más natural y de pago. Lo que no puede leer, lo dice la voz gratuita.',
  gratis: 'Sin costo. El texto no sale de cada equipo.',
  equipo: 'La que ya trae cada computadora o celular, así que cambia de un equipo a otro.',
};

function Formulario({ d }: { d: PanelVozEco }) {
  const [a, setA] = useState<AjustesVozEco>(d.ajustes), [clave, setClave] = useState(''), [quitar, setQuitar] = useState(false);
  const [ocupado, setOcupado] = useState(false), [sonando, setSonando] = useState(false), [preparando, setPreparando] = useState(false), [error, setError] = useState('');
  // Lo guardado llega de nuevo al guardar o si lo cambia otra persona: solo entra si aquí no hay nada a medias
  const [base, setBase] = useState(d.ajustes), igual = (x: AjustesVozEco, y: AjustesVozEco) => JSON.stringify(x) === JSON.stringify(y);
  if (!igual(d.ajustes, base)) { if (igual(a, base)) setA(d.ajustes); setBase(d.ajustes); }
  /** Solo la última voz tocada apaga «Parar» o enseña su error. */
  const turno = useRef(0);
  const parar = () => { turno.current++; callar(); setSonando(false); setPreparando(false); };
  useEffect(() => callar, []);
  const poner = (x: Partial<AjustesVozEco>) => setA((y) => ({ ...y, ...x }));
  const elegir = (k: PersonajeEco) => { const p = PERSONALIDADES[k]; poner({ personaje: k, nombre: p.nombre || a.nombre, gratis: p.gratis, velocidad: p.velocidad }); };
  const revisado = ajustesVozSchema.shape.nombre.safeParse(a.nombre), eNombre = revisado.success ? null : revisado.error.issues[0]!.message, nombre = revisado.success ? revisado.data : 'Eco';
  const conClave = !!clave || (d.con_clave && !quitar), voz = a.eleven[a.personaje];

  const escuchar = async (x: AjustesVozEco = a) => {
    if (x.motor === 'elevenlabs' && (!voz || !conClave)) return toast('error', conClave ? 'Elige una voz de ElevenLabs para oírla.' : 'Pega la clave de ElevenLabs para oírla.');
    const mio = ++turno.current, vale = () => mio === turno.current;
    setSonando(true); setPreparando(false);
    try {
      if (!(await probar({ ...x, nombre }, () => api.probarVoz({ clave, voz: voz!.id, modelo: x.modelo, nombre }), (si) => { if (vale()) setPreparando(si); })) && vale())
        toast('error', x.motor === 'equipo' ? 'Este equipo no tiene una voz en español instalada.' : 'Este equipo no pudo hacer esa voz. Prueba con otra.');
    } catch (e) { if (vale()) toast('error', (e as Error).message); } finally { if (vale()) { setSonando(false); setPreparando(false); } }
  };
  const guardar = async () => {
    if (eNombre) return document.getElementById('eco-nombre')?.focus();
    // Una fila vacía no cuenta; una a medias se dice cuál es y se lleva a ella
    const pronunciacion = a.pronunciacion.filter((p) => p.escrito.trim() || p.dicho.trim()), coja = pronunciacion.findIndex((p) => !p.escrito.trim() || !p.dicho.trim());
    if (coja >= 0) {
      const p = pronunciacion[coja]!;
      poner({ pronunciacion });
      setError(p.escrito.trim() ? `En las siglas, falta cómo se dice «${p.escrito.trim()}».` : `En las siglas, falta cuál se dice «${p.dicho.trim()}».`);
      return void setTimeout(() => { const c = document.getElementById(`sigla-${p.escrito.trim() ? 'dicho' : 'escrito'}-${coja}`), caja = c?.closest('details'); if (caja) caja.open = true; c?.focus(); });
    }
    const enviado = { ...a, nombre, pronunciacion };
    setOcupado(true); setError('');
    try { toast('ok', await api.guardarVoz({ ...enviado, clave, quitar_clave: quitar })); setA(enviado); setClave(''); setQuitar(false); } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  };

  return (
    <form className="flex flex-col gap-6" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      <Card className="flex-row flex-wrap items-center gap-4 p-6 max-sm:p-4">
        <IconoEco className="relative size-12 flex-none" />
        <div className="min-w-0 flex-1 basis-48">
          <p className="m-0 text-lg leading-tight font-semibold break-words">{nombre}</p>
          <p className={APAGADO}>{preparando ? 'Preparando la voz. La primera vez tarda un poco más.' : fraseDePrueba(nombre)}</p>
        </div>
        <Boton icono={sonando ? 'x' : 'volume-2'} className="max-sm:w-full pointer-coarse:min-h-12" onClick={() => { if (sonando) parar(); else void escuchar(); }}>{sonando ? 'Parar' : 'Escuchar'}</Boton>
      </Card>

      <Card className="gap-6 p-6 max-sm:p-4">
        <div className="flex flex-col gap-2">
          <h3 className={SECCION}>Personalidad</h3>
          <p className={APAGADO}>Pone su nombre, su voz y su ritmo. Después puedes cambiar cada cosa.</p>
          <GrupoOpciones etiqueta="Personalidad">
            {PERSONAJES.map((k) => <Opcion key={k} seleccionado={a.personaje === k} detalle={PERSONALIDADES[k].tono} onClick={() => elegir(k)}>{PERSONALIDADES[k].nombre || 'Propia'}</Opcion>)}
          </GrupoOpciones>
        </div>
        <Campo id="eco-nombre" etiqueta="Nombre" value={a.nombre} maxLength={ECO_VOZ.nombre} autoComplete="off" error={eNombre} ayuda="Así se presenta y así sale en todo Ecognia." onChange={(e) => poner({ nombre: e.target.value })} />
      </Card>

      <Card className="gap-6 p-6 max-sm:p-4">
        <div className="flex flex-col gap-2">
          <h3 className={SECCION}>Voz</h3>
          <Alternar className="self-start" etiqueta="Con qué voz habla" valor={a.motor} onCambiar={(v) => { parar(); poner({ motor: v as MotorVoz }); }}
            opciones={[{ valor: 'elevenlabs', etiqueta: 'ElevenLabs' }, { valor: 'gratis', etiqueta: 'Gratuita' }, { valor: 'equipo', etiqueta: 'Del equipo' }]} />
          <p className={APAGADO}>{MOTIVOS[a.motor]}</p>
        </div>
        {a.motor === 'elevenlabs' && <VozEleven a={a} poner={poner} clave={clave} setClave={(c) => { setClave(c); setQuitar(false); }} conClave={conClave} guardada={d.con_clave && !quitar} quitada={d.con_clave && quitar} onQuitar={(si) => { setQuitar(si); setClave(''); }} />}
        {a.motor !== 'equipo' && (
          <div className="flex flex-col gap-6">
            {([['kokoro', 'Kokoro'], ['supertonic', 'Supertonic 3']] as const).map(([m, titulo]) => (
              <div key={m} className="flex flex-col gap-2">
                <h4 className="m-0 text-sm font-semibold">{a.motor === 'elevenlabs' ? `Voz de respaldo: ${titulo}` : titulo}</h4>
                <GrupoOpciones etiqueta={`Voces de ${titulo}`} columnas={4}>
                  {VOCES_GRATIS.filter((v) => v.modelo === m).map((v) => <Opcion key={v.id} icono="volume-2" seleccionado={a.gratis === v.id} detalle={m === 'kokoro' ? (v.genero === 'f' ? 'Mujer' : 'Hombre') : undefined}
                    onClick={() => { poner({ gratis: v.id }); void escuchar({ ...a, motor: 'gratis', gratis: v.id }); }}>{v.nombre}</Opcion>)}
                </GrupoOpciones>
              </div>
            ))}
            <p className={APAGADO}>Toca una para elegirla y oírla. Los recorridos suenan con ella en todos los equipos. Las respuestas, solo en computadoras (la primera vez se descarga la voz); en el celular las lee la voz del equipo.</p>
          </div>
        )}
        <Deslizador etiqueta="Velocidad" valor={a.velocidad} min={ECO_VOZ.velocidad.min} max={ECO_VOZ.velocidad.max} paso={0.05} formato={(v) => (v === 1 ? 'Normal' : `${Math.round(v * 100)} %`)} onCambiar={(v) => poner({ velocidad: Math.round(v * 100) / 100 })} />
      </Card>

      <Card className="gap-2 p-6 max-sm:p-4">
        <h3 className={SECCION}>Hablarle por voz</h3>
        <div className="pointer-coarse:*:min-h-12"><Interruptor checked={a.oido} onChange={(e) => poner({ oido: e.target.checked })} etiqueta="Mostrar el micrófono" /></div>
        <p className={APAGADO}>Sin costo. Cada equipo entiende la voz por sí mismo: lo que se dice no se graba ni sale de él. La primera vez descarga 77 MB.</p>
      </Card>

      <Acordeon secciones={[{ id: 'siglas', icono: 'volume-2', titulo: 'Cómo dice las siglas', contenido: <Pronunciacion lista={a.pronunciacion} onCambiar={(pronunciacion) => poner({ pronunciacion })} /> }]} />
      {error && <p role="alert" className="m-0 text-sm text-destructive">{error}</p>}
      <Boton type="submit" variante="primary" className="self-start max-sm:w-full pointer-coarse:min-h-12" ocupado={ocupado}>Guardar</Boton>
    </form>
  );
}

export function VozNombre() {
  const { datos: d, error, recargar } = useConsulta(api.CLAVE_VOZ, api.panelVoz);
  if (!d) return error ? <Vacio caso="error" titulo="No se pudo cargar la voz" detalle={error} onReintentar={recargar} /> : <div className="flex flex-col gap-6" aria-busy="true"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>;
  const { letras, repetidas } = d.uso, n = (x: number) => x.toLocaleString('es-DO');
  return (
    <div className="flex flex-col gap-6">
      {d.ajustes.motor === 'elevenlabs' && <TarjetasCifra etiqueta="ElevenLabs este mes" className="max-lg:grid max-lg:grid-cols-2 xxs:grid-cols-1" cifras={[
        { icono: 'type', etiqueta: 'Letras leídas este mes', valor: n(letras) }, { icono: 'gauge', etiqueta: 'Quedan del tope', valor: n(Math.max(0, d.ajustes.tope - letras)) },
        { icono: 'rotate-ccw', etiqueta: 'Lecturas repetidas sin gastar', valor: n(repetidas) }]} />}
      <Formulario d={d} />
    </div>
  );
}
