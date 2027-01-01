import { useState } from 'react';
import type { AjustesRecepcion, PanelRecepcion } from '@ecovita/shared';
import { Alternar, Boton, BotonEnlace, BotonIcono, CampoArea, Celda, Interruptor, Seleccion, Tabla, TarjetasCifra, abrirMenu, confirmar, toast } from '@/kit';
import { CeldaAcciones, CeldaPrincipal, Fila, Lista } from '@/kit/Lista';
import { Vacio } from '@/components/ecognia/Vacio';
import { Aviso } from '@/components/ecognia/Bloques';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { GraficaRecepcion } from './GraficaRecepcion';
import { hacer, usd, usePaginas } from './comun';
import { ProbarRecepcion } from './ProbarRecepcion';
import { ModalRespuesta, type RespuestaEnEdicion } from './ModalRespuesta';

/** eco-8 · Comunicación › Recepcionista: encenderla, quién llama a los pacientes y lo que contesta. */
function Formulario({ d }: { d: PanelRecepcion }) {
  const [a, setA] = useState<AjustesRecepcion>({ activa: d.activa, saludo: d.saludo, usuario_id: d.usuario_id, ia: d.ia, citas: d.citas });
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState('');
  const sucio = (Object.keys(a) as (keyof AjustesRecepcion)[]).some((k) => a[k] !== d[k]);
  const guardar = async () => {
    setOcupado(true); setError('');
    try { toast('ok', await api.guardarRecepcion(a)); } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Card className="gap-6 p-6 max-sm:p-4">
      <form data-cfg-sucio={sucio ? '' : undefined} className="flex flex-col gap-6" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        <div className="flex flex-col gap-2 pointer-coarse:*:first:min-h-12">
          <Interruptor checked={a.activa} onChange={(e) => setA({ ...a, activa: e.target.checked })} etiqueta="Recepcionista en la página de reservas" />
          <p className="m-0 text-sm text-muted-foreground">Contesta a los pacientes con tus servicios, precios, horario y turnos libres. No da consejos médicos ni enseña datos de nadie. <a className="text-primary underline dark:text-primary-claro underline-offset-4" href="/reservar?ayuda=1" target="_blank" rel="noopener">Ver la página</a></p>
          {!d.reserva_disponible && <Aviso tono="aviso" icono="shield-alert" titulo="Faltan las claves del captcha">Mientras tanto contesta preguntas, pero manda a llamar para reservar.</Aviso>}
        </div>
        <div className="flex flex-col gap-2 pointer-coarse:*:first:min-h-12">
          <Interruptor checked={a.ia} disabled={!d.con_ia && !a.ia} onChange={(e) => setA({ ...a, ia: e.target.checked })} etiqueta="La IA ayuda a entender frases libres" />
          {d.con_ia ? <p className="m-0 text-sm text-muted-foreground">Solo se usa cuando la recepcionista no entiende sola, en la página y en WhatsApp, Instagram o Messenger. La IA interpreta la frase; los precios y las horas salen siempre de Ecognia. Nombres, cédulas, teléfonos y correos salen tapados; lo demás que escriba el paciente, como una dirección o de qué se queja, sí sale hacia el proveedor de la IA. Este mes van {usd(d.gastado)} de {usd(d.tope)}{d.entendidas > 0 && ` y en 30 días entendió ${d.entendidas} ${d.entendidas === 1 ? 'frase' : 'frases'}`}.</p>
            : <Aviso tono="info" titulo="Falta la clave de una IA" accion={<BotonEnlace tamano="sm" href="/configuracion/inteligencia?s=ia">Abrir IA y claves</BotonEnlace>}>Sin ella, la recepcionista entiende solo con sus reglas.</Aviso>}
        </div>
        <div className="flex flex-col gap-2 pointer-coarse:*:first:min-h-12">
          <Interruptor checked={a.citas} onChange={(e) => setA({ ...a, citas: e.target.checked })} etiqueta="Citas dentro del chat" />
          <p className="m-0 text-sm text-muted-foreground">El paciente reserva sin salir de la conversación, en la página, WhatsApp, Instagram o Messenger, y entra en la lista de espera si no hay hora. Por WhatsApp también cambia o cancela su cita, solo desde el mismo teléfono y después de escribir el nombre del paciente. Por Instagram y Messenger la cita queda pendiente hasta que la clínica la confirme. Los datos que escribe para la cita no pasan por la IA.</p>
        </div>
        <CampoArea etiqueta="Saludo" rows={2} maxLength={300} value={a.saludo} onChange={(e) => setA({ ...a, saludo: e.target.value })} ayuda="Opcional. Si lo dejas vacío, saluda con el texto predeterminado." />
        <Seleccion etiqueta="Quién llama a los pacientes" valor={String(a.usuario_id)} onCambiar={(v) => setA({ ...a, usuario_id: Number(v) })}
          ayuda="Cuando un paciente pide que lo llamen, a esta persona le llega una tarea."
          opciones={[{ valor: '0', etiqueta: 'Nadie: que el paciente llame' }, ...d.usuarios.map((u) => ({ valor: String(u.id), etiqueta: u.nombre }))]} />
        {error && <Aviso tono="peligro" icono="circle-alert" titulo="No se guardó">{error}</Aviso>}
        <div className="flex flex-wrap gap-2 max-sm:*:w-full pointer-coarse:*:min-h-12">
          <Boton type="submit" variante="primary" ocupado={ocupado}>Guardar</Boton>
          {d.activa && <BotonEnlace icono="external-link" href="/reservar?ayuda=1" target="_blank" rel="noopener noreferrer" title="Abre la página de reservas con la recepcionista, como la ve un paciente">Ver como paciente</BotonEnlace>}
        </div>
      </form>
    </Card>
  );
}

function SinRespuesta({ d, contestar }: { d: PanelRecepcion; contestar: (r: RespuestaEnEdicion) => void }) {
  const { filas, pie } = usePaginas(d.pendientes);
  if (!d.pendientes.length) return <Vacio icono="circle-check" titulo="No hay preguntas sin respuesta" detalle="Cuando un paciente pregunte algo que no sabe, aparece aquí." />;
  return (
    <Tabla etiqueta="Preguntas sin respuesta" cols="minmax(12rem,2fr) 6rem 11rem" cabeceras={['Pregunta', 'Veces']} paginacion={pie}>
      {filas.map((p) => (
        <Fila key={p.clave}>
          <CeldaPrincipal nombre={p.pregunta} />
          <Celda etiqueta="Veces" num>{p.veces}</Celda>
          <CeldaAcciones>
            <Boton tamano="sm" variante="soft" aria-label={`Contestar «${p.pregunta}»`} onClick={() => contestar({ id: 0, clave: p.clave, pregunta: p.pregunta, respuesta: '' })}>Contestar</Boton>
            <BotonIcono icono="ellipsis-vertical" etiqueta={`Más acciones de «${p.pregunta}»`} onClick={(e) => abrirMenu(e.currentTarget, [{ ico: 'circle-x', txt: 'Descartar', fn: () => void hacer(api.descartarRecepcion(p.clave)) }])} />
          </CeldaAcciones>
        </Fila>
      ))}
    </Tabla>
  );
}

function Respuestas({ d, editar }: { d: PanelRecepcion; editar: (r: RespuestaEnEdicion) => void }) {
  const { filas, pie } = usePaginas(d.respuestas);
  const quitar = async (id: number, p: string) => {
    if ((await confirmar({ title: '¿Quitar esta respuesta?', text: `La recepcionista deja de contestar «${p}» con tus palabras.`, confirmButtonText: 'Quitar' })).isConfirmed) await hacer(api.quitarRespuesta(id));
  };
  if (!d.respuestas.length) return <Vacio icono="message-circle" titulo="Todavía no has escrito respuestas" detalle="Úsalas para lo que tus pacientes preguntan siempre: parqueo, formas de pago, a qué piso subir." />;
  return (
    <Tabla etiqueta="Tus respuestas" cols="minmax(10rem,1fr) minmax(12rem,2fr) 9rem" cabeceras={['Pregunta', 'Respuesta']} paginacion={pie}>
      {filas.map((r) => (
        <Fila key={r.id}>
          <CeldaPrincipal nombre={r.pregunta} />
          <Celda etiqueta="Respuesta">{r.respuesta}</Celda>
          <CeldaAcciones>
            <Boton tamano="sm" aria-label={`Editar «${r.pregunta}»`} onClick={() => editar({ ...r, clave: '' })}>Editar</Boton>
            <BotonIcono icono="ellipsis-vertical" etiqueta={`Más acciones de «${r.pregunta}»`} onClick={(e) => abrirMenu(e.currentTarget, [{ ico: 'trash-2', txt: 'Quitar', fn: () => void quitar(r.id, r.pregunta) }])} />
          </CeldaAcciones>
        </Fila>
      ))}
    </Tabla>
  );
}

export function Recepcionista() {
  const { datos: d, error, recargar } = useConsulta(api.CLAVE_RECEPCION, api.panelRecepcion);
  const [ver, setVer] = useState('pendientes'), [edita, setEdita] = useState<RespuestaEnEdicion | null>(null);
  if (!d) return error ? <Vacio caso="error" titulo="No se pudo cargar la recepcionista" detalle={error} onReintentar={recargar} /> : <div className="flex flex-col gap-6" aria-busy="true"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>;
  const r = d.resumen;
  return (
    <div className="flex flex-col gap-6">
      <TarjetasCifra etiqueta="La recepcionista en 30 días" className="max-lg:grid max-lg:grid-cols-2 xxs:grid-cols-1" cifras={[
        { icono: 'message-circle', etiqueta: 'Preguntas de pacientes', valor: r.preguntas }, { icono: 'calendar-check', etiqueta: 'Citas reservadas', valor: r.reservas },
        { icono: 'phone', etiqueta: 'Pidieron una llamada', valor: r.mensajes }, { icono: 'siren', etiqueta: 'Avisos de emergencia', valor: r.emergencias }]} />
      <GraficaRecepcion serie={d.serie} />
      <Formulario d={d} />
      <ProbarRecepcion conIa={d.con_ia} encendida={d.ia} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Alternar etiqueta="Qué ver" valor={ver} onCambiar={setVer} opciones={[{ valor: 'pendientes', etiqueta: 'Sin respuesta' }, { valor: 'respuestas', etiqueta: 'Tus respuestas' }]} />
        <Boton className="max-sm:w-full pointer-coarse:min-h-12" onClick={() => setEdita({ id: 0, clave: '', pregunta: '', respuesta: '' })}>Nueva respuesta</Boton>
      </div>
      <Lista etiqueta="Lo que contesta la recepcionista">{ver === 'pendientes' ? <SinRespuesta d={d} contestar={setEdita} /> : <Respuestas d={d} editar={setEdita} />}</Lista>
      <p className="m-0 text-xs text-muted-foreground">De lo que no supo contestar guarda la pregunta 90 días, sin nombres, cédulas ni teléfonos.</p>
      {edita && <ModalRespuesta r={edita} onCerrar={() => setEdita(null)} />}
    </div>
  );
}
