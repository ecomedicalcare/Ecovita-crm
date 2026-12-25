import { useState, type ReactNode } from 'react';
import { CONDICIONES_FAMILIARES, HABITOS, resumenAlergias, tienePermiso, type AlergiaHc, type ConsultaConsultorio, type ConsultaHistoria } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { Alternar, Boton, BotonEnlace, BotonIcono, Icono, LineaTiempo, Modal, Tarjeta, corta, toast } from '@/kit';
import { Aviso, SeccionPanel } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import { enCrm, enviar } from '../../historia/api';
import { ModalAlergia } from '../../historia/expediente/TabAlergias';
import { rutaExp } from '../../historia/rutas';
import { errorDe, fechaLarga, paTxt, sevI } from '../../historia/util';
import { Lectura } from './Lectura';

/** Los dos lados de la consulta: la ficha del paciente (izquierda) y su historial (derecha). */
interface P { d: ConsultaConsultorio; recargar: () => unknown }
const Lineas = ({ children }: { children: ReactNode }) => <ul className="m-0 grid list-none gap-2 p-0 text-sm">{children}</ul>;
const Nada = ({ children }: { children: ReactNode }) => <p className="m-0 text-sm text-muted-foreground">{children}</p>;
const ENLACE = 'text-sm font-semibold text-primary-texto underline-offset-4 hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-12 pointer-coarse:items-center';
/** Va en la cabecera de su sección: el margen negativo da los 48 px al dedo sin que la cabecera crezca. */
const EDITAR = `${ENLACE} pointer-coarse:-my-4 pointer-coarse:min-w-12 pointer-coarse:justify-end`;

function antecedentes({ antecedentes: a, familiares: f }: ConsultaConsultorio['expediente']): string[] {
  const t = (k: string, titulo: string) => (String(a?.[k] ?? '').trim() ? [`${titulo}: ${String(a![k]).trim()}`] : []);
  const familia = Object.entries(CONDICIONES_FAMILIARES).filter(([k]) => f?.[k] === true).map(([k, [l]]) => (f?.parentescos?.[k] ? `${l} (${f.parentescos[k]})` : l));
  const habitos = Object.entries(HABITOS).filter(([k]) => a?.[k] === true).map(([, [l]]) => l);
  return [...t('otras_enfermedades', 'Otras enfermedades'), ...t('cirugias_previas', 'Cirugías'), ...t('hospitalizaciones', 'Hospitalizaciones'), ...t('traumaticos', 'Traumáticos'),
    ...t('transfusiones', 'Transfusiones'), ...(habitos.length ? [`Hábitos: ${habitos.join(', ')}`] : []), ...(familia.length ? [`Familia: ${familia.join(', ')}`] : [])];
}

function Alergias({ d, recargar }: P) {
  const { hc, alergias, puede } = d.expediente;
  const [modal, setModal] = useState<AlergiaHc | 'nueva' | null>(null);
  const niega = hc.no_aplica.includes('alergias');
  const negar = async () => {
    try { await enviar('no_aplica', { hc_id: hc.id, seccion: 'alergias', valor: 1 }); toast('ok', 'Registrado: niega alergias.'); await recargar(); } catch (e) { toast('error', errorDe(e)); }
  };
  const agregar = puede.editar && <Boton tamano="sm" icono="plus" className="pointer-coarse:min-h-12" onClick={() => setModal('nueva')}>Agregar alergia</Boton>;
  return (
    <>
      {alergias.length ? (
        <Aviso tono="peligro" icono="shield-alert" titulo="Alergias">
          <div className="grid gap-2"><Lineas>{alergias.map((a) => (
            <li key={a.id} className="flex items-start gap-2">
              <span className="min-w-0 flex-1 break-words"><b>{a.agente}</b><br /><span className="text-xs">{[sevI(a.severidad).l, a.reaccion].filter(Boolean).join(' · ')}</span></span>
              {puede.editar && <BotonIcono icono="pencil" etiqueta={`Editar la alergia a ${a.agente}`} onClick={() => setModal(a)} />}
            </li>))}
          </Lineas>
          {agregar && <div>{agregar}</div>}</div>
        </Aviso>
      ) : (
        <Aviso tono={niega ? 'ok' : 'aviso'} icono={niega ? 'shield-check' : 'shield-question'} titulo={niega ? 'Niega alergias' : 'Alergias sin registrar'}>
          <div className="grid gap-2">
            {niega ? 'El paciente dijo que no conoce alergias.' : 'Pregúntale al paciente antes de recetar.'}
            {puede.editar && <div className="flex flex-wrap gap-2">{!niega && <Boton tamano="sm" className="pointer-coarse:min-h-12" onClick={() => void negar()}>Niega alergias</Boton>}{agregar}</div>}
          </div>
        </Aviso>
      )}
      <ModalAlergia a={modal} hcId={hc.id} hoy={d.op.hoy} onCerrar={() => { setModal(null); void recargar(); }} />
    </>
  );
}

function DatosFicha({ d, recargar }: P) {
  const e = d.expediente, activa = e.tratamientos.filter((t) => t.activo), ant = antecedentes(e);
  const editar = (tab: string, txt: string) => e.puede.editar && <a className={EDITAR} href={rutaExp(e.hc.id, { tab })} target="_blank" rel="noopener" aria-label={`Editar ${txt}, en otra pestaña`}>Editar</a>;
  return (
    <div className="grid gap-6">
      <Alergias d={d} recargar={recargar} />
      <SeccionPanel className="gap-4" titulo="Condiciones crónicas" icono="heart-pulse" extra={e.hc.tipo_sangre && e.hc.tipo_sangre !== 'Desconocido' && <Insignia>Sangre {e.hc.tipo_sangre}</Insignia>}>
        {e.cronicas.length ? <Lineas>{e.cronicas.map((x) => <li key={x}>{x}</li>)}</Lineas> : <Nada>Ninguna registrada.</Nada>}
      </SeccionPanel>
      <SeccionPanel className="gap-4" titulo="Medicación activa" icono="pill" extra={editar('medicacion', 'la medicación')}>
        {activa.length ? <Lineas>{activa.map((m) => <li key={m.id}><b className="font-semibold">{m.medicamento}</b><br /><span className="text-xs text-muted-foreground">{[m.dosis, m.frecuencia].filter(Boolean).join(' · ')}</span></li>)}</Lineas> : <Nada>Ninguna registrada.</Nada>}
      </SeccionPanel>
      <SeccionPanel className="gap-4" titulo="Antecedentes" icono="history" extra={editar('antecedentes', 'los antecedentes')}>
        {ant.length ? <Lineas>{ant.map((x) => <li key={x} className="break-words">{x}</li>)}</Lineas> : <Nada>Sin registrar.</Nada>}
      </SeccionPanel>
      <SeccionPanel className="gap-4" titulo="Notas clínicas" icono="sticky-note" extra={editar('generales', 'las notas')}>
        {e.hc.observaciones ? <p className="m-0 text-sm break-words whitespace-pre-line">{e.hc.observaciones}</p> : <Nada>Sin notas.</Nada>}
      </SeccionPanel>
    </div>
  );
}

/** En pantallas anchas es una columna; en tablet y celular se pliega arriba, con las alergias siempre a la vista. */
export function Ficha(p: P) {
  const { alergias, hc } = p.d.expediente;
  const ra = resumenAlergias(alergias, hc.no_aplica);
  return (
    <>
      <Tarjeta como="aside" clase="max-xl:hidden" aria-label="Ficha del paciente"><DatosFicha {...p} /></Tarjeta>
      <Tarjeta libre como="aside" clase="xl:hidden" aria-label="Ficha del paciente">
        <details className="group">
          <summary className="flex min-h-12 cursor-pointer list-none flex-wrap items-center gap-2 p-6 text-sm font-semibold max-sm:p-4">
            <Icono n="contact-round" className="size-4" /> Ficha del paciente
            {ra.estado === 'registradas' ? <Insignia tono="peligro" icono="shield-alert">{ra.ordenadas.map((a) => a.agente).join(' y ')}</Insignia>
              : <Insignia tono={ra.estado === 'niega' ? 'ok' : 'aviso'}>{ra.texto}</Insignia>}
            <Icono n="chevron-down" className="ml-auto size-4 transition-transform group-open:rotate-180" />
          </summary>
          <div className="p-6 pt-0 max-sm:p-4 max-sm:pt-0"><DatosFicha {...p} /></div>
        </details>
      </Tarjeta>
    </>
  );
}

const PACS_TXT = (x: Record<string, unknown>) => [x.modalidad, x.estado].filter(Boolean).map((v) => String(v).replace(/_/g, ' ')).join(' · ');
export function Historial({ d }: { d: ConsultaConsultorio }) {
  const { usuario } = useAuth();
  const [ver, setVer] = useState('consultas');
  const [abierta, setAbierta] = useState<ConsultaHistoria | null>(null);
  const e = d.expediente;
  const previas = e.consultas.filter((c) => c.id !== d.detalle.consulta.id && c.estado === 'cerrada');
  const permiso = (p: 'puede_ver_pacs' | 'puede_ver_indicaciones') => tienePermiso(usuario?.permisos ?? [], usuario?.rol, p);
  const enlace = (href: string, t: string, puede: boolean) => (puede ? <a className={ENLACE} href={href} target="_blank" rel="noopener">{t}</a> : t);
  const estudios = [
    ...(e.documentos.estudios ?? []).map((x) => ({ fecha: String(x.fecha ?? ''), icono: 'scan', titulo: enlace(enCrm.estudio(Number(x.id)), String(x.tipo ?? x.numero ?? 'Estudio'), permiso('puede_ver_pacs')), detalle: PACS_TXT(x) })),
    ...(e.documentos.ordenes ?? []).map((x) => ({ fecha: String(x.fecha ?? ''), icono: 'flask-conical', titulo: enlace(`/ordenes?modo=ver&id=${Number(x.id)}`, String(x.tipo_l ?? 'Orden'), permiso('puede_ver_indicaciones')), detalle: String(x.numero ?? '') })),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha)).map((x) => ({ ...x, fecha: corta(x.fecha) }));
  return (
    <Tarjeta como="aside" aria-label="Historial del paciente">
      <SeccionPanel className="gap-4" titulo="Historial" icono="folder-heart">
        <Alternar className="justify-self-start" etiqueta="Qué ver del historial" valor={ver} onCambiar={setVer} opciones={[{ valor: 'consultas', etiqueta: 'Consultas' }, { valor: 'estudios', etiqueta: 'Estudios' }]} />
        {ver === 'consultas' ? (
          <LineaTiempo vacio="Es su primera consulta." eventos={previas.map((c) => ({
            fecha: corta(c.fecha_consulta), icono: 'stethoscope',
            titulo: <button type="button" className={`${ENLACE} cursor-pointer text-left`} onClick={() => setAbierta(c)}>{c.diagnostico_nombre || c.motivo_consulta || 'Consulta'}</button>,
            detalle: [c.medico_nombre, c.signos?.presion_sistolica ? `PA ${paTxt(c.signos)}` : ''].filter(Boolean).join(' · '),
          }))} />
        ) : <LineaTiempo vacio="Sin análisis ni estudios." eventos={estudios} />}
        <BotonEnlace tamano="sm" icono="folder-open" className="justify-self-start pointer-coarse:min-h-12" href={rutaExp(e.hc.id)} target="_blank" rel="noopener">Ver expediente</BotonEnlace>
      </SeccionPanel>
      <Modal abierto={!!abierta} onCerrar={() => setAbierta(null)} icono="stethoscope" tamano="lg" titulo={abierta ? fechaLarga(abierta.fecha_consulta) : ''} subtitulo={abierta?.medico_nombre}
        pie={<div className="ck-modal__foot-r"><Boton onClick={() => setAbierta(null)}>Cerrar</Boton></div>}>
        {abierta && <Lectura c={abierta} meds={e.tratamientos.filter((t) => t.consulta_id === abierta.id)} />}
      </Modal>
    </Tarjeta>
  );
}
