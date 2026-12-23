import { useEffect, useState } from 'react';
import { MEDIOS_CRITICO, mensajeCritico, type MedioCritico } from '@ecovita/shared';
import { Boton, BotonEnlace, Modal, toast } from '@/kit';
import { Skeleton } from '@/components/ui/skeleton';
import { Aviso } from '@/components/ecognia/Bloques';
import { Campo, CampoArea, Seleccion } from '@/components/ecognia/Campos';
import { useConsulta } from '@/lib/consulta';
import * as api from '../../api';
import { nombreMed } from '../../comun/piezas';

/**
 * pacs-m2 · F1 «Avisar hallazgo crítico»: arriba cómo contactar al médico (el del directorio unido al estudio o el que
 * se elija: llamar, WhatsApp con el mensaje listo o correo) y abajo «Registrar el aviso»: a quién, por qué medio y una
 * nota. Solo el registro cierra el circuito; llamar o escribir no lo cierra (falta saber que lo recibió).
 */
interface P { estudioId: number; paciente: string; onCerrar: () => void; alAvisar: () => void }
const wa = (t: string, txt: string) => `https://wa.me/${(t.replace(/\D/g, '').length === 10 ? '1' : '') + t.replace(/\D/g, '')}?text=${encodeURIComponent(txt)}`;
const MEDIOS = Object.entries(MEDIOS_CRITICO).map(([valor, etiqueta]) => ({ valor, etiqueta }));

export function ModalAviso({ estudioId, paciente, onCerrar, alAvisar }: P) {
  const k = `/api/pacs/critico_contacto?id=${estudioId}`, { datos: c, error } = useConsulta(k, () => api.contactoCritico(estudioId));
  const [mid, setMid] = useState(''), [a, setA] = useState(''), [medio, setMedio] = useState<MedioCritico>('telefono'), [nota, setNota] = useState('');
  const [ocupado, setOcupado] = useState<'' | 'correo' | 'aviso'>(''), [falla, setFalla] = useState('');
  // Al llegar el contacto: el médico propuesto y su nombre como «a quién se avisó» (se puede cambiar: puede ser su asistente)
  useEffect(() => { if (c && !mid && !a) { setMid(c.medico ? String(c.medico.id) : ''); setA(c.medico ? nombreMed(c.medico.nombre, c.medico.sexo) : c.solicitante); } }, [c]); // eslint-disable-line react-hooks/exhaustive-deps
  const med = c?.medicos.find((m) => String(m.id) === mid) ?? null, crit = c?.critico;
  const elegir = (v: string) => { setMid(v); const m = c?.medicos.find((x) => String(x.id) === v); if (m) setA(nombreMed(m.nombre, m.sexo)); };
  const texto = c && crit ? mensajeCritico({ centro: c.centro, numero: c.numero, paciente, hallazgo: crit.hallazgo, medico: med ? nombreMed(med.nombre, med.sexo) : undefined }) : '';
  const correo = async () => {
    if (!med) return;
    setOcupado('correo');
    try { toast('ok', (await api.correoCritico(estudioId, med.id)).msg); setMedio('correo'); } catch (e) { toast('error', e instanceof Error ? e.message : String(e)); } finally { setOcupado(''); }
  };
  const registrar = async () => {
    if (a.trim().length < 2) { setFalla('Escriba a quién se avisó.'); return; }
    setOcupado('aviso'); setFalla('');
    try {
      const r = await api.avisarCritico({ estudio_id: estudioId, avisado_a: a.trim(), medio, nota: nota.trim() || undefined, medico_id: med?.id ?? null });
      toast('ok', r.msg); alAvisar(); onCerrar();
    } catch (e) { setFalla(e instanceof Error ? e.message : String(e)); } finally { setOcupado(''); }
  };
  const ya = !!crit?.avisado;
  return (
    <Modal abierto onCerrar={onCerrar} tamano="lg" icono="triangle-alert" titulo="Avisar hallazgo crítico" subtitulo={c ? `Estudio ${c.numero} · ${paciente}` : paciente}
      onSubmit={(e) => { e.preventDefault(); void registrar(); }}
      pie={<><Boton variante="ghost" onClick={onCerrar}>Cerrar</Boton>
        {!ya && <Boton variante="primary" icono="circle-check" disabled={!c || !!ocupado} onClick={() => void registrar()}>{ocupado === 'aviso' ? 'Registrando…' : 'Registrar aviso'}</Boton>}</>}>
      {error ? <Aviso tono="peligro" icono="circle-x">No se pudo cargar el contacto: {String(error)}</Aviso>
        : !c ? <div className="grid gap-4" aria-busy="true"><Skeleton className="h-16" /><Skeleton className="h-24" /></div>
        : !crit ? <Aviso tono="info">Este estudio no tiene hallazgos críticos.</Aviso>
        : ya ? <Aviso tono="ok" icono="circle-check" titulo="Ya se registró el aviso">Avisado a {crit.avisado!.a} por {MEDIOS_CRITICO[crit.avisado!.medio].toLowerCase()}.</Aviso>
        : <div className="grid gap-6">
          <Aviso tono="peligro" icono="triangle-alert" titulo="Hallazgo crítico">{crit.hallazgo}</Aviso>
          <section className="grid gap-4" aria-label="Contactar al médico">
            <h3 className="m-0 text-sm font-semibold">1. Contactar al médico</h3>
            <Seleccion etiqueta="Médico del directorio" valor={mid} onCambiar={elegir} placeholder={c.medicos.length ? 'Elija el médico' : 'No hay médicos en el directorio'}
              deshabilitada={!c.medicos.length} ayuda={c.solicitante ? `En el estudio dice: «${c.solicitante}».` : 'El estudio no tiene médico solicitante escrito.'}
              opciones={c.medicos.map((m) => ({ valor: String(m.id), etiqueta: `${nombreMed(m.nombre, m.sexo)}${m.telefono ? ` · ${m.telefono}` : ''}` }))} />
            {med && !med.telefono && !med.email && <Aviso tono="aviso">Este médico no tiene teléfono ni correo en el directorio (Médicos). Avísele por otro medio y regístrelo abajo.</Aviso>}
            {med && (med.telefono || med.email) && <div className="flex flex-wrap gap-2">
              {med.telefono && <BotonEnlace variante="soft" icono="phone" href={`tel:${med.telefono.replace(/[^\d+]/g, '')}`} onClick={() => setMedio('telefono')}>Llamar</BotonEnlace>}
              {med.telefono && <BotonEnlace variante="soft" icono="message-circle" href={wa(med.telefono, texto)} target="_blank" rel="noopener" onClick={() => setMedio('whatsapp')}>WhatsApp</BotonEnlace>}
              {med.email && <Boton variante="soft" icono="mail" disabled={!!ocupado} onClick={() => void correo()}>{ocupado === 'correo' ? 'Enviando…' : 'Enviar correo'}</Boton>}
            </div>}
          </section>
          <section className="grid gap-4" aria-label="Registrar el aviso">
            <h3 className="m-0 text-sm font-semibold">2. Registrar el aviso</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="¿A quién se avisó?" obligatorio value={a} maxLength={150} onChange={(e) => setA(e.target.value)} ayuda="El médico o la persona que recibió el aviso." />
              <Seleccion etiqueta="¿Por qué medio?" valor={medio} onCambiar={(v) => setMedio(v as MedioCritico)} opciones={MEDIOS} />
            </div>
            <CampoArea etiqueta="Nota (opcional)" value={nota} maxLength={500} rows={2} onChange={(e) => setNota(e.target.value)} placeholder="Ej.: confirmó que verá al paciente hoy" />
            {falla && <p role="alert" className="m-0 text-sm font-semibold text-destructive-texto">{falla}</p>}
          </section>
        </div>}
    </Modal>
  );
}
