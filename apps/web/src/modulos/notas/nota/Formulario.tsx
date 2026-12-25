import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CLAVES_VITALES, EVOLUCIONES, SECCIONES_SOAP, VITALES_NORMALES, edadMenor, fraseControl, revisarVitales, textosNota, vitalesAnormales, type ContextoNota, type EvolNota, type SeccionSoap } from '@ecovita/shared';
import { Boton, Icono, confirmar, toast } from '@/kit';
import type { EditorSoapRef } from './EditorSoap';
import * as api from './api';
import { Medico } from './Medico';
import { Progreso } from './Progreso';
import { useGuardado } from './useGuardado';
import { Seccion } from './Seccion';
import { Vitales, lineaVitales, type TextoVitales } from './Vitales';

/**
 * Formulario SOAP (nota-evolucion.php › formulario y nota_evolucion_form.js). Nota nueva ya redactada (evolución «estable»);
 * cambiar la evolución reescribe Análisis y Plan mientras no se hayan editado; el próximo control actualiza la frase del
 * Plan. Guardar borrador, autoguardado y aviso al salir en useGuardado, y «Firmar» (Análisis, Plan y médico; F3, F4).
 */
const hoy = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
const ahora = () => new Date().toTimeString().slice(0, 5);
const RE_CONTROL = /Control médico (?:el \d{2}\/\d{2}\/\d{4}|según indicación)/;
const cuenta = (t: string) => ({ palabras: t.trim() ? t.trim().split(/\s+/).length : 0, pendientes: (t.match(/___/g) ?? []).length });
const sumarDias = (base: string, d: number) => { const x = new Date(`${base || hoy()}T12:00:00`); x.setDate(x.getDate() + d); return x.toISOString().slice(0, 10); };

const esc = (x: string) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const irA = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' });

export function Formulario({ c, firmada }: { c: ContextoNota; firmada: () => void }) {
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
    if (cambia.length) toast('ok', `${cambia.join(' y ')} ajustado(s) a «${EVOLUCIONES[v].t}».`);
    if (quedan.length) toast('warn', `${quedan.join(' y ')} ya tenía(n) cambios tuyos y no se tocó(aron). Usa «Texto normal» si lo quieres actualizar.`);
    sucio();
  };
  const cambiarProx = (v: string) => { setProx(v); ed.plan.current?.reemplazar(RE_CONTROL, fraseControl(v).replace(/<[^>]+>/g, '')); sucio(); };

  const datos = () => ({ origen: o.origen, origen_id: o.id, fecha, hora, evolucion: evol, proximo_control: prox, medico_firma_id: medico,
    subjetivo: ed.subjetivo.current?.html() ?? '', objetivo: ed.objetivo.current?.html() ?? '', analisis: ed.analisis.current?.html() ?? '', plan: ed.plan.current?.html() ?? '',
    vitales: Object.fromEntries(CLAVES_VITALES.map((k) => [k, vit[k] ? Number(vit[k]) : null])) });
  const g = useGuardado({ id: n?.id ?? 0, version: n?.version }, datos, () => revisarVitales(vit)[0]?.mensaje ?? null);
  tocarRef.current = g.tocar;

  const firmando = useRef(false);
  const firmar = async () => {
    if (firmando.current) return;
    for (const s of ['analisis', 'plan'] as const) if (!ed[s].current?.texto()) { toast('error', `${s === 'analisis' ? 'El Análisis' : 'El Plan'} es obligatorio para firmar.`); irA(`sec-${s}`); ed[s].current?.foco(); return; }
    const mal = revisarVitales(vit, true)[0];
    if (mal) { toast('error', mal.mensaje); irA('sec-vitales'); document.getElementById(`v_${mal.campo}`)?.focus({ preventScroll: true }); return; }
    if (!medico) { toast('error', 'Elige el médico que firma la nota.'); return; }
    firmando.current = true;
    try {
      const pend = Object.values(conteos).reduce((a, x) => a + x.pendientes, 0), m = c.medicos.find((x) => x.id === medico), raros = vitalesAnormales(vit);
      // La nota nueva ya viene redactada como normal: si los signos dicen otra cosa, se lee antes de firmar
      const texto = `${ed.objetivo.current?.texto() ?? ''} ${ed.analisis.current?.texto() ?? ''}`;
      const choca = raros.length > 0 && !edadMenor(o.paciente.edad) && (/parámetros normales|signos vitales normales/i.test(texto) || (/afebril/i.test(texto) && Number(vit.temperatura) >= 37.3));
      const r = await confirmar({ title: pend || choca ? 'Revisa antes de firmar' : '¿Firmar la nota?', icon: pend || choca ? 'warning' : 'question', confirmButtonText: 'Firmar la nota',
        html: [`<b>${esc(o.paciente.nombre)}</b>${o.paciente.edad ? `, ${esc(o.paciente.edad)}` : ''}. Firma: ${esc(m ? `${m.titulo} ${m.nombre}` : 'el médico elegido')}.`,
          raros.length ? `Signos fuera del rango de adultos: ${esc(raros.join('; '))}.` : '', choca ? '<b>El texto de la nota todavía dice que son normales.</b>' : '',
          pend ? `Quedan <b>${pend}</b> campo(s) con «___».` : '', 'Después de firmar no se edita: se corrige con una adenda.'].filter(Boolean).join('<br>') });
      if (!r.isConfirmed) return;
      setOcupado(true);
      const nid = await g.guardar(true); if (!nid) return;
      toast('ok', (await api.firmar(nid)).msg); g.cerrar();
      firmada(); nav(api.rutas.nota(nid), { replace: true });
    } catch (e) { toast('error', (e as Error).message); } finally { firmando.current = false; setOcupado(false); }
  };
  const limpiar = async () => {
    if (!(await confirmar({ title: '¿Limpiar todos los campos?', icon: 'warning', text: 'Se vacían las 4 secciones y los signos vitales. Podrás volver a ponerlas con «Texto normal».', confirmButtonText: 'Sí, limpiar' })).isConfirmed) return;
    (Object.keys(ed) as SeccionSoap[]).forEach((s) => ed[s].current?.cargar('')); editado.current = { analisis: true, plan: true }; setVit({}); sucio();
  };
  const copiarAnterior = async () => {
    const a = c.anterior!;
    if (!(await confirmar({ title: '¿Copiar toda la nota anterior?', icon: 'question', html: `Se reemplazan las 4 secciones con <b>${a.codigo}</b>. Los signos vitales no se copian.`, confirmButtonText: 'Sí, copiar' })).isConfirmed) return;
    (Object.keys(ed) as SeccionSoap[]).forEach((s) => ed[s].current?.cargar(a[s])); editado.current = { analisis: true, plan: true }; toast('ok', 'Contenido copiado. Edita solo lo que cambió.');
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

  const { id, estado, hora: hora_g } = g, vitN = CLAVES_VITALES.filter((k) => vit[k]).length;
  return (
    <div className="nt-form">
      <div className="nt-form__main ck-apilado">
        {c.anterior && <div className="ck-card nt-prev"><Icono n="history" /><span>Hay una nota anterior (<b>{c.anterior.codigo}</b>, {c.anterior.fecha.split('-').reverse().join('/')}). Puedes copiarla y cambiar solo lo nuevo.</span>
          <Boton variante="soft" tamano="sm" icono="copy" onClick={() => void copiarAnterior()}>Copiar toda la nota anterior</Boton></div>}
        <article className="ck-card nt-datos" id="sec-datos">
          <label className="ck-field"><span className="ck-label">Fecha de la nota</span><input type="date" className="ck-input" value={fecha} max={hoy()} onChange={(e) => { setFecha(e.target.value); sucio(); }} /></label>
          <label className="ck-field"><span className="ck-label">Hora</span><input type="time" className="ck-input" value={hora} onChange={(e) => { setHora(e.target.value); sucio(); }} /></label>
          <div className="ck-field nt-evol-f"><span className="ck-label">Evolución clínica</span><div className="nt-evol" role="group" aria-label="Evolución clínica">
            {(Object.keys(EVOLUCIONES) as EvolNota[]).map((k) => <button key={k} type="button" className={`nt-evol__b${evol === k ? ' is-on' : ''}`} aria-pressed={evol === k} style={{ ['--k' as string]: EVOLUCIONES[k].color }}
              onClick={() => cambiarEvol(k)}><Icono n={EVOLUCIONES[k].ico} /> {EVOLUCIONES[k].t}</button>)}</div></div>
          <div className="ck-field"><span className="ck-label">Próximo control</span><input type="date" className="ck-input" value={prox} min={fecha} onChange={(e) => cambiarProx(e.target.value)} />
            <span className="nt-rapidos">{[['7 días', 7], ['15 días', 15], ['1 mes', 30], ['3 meses', 90]].map(([t, d]) => <button key={t} type="button" onClick={() => cambiarProx(sumarDias(fecha, d as number))}>{t}</button>)}</span></div>
          <p className="ck-hint nt-datos__hint"><Icono n="lightbulb" /> Al cambiar la evolución, el Análisis y el Plan se ajustan solos mientras no los hayas editado.</p>
        </article>
        {SECCIONES_SOAP.map(([s, t, h], i) => <div key={s} className="nt-sec-wrap">{s === 'objetivo' && <Vitales v={vit} set={(k, x) => { setVit((v) => ({ ...v, [k]: x })); sucio(); }} edad={o.paciente.edad} anterior={c.anterior?.vitales ?? null} normales={() => void normales()} aObjetivo={aObjetivo} />}
          <Seccion ref={ed[s]} n={i < 1 ? 1 : i + 2} id={`sec-${s}`} titulo={t} hint={h} requerida={s === 'analisis' || s === 'plan'} inicial={inicial(s)} normal={() => normal(s)}
            anterior={c.anterior ? { codigo: c.anterior.codigo, html: c.anterior[s] } : undefined} frases={c.frases[s]} alCambiar={(u) => recontar(s, u)} conteo={conteos[s]} /></div>)}
        <div className="ck-card nt-barra" role="region" aria-label="Acciones de la nota">
          <span className={`nt-barra__estado is-${estado}`}><i /> {estado === 'guardando' ? 'Guardando…' : estado === 'error' ? 'No se pudo guardar' : estado === 'nueva' || (estado === 'sucio' && !id) ? 'Nota nueva sin guardar' : estado === 'sucio' ? 'Cambios sin guardar' : `Borrador guardado${hora_g ? ` a las ${hora_g}` : ''}`}</span>
          <Boton variante="ghost" onClick={() => nav(id ? api.rutas.episodio(o.origen, o.id) : api.rutas.lista)}>Cancelar</Boton>
          <Boton variante="ghost" icono="eraser" onClick={() => void limpiar()}>Limpiar campos</Boton>
          <Boton variante="soft" icono="save" ocupado={g.manual} onClick={() => void g.guardar()}>Guardar borrador <kbd className="nt-kbd">Ctrl+S</kbd></Boton>
          <Boton variante="primary" icono="signature" ocupado={ocupado} onClick={() => void firmar()}>Firmar la nota</Boton>
        </div>
      </div>
      <aside className="nt-rail">
        <Progreso fecha={!!fecha} evol={!!evol} conteos={conteos} vitales={vitN} medico={!!medico} />
        <Medico medicos={c.medicos} valor={medico} set={(m) => { setMedico(m); sucio(); }} />
      </aside>
    </div>
  );
}
