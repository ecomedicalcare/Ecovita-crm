import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { MARCADORES_DATO, bloquesATexto, textoABloques, type IdiomaCert, type TipoCert } from '@ecovita/shared';
import { Bandera, Boton, Cargando, Icono, Modal, toast } from '@/kit';
import { ZONA, conK } from '../clases';
import { encabezadoOtro, esFijo, infoIdioma, pieOtro } from '../pdf/otros';
import { enviar } from '../api';
import { TIPOS } from '../util';
import { htmlSeguro } from './util';

/**
 * Editor de una plantilla: guía de zonas, traducir desde el español y contador de 5000. doc-2 (E4): el texto se edita con
 * el editor de documentos; los marcadores ([NOMBRE], [N], [FECHA_INICIO]…) se ven como Datos y se guardan como marcadores,
 * así el modal de emisión los sigue completando igual. «Restaurar» vuelve al texto con el que se abrió.
 */
const EditorTexto = lazy(() => import('@/kit/documento/EditorDocumento').then((m) => ({ default: m.EditorTexto })));
const DATOS_PLANTILLA = Object.values(MARCADORES_DATO);
export interface PedidoPla { tipo: TipoCert; idioma: IdiomaCert; texto: string; textoEs: string }
export function EditorPlantilla({ p, onCerrar, onGuardado }: { p: PedidoPla | null; onCerrar: () => void; onGuardado: () => void }) {
  const [t, setT] = useState('');
  const [trad, setTrad] = useState(false);
  const [ok, setOk] = useState(false);
  const [ver, setVer] = useState(0); // reinicia el editor al traducir o restaurar
  const [base, setBase] = useState('');
  const cargar = (texto: string) => { setT(texto); setBase(texto); setVer((v) => v + 1); };
  useEffect(() => { if (p) cargar(p.texto); }, [p]); // eslint-disable-line react-hooks/exhaustive-deps
  const inicial = useMemo(() => textoABloques(base), [base]);
  const tipo = p ? TIPOS[p.tipo] : null;
  const traducir = async () => {
    if (!p) return; setTrad(true);
    try { cargar((await enviar<{ traducido: string }>('traducir', { texto: p.textoEs, idioma_origen: 'es', idioma_destino: p.idioma })).traducido); }
    catch (e) { toast('error', `No se pudo traducir: ${(e as Error).message}`); } finally { setTrad(false); }
  };
  const guardar = async () => {
    if (!p) return;
    if (!t.trim()) return toast('warn', 'El contenido no puede estar vacío');
    if (t.length > 5000) return toast('warn', 'El texto pasa de 5000 caracteres');
    setOk(true);
    try { await enviar('plantilla', { tipo: p.tipo, idioma: p.idioma, contenido_base: t.trim() }); toast('ok', 'Plantilla guardada'); onGuardado(); onCerrar(); }
    catch (e) { toast('error', (e as Error).message || 'Error al guardar'); } finally { setOk(false); }
  };
  return (
    <Modal abierto={!!p} onCerrar={onCerrar} titulo={<>Plantilla: {tipo?.corto} {p && <small className="ml-2 inline-flex items-center gap-1 rounded-full bg-info/10 px-2 py-0.5 align-middle text-xs font-bold text-info-texto"><Bandera pais={infoIdioma(p.idioma).bandera} tamano="sm" /> {infoIdioma(p.idioma).nombre}</small>}</>} icono={tipo?.ico} acento={tipo?.color} tamano="lg"
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ok} onClick={() => void guardar()}>Guardar plantilla</Boton></>}>
      <div className="flex flex-col gap-4 text-left">
        <Zonas />
        <div className="flex flex-wrap gap-2">
          {p?.idioma !== 'es' && <Boton variante="soft" tamano="sm" icono="languages" disabled={trad} onClick={() => void traducir()}>{trad ? 'Traduciendo…' : 'Traducir automáticamente desde el español'}</Boton>}
          <Boton variante="ghost" tamano="sm" icono="rotate-ccw" disabled={t === base} onClick={() => cargar(base)}>Restaurar</Boton>
        </div>
        <p className="m-0 text-sm text-muted-foreground">Los Datos (con fondo) se llenan solos con el paciente; Desde, Hasta, Diagnóstico y Días de reposo los completa el médico al emitir.</p>
        <Suspense fallback={<Cargando n={2} />}>
          {p && <EditorTexto key={ver} inicial={inicial} datos={DATOS_PLANTILLA} etiqueta="Texto de la plantilla" onCambio={(b) => setT(bloquesATexto(b))} />}
        </Suspense>
        <div className="text-right text-xs text-muted-foreground"><span>{t.length}</span> / 5000 caracteres</div>
      </div>
    </Modal>
  );
}

export function Zonas({ ejemplo }: { ejemplo?: boolean }) {
  return (
    <ol className="m-0 flex list-none flex-col gap-2 p-0">
      <li className="flex items-center gap-4 rounded-lg border-l-4 border-k bg-k/7 p-2 text-left [&>svg]:size-4 [&>svg]:flex-none [&>svg]:text-k [&>div]:flex [&>div]:min-w-0 [&>div]:flex-col [&>div]:leading-snug [&_b]:text-sm [&_small]:text-xs [&_small]:text-muted-foreground" style={conK(ZONA.auto)}><Icono n="bot" /><div><b>{ejemplo ? 'Inicio del texto' : 'Inicio del texto (auto)'}</b><small>{ejemplo ? 'Médico y paciente — automático' : '«Yo Dr/a. [Médico], especialidad… hago constar que el señor/a [Paciente]…»'}</small></div></li>
      <li className="flex items-center gap-4 rounded-lg border-l-4 border-k bg-k/7 p-2 text-left [&>svg]:size-4 [&>svg]:flex-none [&>svg]:text-k [&>div]:flex [&>div]:min-w-0 [&>div]:flex-col [&>div]:leading-snug [&_b]:text-sm [&_small]:text-xs [&_small]:text-muted-foreground" style={conK(ZONA.editable)}><Icono n="pencil-line" /><div><b>{ejemplo ? 'Texto de cada tipo' : 'Texto de cada tipo — lo que editas aquí'}</b><small>{ejemplo ? 'Lo que editas en cada tarjeta' : 'Se escribe a continuación del inicio.'}</small></div></li>
      <li className="flex items-center gap-4 rounded-lg border-l-4 border-k bg-k/7 p-2 text-left [&>svg]:size-4 [&>svg]:flex-none [&>svg]:text-k [&>div]:flex [&>div]:min-w-0 [&>div]:flex-col [&>div]:leading-snug [&_b]:text-sm [&_small]:text-xs [&_small]:text-muted-foreground" style={conK(ZONA.pie)}><Icono n="calendar-days" /><div><b>{ejemplo ? 'Cierre del texto' : 'Cierre del texto (auto)'}</b><small>{ejemplo ? 'Fecha de expedición — automático' : '«Este certificado médico se expide por la parte interesada, el día [fecha].»'}</small></div></li>
    </ol>
  );
}

/** Vista previa completa (previewCompleto) con encabezado y pie de ejemplo en el idioma. */
export function VistaPrevia({ v, onCerrar }: { v: { tipo: TipoCert; idioma: IdiomaCert; texto: string } | null; onCerrar: () => void }) {
  const en = v?.idioma === 'en', otro = !!v && !esFijo(v.idioma), hoy = new Date();
  const enc = otro ? encabezadoOtro(v.idioma, { nombre: '[Médico]', sexo: 'F', especialidad: 'Médico general', cedula: '[cédula]', exequatur: '[exequátur]', cmd: '[CMD]' },
    { nombre: '[Paciente]', edad: 30 }, { valor: '[cédula paciente]', cedula: true }, (x) => String(x), true).replace(/<\/?strong>/g, '')
    : en ? 'I, Dr. [Médico], General Practitioner, holder of identification No. [cédula], medical license (exequátur) No. [exequátur], CMD [CMD], hereby certify that Mr./Ms. [Paciente], [XX] years of age, holder of identification No. [cédula paciente].'
    : 'Yo Dra. [Médico], médico general, portadora de la cédula [cédula], número de exequátur [exequátur], CMD [CMD], a través de la presente certificación, hago constar que el señor/a [Paciente], de [XX] años de edad, portador/a de la cédula número [cédula paciente].';
  const pie = otro ? pieOtro(v.idioma, hoy.getFullYear(), hoy.getMonth() + 1, hoy.getDate()) : en ? "This medical certificate is issued at the interested party's request, on [Month] [DD], [AAAA], in Santo Domingo, National District, Dominican Republic."
    : 'Este certificado médico se expide por la parte interesada, el día [DD] de [mes] del año [AAAA].';
  return (
    <Modal abierto={!!v} onCerrar={onCerrar} titulo={<>Vista previa — {v ? TIPOS[v.tipo].lbl : ''}{v && v.idioma !== 'es' && <small className="ml-2 inline-flex items-center gap-1 rounded-full bg-info/10 px-2 py-0.5 align-middle text-xs font-bold text-info-texto"><Bandera pais={infoIdioma(v.idioma).bandera} tamano="sm" /> {infoIdioma(v.idioma).nombre}</small>}</>} icono="eye" tamano="lg"
      pie={<Boton variante="primary" onClick={onCerrar}>Cerrar</Boton>}>
      <div className="flex flex-col gap-2 text-left">
        <div className="rounded-r-lg border-l-4 border-k bg-k/6 px-4 py-2 font-receta text-sm leading-loose [&>span]:mb-1 [&>span]:flex [&>span]:items-center [&>span]:gap-1 [&>span]:font-sans [&>span]:text-xs [&>span]:font-extrabold [&>span]:tracking-wider [&>span]:text-k [&>span]:uppercase [&_svg]:size-3.5" style={conK(ZONA.auto)}><span><Icono n="bot" /> Encabezado automático</span>{enc}</div>
        <div className="rounded-r-lg border-l-4 border-k bg-k/6 px-4 py-2 font-receta text-sm leading-loose [&>span]:mb-1 [&>span]:flex [&>span]:items-center [&>span]:gap-1 [&>span]:font-sans [&>span]:text-xs [&>span]:font-extrabold [&>span]:tracking-wider [&>span]:text-k [&>span]:uppercase [&_svg]:size-3.5" style={conK(ZONA.editable)}><span><Icono n="pencil-line" /> Cuerpo editable (esta plantilla)</span><div dangerouslySetInnerHTML={{ __html: htmlSeguro(v?.texto ?? '') }} /></div>
        <div className="rounded-r-lg border-l-4 border-k bg-k/6 px-4 py-2 font-receta text-sm leading-loose [&>span]:mb-1 [&>span]:flex [&>span]:items-center [&>span]:gap-1 [&>span]:font-sans [&>span]:text-xs [&>span]:font-extrabold [&>span]:tracking-wider [&>span]:text-k [&>span]:uppercase [&_svg]:size-3.5 italic" style={conK(ZONA.pie)}><span><Icono n="calendar-days" /> Pie automático</span>{pie}</div>
      </div>
    </Modal>
  );
}
