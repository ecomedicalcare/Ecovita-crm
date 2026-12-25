import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CLAVES_VITALES, SECCIONES_SOAP, VITALES_NORMALES, edadMenor, fraseControl, revisarVitales, textosNota, vitalesAnormales, type ContextoNota, type EvolNota, type SeccionSoap } from '@ecovita/shared';
import { Boton, Estados, Fecha, Hora, Rotulo, confirmar, fecha as fechaCorta, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Chip } from '@/components/ecognia/Chips';
import { REJA3 } from '../../evaluaciones/form/clases';
import { COLUMNA, CON_INDICE } from '../clases';
import { EVOL } from '../util';
import { Barra } from './Barra';
import { BloqueNota } from './Bloque';
import type { EditorSoapRef } from './EditorSoap';
import * as api from './api';
import { Medico } from './Medico';
import { Indice, irSeccion, type Paso } from './Indice';
import { useGuardado } from './useGuardado';
import { Seccion } from './Seccion';
import { Vitales, lineaVitales, type TextoVitales } from './Vitales';

/**
 * Formulario SOAP. Nota nueva ya redactada (evolución «estable»);
 * cambiar la evolución reescribe Análisis y Plan mientras no se hayan editado; el próximo control actualiza la frase del
 * Plan. Guardar borrador, autoguardado y aviso al salir en useGuardado, y «Firmar» (Análisis, Plan y médico; F3, F4).
 */
const hoy = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
const ahora = () => new Date().toTimeString().slice(0, 5);
const RE_CONTROL = /Control médico (?:el \d{2}\/\d{2}\/\d{4}|según indicación)/;
const cuenta = (t: string) => ({ palabras: t.trim() ? t.trim().split(/\s+/).length : 0, pendientes: (t.match(/___/g) ?? []).length });
const sumarDias = (base: string, d: number) => { const x = new Date(`${base || hoy()}T12:00:00`); x.setDate(x.getDate() + d); return x.toISOString().slice(0, 10); };

const esc = (x: string) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function Formulario({ c, firmada, creada }: { c: ContextoNota; firmada: () => void; creada: (codigo: string) => void }) {
  const nav = useNavigate(), n = c.nota, o = c.origen;
  const [fecha, setFecha] = useState(n?.fecha ?? hoy()), [hora, setHora] = useState(n?.hora ?? ahora());
  const [evol, setEvol] = useState<EvolNota>(n?.evolucion ?? 'estable'), [prox, setProx] = useState(n?.proximo_control ?? '');
  const [vit, setVit] = useState<TextoVitales>(() => Object.fromEntries(CLAVES_VITALES.map((k) => [k, n?.vitales[k] != null ? String(n.vitales[k]) : ''])));
  const [medico, setMedico] = useState(n?.medico_firma_id ?? c.medico_usuario ?? 0);
  const [ocupado, setOcupado] = useState(false);
  const [conteos, setConteos] = useState<Record<SeccionSoap, { palabras: number; pendientes: number }>>({ subjetivo: cuenta(''), objetivo: cuenta(''), analisis: cuenta(''), plan: cuenta('') });
  const ed = { subjetivo: useRef<EditorSoapRef>(null), objetivo: useRef<EditorSoapRef>(null), analisis: useRef<EditorSoapRef>(null), plan: useRef<EditorSoapRef>(null) };
  const editado = useRef({ analisis: !!n, plan: !!n }), listo = useRef(false), tocarRef = useRef(() => {});
  const txt = useMemo(() => textosNota({ edad: o.paciente.edad, sexo: o.paciente.sexo, origen: o.origen === 'evaluacion' ? `la evaluación médica ${o.codigo}` : 'la consulta de Historia clínica', proximo: prox }), [o, prox]);
  const normal = (s: SeccionSoap) => (s === 'analisis' || s === 'plan' ? txt[s][evol] : txt[s]);
  const inicial = (s: SeccionSoap) => (n ? n[s] : normal(s));
  const sucio = () => { if (listo.current) tocarRef.current(); };
  const recontar = (s: SeccionSoap, usuario: boolean) => {
    setConteos((x) => ({ ...x, [s]: cuenta(ed[s].current?.texto() ?? '') }));
    if (usuario && (s === 'analisis' || s === 'plan')) editado.current[s] = true;
    sucio();
  };
  useEffect(() => { (Object.keys(ed) as SeccionSoap[]).forEach((s) => recontar(s, false)); listo.current = true; }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const cambiarEvol = (v: EvolNota) => {
    if (v === evol) return;
    setEvol(v);
    const t = textosNota({ edad: o.paciente.edad, sexo: o.paciente.sexo, origen: '', proximo: prox }), cambia: string[] = [], quedan: string[] = [];
    (['analisis', 'plan'] as const).forEach((s) => { if (editado.current[s]) quedan.push(s === 'analisis' ? 'Análisis' : 'Plan'); else { ed[s].current?.cargar(t[s][v]); cambia.push(s === 'analisis' ? 'Análisis' : 'Plan'); } });
    if (cambia.length) toast('ok', `${cambia.join(' y ')}: texto ajustado a «${EVOL[v][0]}».`);
    if (quedan.length) toast('warn', `${quedan.join(' y ')}: se quedó lo que escribiste. Usa «Texto normal» para cambiarlo.`);
    sucio();
  };
  /** La frase «Control médico…» del Plan dice siempre lo del campo «Próximo control», también al copiar la nota anterior. */
  const frase = (v: string) => { ed.plan.current?.reemplazar(RE_CONTROL, fraseControl(v).replace(/<[^>]+>/g, '')); };
  const cambiarProx = (v: string) => { setProx(v); frase(v); sucio(); };

  const datos = () => ({ origen: o.origen, origen_id: o.id, fecha, hora, evolucion: evol, proximo_control: prox, medico_firma_id: medico,
    subjetivo: ed.subjetivo.current?.html() ?? '', objetivo: ed.objetivo.current?.html() ?? '', analisis: ed.analisis.current?.html() ?? '', plan: ed.plan.current?.html() ?? '',
    vitales: Object.fromEntries(CLAVES_VITALES.map((k) => [k, vit[k] ? Number(vit[k]) : null])) });
  const g = useGuardado({ id: n?.id ?? 0, version: n?.version }, datos, () => revisarVitales(vit)[0]?.mensaje ?? null, creada);
  tocarRef.current = g.tocar;

  const firmando = useRef(false);
  const firmar = async () => {
    if (firmando.current) return;
    for (const s of ['analisis', 'plan'] as const) if (!ed[s].current?.texto()) { toast('error', `${s === 'analisis' ? 'El Análisis' : 'El Plan'} es obligatorio para firmar.`); irSeccion(s); ed[s].current?.foco(); return; }
    const mal = revisarVitales(vit, true)[0];
    if (mal) { toast('error', mal.mensaje); irSeccion('vitales'); document.getElementById(`v_${mal.campo}`)?.focus({ preventScroll: true }); return; }
    if (!medico) { toast('error', 'Elige el médico que firma la nota.'); irSeccion('medico'); return; }
    firmando.current = true;
    try {
      const pend = Object.values(conteos).reduce((a, x) => a + x.pendientes, 0), m = c.medicos.find((x) => x.id === medico), raros = vitalesAnormales(vit);
      // La nota nueva ya viene redactada como normal: si los signos dicen otra cosa, se lee antes de firmar
      const texto = `${ed.objetivo.current?.texto() ?? ''} ${ed.analisis.current?.texto() ?? ''}`;
      const choca = raros.length > 0 && !edadMenor(o.paciente.edad) && (/parámetros normales|signos vitales normales/i.test(texto) || (/afebril/i.test(texto) && Number(vit.temperatura) >= 37.3));
      const r = await confirmar({ title: pend || choca ? 'Revisa antes de firmar' : '¿Firmar la nota?', icon: pend || choca ? 'warning' : 'question', confirmButtonText: 'Firmar la nota',
        html: [`<b>${esc(o.paciente.nombre)}</b>${o.paciente.edad ? `, ${esc(o.paciente.edad)}` : ''}. Firma: ${esc(m ? `${m.titulo} ${m.nombre}` : 'el médico elegido')}.`,
          raros.length ? `Signos fuera del rango de adultos: ${esc(raros.join('; '))}.` : '', choca ? '<b>El texto de la nota todavía dice que son normales.</b>' : '',
          pend ? `Quedan <b>${pend}</b> campo${pend === 1 ? '' : 's'} con «___».` : '', 'Después de firmar no se edita: se corrige con una adenda.'].filter(Boolean).join('<br>') });
      if (!r.isConfirmed) return;
      setOcupado(true);
      const nid = await g.guardar(true); if (!nid) return;
      toast('ok', (await api.firmar(nid)).msg); g.cerrar();
      firmada(); nav(api.rutas.nota(nid), { replace: true });
    } catch (e) { toast('error', (e as Error).message); } finally { firmando.current = false; setOcupado(false); }
  };
  const limpiar = async () => {
    if (!(await confirmar({ title: '¿Limpiar la nota?', icon: 'warning', text: 'Se vacían las 4 secciones y los signos vitales. Puedes volver a ponerlas con «Texto normal».', confirmButtonText: 'Sí, limpiar' })).isConfirmed) return;
    (Object.keys(ed) as SeccionSoap[]).forEach((s) => ed[s].current?.cargar('')); editado.current = { analisis: true, plan: true }; setVit({}); sucio();
  };
  const copiarAnterior = async () => {
    const a = c.anterior!;
    if (!(await confirmar({ title: '¿Copiar toda la nota anterior?', icon: 'question', html: `Se reemplazan las 4 secciones con <b>${a.codigo}</b>. Los signos vitales no se copian.`, confirmButtonText: 'Sí, copiar' })).isConfirmed) return;
    (Object.keys(ed) as SeccionSoap[]).forEach((s) => ed[s].current?.cargar(a[s])); frase(prox); editado.current = { analisis: true, plan: true }; toast('ok', 'Contenido copiado. Edita solo lo que cambió.');
  };
  const normales = async () => {
    const vacios = CLAVES_VITALES.filter((k) => VITALES_NORMALES[k] != null && !vit[k]);
    if (!vacios.length) { toast('warn', 'No hay campos vacíos que rellenar.'); return; }
    if (!(await confirmar({ title: '¿Rellenar con valores normales?', icon: 'question', html: 'Se completan <b>solo los vacíos</b> con valores de referencia. Úsalo únicamente si el paciente fue medido y los valores fueron normales.', confirmButtonText: 'Sí, rellenar' })).isConfirmed) return;
    setVit((x) => ({ ...x, ...Object.fromEntries(vacios.map((k) => [k, String(VITALES_NORMALES[k])])) })); sucio();
  };
  const aObjetivo = () => {
    const l = lineaVitales(vit); if (!l) { toast('warn', 'Primero registra algún signo vital.'); return; }
    if (!ed.objetivo.current?.reemplazar(/Signos vitales:[^\n]*/, `Signos vitales: ${l}`)) ed.objetivo.current?.insertar(`Signos vitales: ${l}`);
    toast('ok', 'Signos vitales escritos en Objetivo.');
  };

  const { id, estado } = g, con = (s: SeccionSoap) => conteos[s].palabras > 0, SOAP = Object.fromEntries(SECCIONES_SOAP.map(([s, tit, h]) => [s, [tit, h]])) as Record<SeccionSoap, [string, string]>;
  const pasos: Paso[] = [{ id: 'datos', t: 'Datos y evolución', ok: !!fecha }, { id: 'subjetivo', t: 'Subjetivo', ok: con('subjetivo') }, { id: 'vitales', t: 'Signos vitales', ok: CLAVES_VITALES.some((k) => vit[k]) },
    { id: 'objetivo', t: 'Objetivo', ok: con('objetivo') }, { id: 'analisis', t: 'Análisis', ok: con('analisis'), obligatorio: true }, { id: 'plan', t: 'Plan', ok: con('plan'), obligatorio: true }, { id: 'medico', t: 'Médico que firma', ok: !!medico, obligatorio: true }];
  const seccion = (s: SeccionSoap, num: number, icono: string) => (
    <Seccion ref={ed[s]} n={num} id={s} icono={icono} titulo={SOAP[s][0]} hint={s === 'analisis' ? undefined : SOAP[s][1]} requerida={s === 'analisis' || s === 'plan'} inicial={inicial(s)} normal={() => normal(s)}
      anterior={c.anterior ? { codigo: c.anterior.codigo, html: c.anterior[s] } : undefined} frases={c.frases[s]} alCopiar={s === 'plan' ? () => frase(prox) : undefined} alCambiar={(u) => recontar(s, u)} conteo={conteos[s]} />);
  return (
    <>
      <div className={CON_INDICE}>
        <Indice pasos={pasos} paciente={[o.paciente.nombre, o.paciente.edad].filter(Boolean).join(' · ')} />
        <div className={COLUMNA}>
          {c.anterior && <Aviso tono="info" icono="history" accion={<Boton variante="ghost" tamano="sm" icono="copy" onClick={() => void copiarAnterior()}>Copiar la nota</Boton>}>
            La nota anterior es <b>{c.anterior.codigo}</b>, del {fechaCorta(c.anterior.fecha)}. Puedes copiarla y cambiar solo lo nuevo.</Aviso>}
          <BloqueNota id="datos" n={1} icono="calendar-days" titulo="Datos y evolución" extra={<Boton variante="ghost" tamano="sm" icono="eraser" onClick={() => void limpiar()}>Limpiar la nota</Boton>}>
            <div className={REJA3}>
              <Fecha etiqueta="Fecha de la nota" valor={fecha} max={hoy()} onCambiar={(v) => { setFecha(v); sucio(); }} />
              <Hora etiqueta="Hora" valor={hora} onCambiar={(v) => { setHora(v); sucio(); }} />
              <Fecha etiqueta="Próximo control" valor={prox} min={fecha} onCambiar={cambiarProx} />
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-2" role="group" aria-label="Próximo control en">
              <span className="text-sm text-muted-foreground">Control en</span>
              {([['7 días', 7], ['15 días', 15], ['1 mes', 30], ['3 meses', 90]] as const).map(([x, d]) => <Chip key={x} seleccionado={prox === sumarDias(fecha, d)} className="pointer-coarse:h-12" onClick={() => cambiarProx(sumarDias(fecha, d))}>{x}</Chip>)}
            </div>
            <div className="flex min-w-0 flex-col items-start gap-2 pt-2"><Rotulo>Evolución clínica</Rotulo>
              {/* Un segundo toque no la deja sin marcar: la nota siempre lleva su evolución */}
              <Estados etiqueta="Evolución clínica" valor={evol} onCambiar={(v) => { if (v) cambiarEvol(v); }} opciones={(Object.keys(EVOL) as EvolNota[]).map((k) => ({ valor: k, etiqueta: EVOL[k][0], tono: EVOL[k][1], icono: EVOL[k][2] }))} />
              <p className="m-0 text-sm text-muted-foreground">Al cambiarla se ajustan el Análisis y el Plan, si todavía no los has editado.</p></div>
          </BloqueNota>
          {seccion('subjetivo', 2, 'user')}
          <Vitales n={3} v={vit} set={(k, x) => { setVit((v) => ({ ...v, [k]: x })); sucio(); }} edad={o.paciente.edad} anterior={c.anterior?.vitales ?? null} normales={() => void normales()} aObjetivo={aObjetivo} />
          {seccion('objetivo', 4, 'stethoscope')}
          {seccion('analisis', 5, 'brain')}
          {seccion('plan', 6, 'clipboard-list')}
          <BloqueNota id="medico" n={7} icono="signature" titulo="Médico que firma" obligatorio><Medico medicos={c.medicos} valor={medico} set={(m) => { setMedico(m); sucio(); }} /></BloqueNota>
        </div>
      </div>
      <Barra estado={estado} nueva={!id && estado !== 'guardado'} hora={g.hora} guardando={g.manual} firmando={ocupado} guardar={() => void g.guardar()} firmar={() => void firmar()}
        cancelar={() => nav(api.rutas.episodio(o.origen, o.id))} />
    </>
  );
}
