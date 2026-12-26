import { useState } from 'react';
import { ECO_GLOBO, NOMBRE_PUBLICO, estadoMensaje, type AjustesGlobo, type EstadoMensaje, type MensajeGlobo, type ModoGlobo, type PanelGlobo } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, Celda, Deslizador, Interruptor, Tabla, abrirMenu, confirmar, toast } from '@/kit';
import { CeldaAcciones, CeldaPrincipal, Fila, Lista } from '@/kit/Lista';
import { Aviso } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { invalidar, useConsulta } from '@/lib/consulta';
import { ajustar } from '@/marco/eco/api';
import { useNombreEco } from '@/marco/eco/identidad';
import { BarraCambios, textoCambios } from '../BarraCambios';
import * as api from './api';
import { hacer, usePaginas } from './comun';
import { MENSAJE_NUEVO, ModalMensaje } from './ModalMensaje';
import { UbicacionEco } from './UbicacionEco';

/** eco-10 (Carlos, 26-dic-2026) · Configuraciones › Asistente IA › Globito: dónde vive Eco, cuándo habla y los mensajes de la clínica. */
const SECCION = 'm-0 text-base font-semibold', APAGADO = 'm-0 text-sm text-muted-foreground';
const MODOS: Record<ModoGlobo, string> = {
  emergente: 'Sale un momento, se va y vuelve con otro mensaje.',
  siempre: 'Se queda en pantalla y va cambiando de mensaje.',
  apagado: 'No dice nada por su cuenta. Los avisos del día siguen saliendo.',
};
const ESTADO: Record<EstadoMensaje, [string, 'ok' | 'info' | 'neutro']> = { sale: ['Activo', 'ok'], programado: ['Programado', 'info'], terminado: ['Terminó', 'neutro'], apagado: ['Apagado', 'neutro'] };
const tiempo = (s: number) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`);
const dia = (v: string) => new Date(`${v}T00:00:00`).toLocaleDateString('es-DO', { day: 'numeric', month: 'short', year: 'numeric' });
const cuando = (m: MensajeGlobo) => (m.desde && m.desde === m.hasta ? `Solo el ${dia(m.desde)}` : m.desde && m.hasta ? `${dia(m.desde)} al ${dia(m.hasta)}` : m.desde ? `Desde el ${dia(m.desde)}` : m.hasta ? `Hasta el ${dia(m.hasta)}` : 'Siempre');

function Formulario({ d, nombre }: { d: PanelGlobo; nombre: string }) {
  const [a, setA] = useState<AjustesGlobo>(d.ajustes), [ocupado, setOcupado] = useState(false), [error, setError] = useState('');
  // Lo guardado llega de nuevo al guardar o si lo cambia otra persona: solo entra si aquí no hay nada a medias
  const [base, setBase] = useState(d.ajustes), igual = (x: AjustesGlobo, y: AjustesGlobo) => JSON.stringify(x) === JSON.stringify(y);
  if (!igual(d.ajustes, base)) { if (igual(a, base)) setA(d.ajustes); setBase(d.ajustes); }
  const poner = (x: Partial<AjustesGlobo>) => setA((y) => ({ ...y, ...x }));
  const cambios = (Object.keys(a) as (keyof AjustesGlobo)[]).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(base[k])).length;
  const guardar = async () => {
    setOcupado(true); setError('');
    try { toast('ok', await api.guardarGlobo(a)); } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  };
  const encender = async () => {
    try { await ajustar(true); invalidar('/api/eco/'); toast('ok', `Encendiste los avisos de ${nombre}.`); } catch (e) { toast('error', (e as Error).message); }
  };
  return (
    <form className="flex flex-col gap-6" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      <Card className="gap-6 p-6 max-sm:p-4">
        <div className="flex flex-col gap-2">
          <h3 className={SECCION}>Dónde se ve</h3>
          <p className={APAGADO}>El globito sale junto a la esfera. Donde no se vea, {nombre} sigue en el menú de tu cuenta y en Ctrl+K. En el celular, la cabecera solo tiene sitio en Inicio, Agenda, Pacientes y Apps; acostado, sigue lo de Celular.</p>
        </div>
        <UbicacionEco a={a} onCambiar={(sitio) => poner({ sitio })} />
      </Card>
      <Card className="gap-6 p-6 max-sm:p-4">
        <div className="flex flex-col gap-2">
          <h3 className={SECCION}>Cuándo habla</h3>
          <Alternar className="self-start" etiqueta="Cuándo habla el globito" valor={a.modo} onCambiar={(v) => poner({ modo: v as ModoGlobo })}
            opciones={[{ valor: 'emergente', etiqueta: 'A ratos' }, { valor: 'siempre', etiqueta: 'Siempre' }, { valor: 'apagado', etiqueta: 'Nunca' }]} />
          <p className={APAGADO}>{MODOS[a.modo]}</p>
        </div>
        {a.modo !== 'apagado' && (
          <>
            <Deslizador etiqueta={a.modo === 'siempre' ? 'Cambia de mensaje cada' : 'Descanso entre mensajes'} valor={a.cada} min={ECO_GLOBO.cada.min} max={ECO_GLOBO.cada.max} paso={1} formato={tiempo} onCambiar={(v) => poner({ cada: Math.round(v) })} />
            <div className="flex flex-col gap-2 pointer-coarse:*:min-h-12">
              <Interruptor checked={a.guia} onChange={(e) => poner({ guia: e.target.checked })} etiqueta="Preguntas que sabe contestar y recorridos" />
              <Interruptor checked={a.pendientes} onChange={(e) => poner({ pendientes: e.target.checked })} etiqueta="Lo que a cada quien le queda por atender" />
            </div>
            <p className={APAGADO}>Cada persona ve solo lo de sus permisos, sin dinero ni nombres de pacientes. Se calla mientras alguien escribe o tiene una ventana abierta, y la X lo calla 15 minutos. Quien apagó los avisos de {nombre} no ve el globito ni los mensajes de la clínica.</p>
            {d.misAvisos && d.oculto && <Aviso icono="bell-off">Ocultaste el globito para ti, así que no lo verás. Lo vuelves a mostrar en los ajustes de {nombre}, al abrirlo.</Aviso>}
            {!d.misAvisos && (
              <Aviso icono="bell-off" accion={<Boton tamano="sm" className="pointer-coarse:min-h-12" onClick={() => void encender()}>Encender mis avisos</Boton>}>Tienes apagados los avisos de {nombre}, así que tú no verás el globito.</Aviso>
            )}
          </>
        )}
      </Card>
      {error && <p role="alert" className="m-0 text-sm text-destructive">{error}</p>}
      {cambios > 0 && (
        <BarraCambios texto={textoCambios(cambios)}>
          <Boton variante="ghost" tamano="sm" icono="undo-2" onClick={() => setA(base)} disabled={ocupado}>Descartar</Boton>
          <Boton type="submit" variante="primary" tamano="sm" icono="save" ocupado={ocupado}>Guardar</Boton>
        </BarraCambios>
      )}
    </form>
  );
}

function Mensajes({ l, editar }: { l: MensajeGlobo[]; editar: (m: MensajeGlobo) => void }) {
  const { filas, pie } = usePaginas(l), hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santo_Domingo' }).format(new Date());
  const quitar = async (m: MensajeGlobo) => {
    if ((await confirmar({ title: '¿Quitar este mensaje?', text: `«${m.texto}» deja de salir en el globito.`, confirmButtonText: 'Quitar' })).isConfirmed) await hacer(api.quitarMensaje(m.id));
  };
  if (!l.length) return <Vacio icono="message-circle" titulo="Todavía no has escrito mensajes" detalle="Úsalos para lo que todos deben saber: un cambio de horario, una reunión, una campaña." />;
  return (
    <Tabla etiqueta="Mensajes de la clínica" cols="minmax(12rem,2.2fr) minmax(8rem,1fr) minmax(9rem,1.1fr) 7rem 9rem" cabeceras={['Mensaje', 'Quién lo ve', 'Cuándo', 'Estado']} paginacion={pie}>
      {filas.map((m) => {
        const [txt, tono] = ESTADO[estadoMensaje(m, hoy)];
        return (
          <Fila key={m.id}>
            <CeldaPrincipal nombre={m.texto} />
            <Celda etiqueta="Quién lo ve">{m.publico.length ? m.publico.map((p) => NOMBRE_PUBLICO[p]).join(', ') : 'Todos'}</Celda>
            <Celda etiqueta="Cuándo">{cuando(m)}</Celda>
            <Celda etiqueta="Estado"><Insignia tono={tono}>{txt}</Insignia></Celda>
            <CeldaAcciones>
              <Boton tamano="sm" aria-label={`Editar «${m.texto}»`} onClick={() => editar(m)}>Editar</Boton>
              <BotonIcono icono="ellipsis-vertical" etiqueta={`Más acciones de «${m.texto}»`} onClick={(e) => abrirMenu(e.currentTarget, [
                { ico: m.activo ? 'bell-off' : 'bell', txt: m.activo ? 'Apagar' : 'Encender', fn: () => void hacer(api.guardarMensaje({ ...m, activo: !m.activo })) },
                { ico: 'trash-2', txt: 'Quitar', fn: () => void quitar(m) }])} />
            </CeldaAcciones>
          </Fila>
        );
      })}
    </Tabla>
  );
}

export function Globito() {
  const nombre = useNombreEco(), { datos: d, error, recargar } = useConsulta(api.CLAVE_GLOBO, api.panelGlobo), [edita, setEdita] = useState<MensajeGlobo | null>(null);
  if (!d) return error ? <Vacio caso="error" titulo="No se pudo cargar el globito" detalle={error} onReintentar={recargar} /> : <div className="flex flex-col gap-6" aria-busy="true"><Skeleton className="h-64" /><Skeleton className="h-64" /></div>;
  return (
    <div className="flex flex-col gap-6">
      <Formulario d={d} nombre={nombre} />
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className={SECCION}>Mensajes de la clínica</h3>
          <Boton icono="plus" className="max-sm:w-full pointer-coarse:min-h-12" onClick={() => setEdita(MENSAJE_NUEVO)}>Nuevo mensaje</Boton>
        </div>
        <Lista etiqueta="Mensajes de la clínica"><Mensajes l={d.mensajes} editar={setEdita} /></Lista>
      </div>
      {edita && <ModalMensaje m={edita} nombre={nombre} onCerrar={() => setEdita(null)} />}
    </div>
  );
}
