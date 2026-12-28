import { useRef, useState, type ReactNode } from 'react';
import type { PrepFirmaDl } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { Campo, Seleccion } from '@/components/ecognia/Campos';
import { Casilla } from '@/components/ecognia/Chips';
import { Alternar, Boton, Icono, confirmar, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { ROT, TARJETA, TITULO } from './clases';
import type { EstadoFirma } from './estado';

/**
 * Panel lateral del personal (#docFirmaSection): pasos que se marcan solos y «Firmar y guardar». Parte B (26-dic-2026):
 * piezas del kit y Tailwind (antes firma-1/2 y ci-2.css). Las clases dlf-paso, is-ok, is-opcional e is-pulso quedan
 * como gancho de «Ir a firmar» (PaginaFirma) y #dlfPuntos.is-falta lo pone guardar.ts.
 */
const PAR = ['Madre', 'Padre', 'Tutor legal', 'Cónyuge', 'Hijo/a', 'Hermano/a', 'Curador/a'];
const QUIEN = [{ valor: 'paciente', etiqueta: 'El paciente', icono: 'user-round' }, { valor: 'representante', etiqueta: 'Representante', icono: 'users' }];
const opc = (t: string) => <>{t} <small>(opcional)</small></>;

/** Un paso numerado: el círculo pasa a ✓ cuando el paso está listo; el opcional vacío va punteado. */
function Paso({ k, n, s, children }: { k: string; n: number; s: { ok: boolean; vacio: boolean }; children: ReactNode }) {
  return (
    <li data-paso={k} className={cn('dlf-paso relative grid grid-cols-paso-dl gap-2 pb-2 not-last:before:absolute not-last:before:top-8 not-last:before:bottom-0 not-last:before:left-3.25 not-last:before:w-0.5 not-last:before:rounded-full not-last:before:bg-border [&.is-pulso>span]:ring-4 [&.is-pulso>span]:ring-primary/30',
      s.ok && 'is-ok not-last:before:bg-ok/55', s.vacio && 'is-opcional')}>
      <span aria-hidden="true" className={cn('grid size-7 place-items-center rounded-full border-2 text-xs font-extrabold transition-colors [&>svg]:size-3.5',
        s.ok ? 'border-ok bg-ok text-white' : s.vacio ? 'border-dashed border-border text-muted-foreground' : 'border-primary/35 bg-primary/10 text-primary dark:text-primary-claro')}>
        {s.ok ? <Icono n="check" /> : <b>{n}</b>}</span>
      <div className="flex min-w-0 flex-col gap-2 pb-2">{children}</div>
    </li>
  );
}

export function Panel({ d, e, abrirKiosco, abrirPad, guardar }: { d: PrepFirmaDl; e: EstadoFirma; abrirKiosco: () => void; abrirPad: (q: 'paciente' | 'testigo') => void; guardar: () => Promise<unknown> }) {
  // FRM-006 (auditoría 27-dic-2026): «Firmar y guardar» no se puede pulsar otra vez mientras se confirma y se envía (un
  // segundo toque creaba otro consentimiento firmado)
  const [firmando, setFirmando] = useState(false);
  const enCurso = useRef(false);
  const firmar = () => {
    if (enCurso.current) return;
    enCurso.current = true;
    setFirmando(true);
    void guardar().finally(() => { enCurso.current = false; setFirmando(false); });
  };
  const P = e.pasos, n = (k: string) => Object.keys(P).indexOf(k) + 1;
  const est = (k: string) => { const x = P[k]!; const vacio = !x.req && (k === 'medico' ? !x.ok : !!x.vacio); return { ok: x.ok && !vacio, vacio }; };
  const repSet = (k: 'nombre' | 'par' | 'ced', v: string) => e.setRep({ ...e.rep, [k]: v });
  const tesSet = (k: 'nombre' | 'ced', v: string) => e.setTes({ ...e.tes, [k]: v });
  const marcar = (pt: string, on: boolean) => { document.getElementById('dlfPuntos')?.classList.remove('is-falta'); e.setPuntos(on ? [...e.puntos, pt] : e.puntos.filter((x) => x !== pt)); };
  const pp = e.total ? e.hechos / e.total : 0;
  const cambiarFirma = () => void confirmar({ title: '¿Cambiar la firma?', text: 'Se quita la firma registrada y puede dibujarla de nuevo.', icon: 'question', confirmButtonColor: '#dc2626', confirmButtonText: 'Sí, cambiar' })
    .then((r) => r.isConfirmed && e.setFirmaPac(''));
  return <>
    <section className={cn(TARJETA, 'border-primary/30 bg-primary/5 max-xl:-order-1')}>
      <div className="flex items-center gap-4">
        <span className="grid size-12 flex-none place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm [&>svg]:size-5"><Icono n="tablet" /></span>
        <div className="flex min-w-0 flex-col gap-1"><b className="text-base">Entregar al paciente</b>
          <small className="text-xs leading-snug text-muted-foreground">Pantalla completa: lee a su ritmo, confirma y firma. Tú sales manteniendo presionado el candado.</small></div>
      </div>
      <Boton variante="primary" icono="maximize" className="justify-center" onClick={abrirKiosco}>Empezar</Boton>
    </section>
    <section id="docFirmaSection" className={cn(TARJETA, 'scroll-mt-4 max-xl:order-1')}>
      <header className="flex flex-col gap-2">
        <h3 className={TITULO}><Icono n="signature" /> O firmar aquí con el pad</h3>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <i className={cn('block h-full origin-left rounded-full transition-transform duration-500', e.todo ? 'bg-ok' : 'bg-primary')} style={{ transform: `scaleX(${pp.toFixed(3)})` }} /></div>
        <small aria-live="polite" className={cn('text-xs font-semibold', e.todo ? 'text-ok-texto' : 'text-muted-foreground')}>{e.todo ? 'Todo listo para firmar' : `${e.hechos} de ${e.total} pasos listos`}</small>
      </header>
      <ol className="flex list-none flex-col p-0">
        <Paso k="medico" n={n('medico')} s={est('medico')}>
          <Seleccion id="medicoSelect" etiqueta={<span className={ROT}>Médico que realiza el procedimiento{!d.opc.medico_req && <small> (opcional)</small>}</span>}
            ayuda="Su firma y CMD salen en «Por la institución»." valor={e.medicoId} onCambiar={e.setMedicoId} placeholder="— Seleccionar médico —"
            opciones={[{ valor: '', etiqueta: '— Seleccionar médico —' }, ...d.medicos.map((m) => ({ valor: String(m.id), etiqueta: m.nombre }))]} />
        </Paso>
        <Paso k="quien" n={n('quien')} s={est('quien')}>
          <span className={ROT}>¿Quién firma?</span>
          <Alternar etiqueta="Quién firma" opciones={QUIEN} valor={e.tipo} className="w-full [&>button]:flex-1"
            onCambiar={(v) => { e.setTipo(v as 'paciente' | 'representante'); if (v === 'representante') window.setTimeout(() => document.getElementById('dlfRepNombre')?.focus(), 30); }} />
          {d.es_menor && <Aviso tono="aviso">Es menor de edad ({d.paciente.edad} años; la mayoría de edad es {d.opc.mayoria}): firma su madre, padre o tutor legal.</Aviso>}
          {e.esRep && <div className="flex flex-col gap-2 rounded-lg border border-dashed border-primary/40 bg-primary/5 p-4">
            <Campo etiqueta="Nombre del representante" id="dlfRepNombre" maxLength={160} autoComplete="off" value={e.rep.nombre} onChange={(x) => repSet('nombre', x.target.value)} />
            <div className="grid gap-2 sm:grid-cols-2">
              <Campo etiqueta="Parentesco o condición" id="dlfRepPar" maxLength={60} list="dlfParentescos" autoComplete="off" placeholder="Madre, tutor legal…" value={e.rep.par} onChange={(x) => repSet('par', x.target.value)} />
              <Campo etiqueta={d.opc.rep_cedula_req ? 'Cédula' : opc('Cédula')} id="dlfRepCed" maxLength={40} autoComplete="off" inputMode="numeric" value={e.rep.ced} onChange={(x) => repSet('ced', x.target.value)} />
            </div></div>}
          <datalist id="dlfParentescos">{PAR.map((p) => <option key={p} value={p} />)}</datalist>
        </Paso>
        {d.plantilla.puntos.length > 0 && <Paso k="puntos" n={n('puntos')} s={est('puntos')}>
          <fieldset id="dlfPuntos" className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0 [&.is-falta_.punto-falta]:border-destructive [&.is-falta_.punto-falta]:bg-destructive/5">
            <legend className={cn(ROT, 'mb-2')}>Confirma con el paciente <small>({e.puntos.length} de {d.plantilla.puntos.length})</small></legend>
            {d.plantilla.puntos.map((pt, i) => { const on = e.puntos.includes(pt); return (
              <Casilla key={i} amplia etiqueta={pt} checked={on} onCheckedChange={(v) => marcar(pt, v === true)}
                className={cn('rounded-lg border p-2 transition-colors [&_label]:text-sm [&_label]:leading-snug', on ? 'border-ok/50 bg-ok/10' : 'punto-falta border-border')} />); })}
          </fieldset>
        </Paso>}
        <Paso k="firma" n={n('firma')} s={est('firma')}>
          <Campo etiqueta="Nombre del paciente, como figurará" id="nombrePacienteFirma" value={e.nombre} maxLength={255} placeholder="Nombre completo" onChange={(x) => e.setNombre(x.target.value)} />
          {!e.firmaPac
            ? <button type="button" onClick={() => abrirPad('paciente')} className="flex min-h-16 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary/45 bg-primary/5 font-bold text-primary dark:text-primary-claro transition-colors hover:border-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-99 [&>svg]:size-4">
              <Icono n="pen-line" /> <span>{e.esRep ? 'Abrir pad · firma del representante' : 'Abrir pad de firma'}</span></button>
            : <div className="flex flex-col gap-2"><span className="flex items-center gap-1 text-xs font-bold text-ok-texto [&>svg]:size-3.5">Firma registrada <Icono n="circle-check" /></span>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-hoja-dl p-2">
                <img className="block max-h-15 max-w-full object-contain" src={e.firmaPac} alt="Firma" />
                <Boton variante="ghost" tamano="sm" icono="x" onClick={cambiarFirma}>Cambiar</Boton></div></div>}
        </Paso>
        {d.opc.testigo !== 'oculto' && <Paso k="testigo" n={n('testigo')} s={est('testigo')}>
          <details className={cn('group/tes rounded-lg border', P.testigo!.req ? 'border-aviso/40' : 'border-border')} open={d.opc.testigo === 'obligatorio' || undefined}>
            <summary className="flex cursor-pointer list-none items-center gap-2 p-2 text-sm font-bold [&::-webkit-details-marker]:hidden [&>svg]:size-4 [&>svg:first-child]:text-primary">
              <Icono n="eye" /> {d.opc.testigo === 'obligatorio' ? <>Testigo <small className="font-medium text-muted-foreground">(obligatorio)</small></> : <>Agregar testigo <small className="font-medium text-muted-foreground">(opcional)</small></>}
              <Icono n="chevron-down" className="ml-auto text-muted-foreground transition-transform group-open/tes:rotate-180" /></summary>
            <div className="flex flex-col gap-2 px-2 pb-2">
              <div className="grid gap-2 sm:grid-cols-2">
                <Campo etiqueta="Nombre del testigo" id="dlfTesNombre" maxLength={160} autoComplete="off" value={e.tes.nombre} onChange={(x) => tesSet('nombre', x.target.value)} />
                <Campo etiqueta="Cédula" maxLength={40} autoComplete="off" inputMode="numeric" value={e.tes.ced} onChange={(x) => tesSet('ced', x.target.value)} /></div>
              <div className="flex flex-wrap items-center gap-2">{e.tes.firma && <img className="max-h-12 max-w-38 rounded-md border border-border bg-hoja-dl px-2 py-1" src={e.tes.firma} alt="Firma del testigo" />}
                <Boton variante="soft" tamano="sm" icono="pen-line" id="dlfTesBtn" onClick={() => { if (!e.tes.nombre.trim()) { document.getElementById('dlfTesNombre')?.focus(); toast('warn', 'Escribe primero el nombre del testigo'); return; } abrirPad('testigo'); }}>
                  {e.tes.firma ? 'Cambiar firma del testigo' : 'Firma del testigo'}</Boton></div>
            </div></details>
        </Paso>}
      </ol>
      <Boton variante="primary" tamano="lg" icono="circle-check" className="min-h-12 w-full justify-center xl:sticky xl:bottom-0 xl:z-2 xl:shadow-lg" ocupado={firmando} onClick={firmar}>Firmar y guardar</Boton>
      <p className="flex items-start gap-2 text-xs leading-snug text-muted-foreground [&>svg]:mt-0.5 [&>svg]:size-3.5 [&>svg]:flex-none [&>svg]:text-primary"><Icono n="fingerprint" /> Al guardar, el texto queda congelado y sellado con una huella SHA-256 que el QR del PDF permite verificar.</p>
    </section>
  </>;
}
