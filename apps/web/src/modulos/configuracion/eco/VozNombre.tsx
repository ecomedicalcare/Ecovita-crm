import { useEffect, useState } from 'react';
import { ECO_VOZ, PERSONAJES, PERSONALIDADES, VOCES_GRATIS, ajustesVozSchema, fraseDePrueba, type AjustesVozEco, type MotorVoz, type PanelVozEco, type PersonajeEco } from '@ecovita/shared';
import { Acordeon, Alternar, Boton, Campo, Deslizador, TarjetasCifra, toast } from '@/kit';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { Vacio } from '@/components/ecognia/Vacio';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useConsulta } from '@/lib/consulta';
import { callar, probar } from '@/marco/eco/voz';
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
  const [ocupado, setOcupado] = useState(false), [sonando, setSonando] = useState(false), [error, setError] = useState('');
  useEffect(() => callar, []);
  const poner = (x: Partial<AjustesVozEco>) => setA((y) => ({ ...y, ...x }));
  const elegir = (k: PersonajeEco) => { const p = PERSONALIDADES[k]; poner({ personaje: k, nombre: p.nombre || a.nombre, gratis: p.gratis, velocidad: p.velocidad }); };
  const revisado = ajustesVozSchema.shape.nombre.safeParse(a.nombre), eNombre = revisado.success ? null : revisado.error.issues[0]!.message, nombre = revisado.success ? revisado.data : 'Eco';
  const conClave = !!clave || (d.con_clave && !quitar), voz = a.eleven[a.personaje];

  const escuchar = async (x: AjustesVozEco = a) => {
    if (x.motor === 'elevenlabs' && (!voz || !conClave)) return toast('error', conClave ? 'Elige una voz de ElevenLabs para oírla.' : 'Pega la clave de ElevenLabs para oírla.');
    setSonando(true);
    try {
      if (!(await probar({ ...x, nombre }, () => api.probarVoz({ clave, voz: voz!.id, modelo: x.modelo, nombre }))))
        toast('error', x.motor === 'equipo' ? 'Este equipo no tiene una voz en español instalada.' : 'Este equipo no pudo hacer esa voz. Prueba con otra.');
    } catch (e) { toast('error', (e as Error).message); } finally { setSonando(false); }
  };
  const guardar = async () => {
    if (eNombre) return document.getElementById('eco-nombre')?.focus();
    setOcupado(true); setError('');
    try { toast('ok', await api.guardarVoz({ ...a, nombre, clave, quitar_clave: quitar })); setClave(''); setQuitar(false); } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  };

  return (
    <form className="flex flex-col gap-6" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      <Card className="flex-row flex-wrap items-center gap-4 p-6 max-sm:p-4">
        <span aria-hidden="true" className="eco-orbe block size-12 flex-none" />
        <div className="min-w-0 flex-1 basis-48" aria-live="polite">
          <p className="m-0 text-lg leading-tight font-semibold break-words">{nombre}</p>
          <p className={APAGADO}>{fraseDePrueba(nombre)}</p>
        </div>
        <Boton icono={sonando ? 'x' : 'volume-2'} className="max-sm:w-full pointer-coarse:min-h-12" onClick={() => { if (sonando) { callar(); setSonando(false); } else void escuchar(); }}>{sonando ? 'Parar' : 'Escuchar'}</Boton>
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
          <Alternar className="self-start" etiqueta="Con qué voz habla" valor={a.motor} onCambiar={(v) => { callar(); setSonando(false); poner({ motor: v as MotorVoz }); }}
            opciones={[{ valor: 'elevenlabs', etiqueta: 'ElevenLabs' }, { valor: 'gratis', etiqueta: 'Gratuita' }, { valor: 'equipo', etiqueta: 'Del equipo' }]} />
          <p className={APAGADO}>{MOTIVOS[a.motor]}</p>
        </div>
        {a.motor === 'elevenlabs' && <VozEleven a={a} poner={poner} clave={clave} setClave={(c) => { setClave(c); setQuitar(false); }} conClave={conClave} guardada={d.con_clave && !quitar} onQuitar={() => { setQuitar(true); setClave(''); }} />}
        {a.motor !== 'equipo' && (
          <div className="flex flex-col gap-4">
            {([['kokoro', 'Kokoro'], ['supertonic', 'Supertonic 3']] as const).map(([m, titulo]) => (
              <div key={m} className="flex flex-col gap-2">
                <h4 className="m-0 text-sm font-semibold">{a.motor === 'elevenlabs' ? `Voz de respaldo: ${titulo}` : titulo}</h4>
                <GrupoOpciones etiqueta={`Voces de ${titulo}`} columnas={4}>
                  {VOCES_GRATIS.filter((v) => v.modelo === m).map((v) => <Opcion key={v.id} icono="volume-2" seleccionado={a.gratis === v.id} detalle={m === 'kokoro' ? (v.genero === 'f' ? 'Mujer' : 'Hombre') : undefined}
                    onClick={() => { poner({ gratis: v.id }); void escuchar({ ...a, motor: 'gratis', gratis: v.id }); }}>{v.nombre}</Opcion>)}
                </GrupoOpciones>
              </div>
            ))}
            <p className={APAGADO}>Toca una para elegirla y oírla. Los recorridos ya están grabados con las 13. Las respuestas y las cifras las hace cada computadora: la primera vez baja unos 90 MB con Kokoro o 145 MB con Supertonic 3. En el celular, o si el equipo es lento, eso lo lee la voz del equipo.</p>
          </div>
        )}
        <Deslizador etiqueta="Velocidad" valor={a.velocidad} min={ECO_VOZ.velocidad.min} max={ECO_VOZ.velocidad.max} paso={0.05} formato={(v) => (v === 1 ? 'Normal' : `${Math.round(v * 100)} %`)} onCambiar={(v) => poner({ velocidad: Math.round(v * 100) / 100 })} />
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
      <Formulario key={JSON.stringify(d.ajustes)} d={d} />
    </div>
  );
}
