import { useEffect, useState } from 'react';
import type { FirmaMedicoEval, FormEval } from '@ecovita/shared';
import { Anillo, CampoNumero, Cargando, Icono, Seleccion, fecha } from '@/kit';
import { NotaCampo, Pares } from '@/components/ecognia/Bloques';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { APOYO } from '../../clases';
import { Bloque } from '../../historia/Bloque';
import { LEER, LEER_LISTA } from '../clases';
import { firmaMedico } from '../api';
import { Seccion } from '../Seccion';
import type { Fe } from '../useFormEval';

/**
 * Médico, empresa y vigencia: médico que firma (ficha, firma y sello traídos por la API, nunca por ruta pública),
 * empresa con su ficha y vigencia en días con la línea «finaliza → vence» (corregir un dato no extiende la vigencia).
 */
const OPCIONES = [30, 60, 90, 180];
const fmt = (d: Date) => fecha(d.toLocaleDateString('en-CA'));

function Vigencia({ f, d }: { f: Fe; d: FormEval }) {
  const [otro, setOtro] = useState(!OPCIONES.includes(d.dias_vigencia) && d.dias_vigencia > 0);
  const dias = f.dias, hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const mantiene = d.estado === 'finalizado' && d.fecha_vencimiento && d.dias_vigencia === dias;
  const vence = mantiene ? new Date(`${d.fecha_vencimiento}T00:00:00`) : new Date(hoy.getTime() + dias * 864e5);
  const quedan = Math.round((vence.getTime() - hoy.getTime()) / 864e5), ini = new Date(vence.getTime() - dias * 864e5);
  const pct = mantiene ? Math.min(100, Math.max(0, (quedan / dias) * 100)) : 100;
  const n = (x: number) => `${x} día${x === 1 ? '' : 's'}`;
  return (
    <Bloque titulo="Vigencia" icono="timer">
      <p className={APOYO}>Empieza a contar el día que se firma la evaluación.</p>
      <div className="grid min-w-0 grid-cols-1 items-start gap-4 @3xl:grid-cols-3">
        <GrupoOpciones etiqueta="Tiempo de vigencia" columnas={2} className="xxs:grid-cols-1 @xl:grid-cols-4 @3xl:col-span-2">
          {OPCIONES.map((o) => <Opcion key={o} className={LEER} seleccionado={!otro && dias === o} disabled={f.ro} onClick={() => { setOtro(false); f.setDias(o); }}>{o} días</Opcion>)}
        </GrupoOpciones>
        <CampoNumero aria-label="Otra vigencia, en días" unidad="días" min={1} max={3650} placeholder={f.ro ? undefined : 'Otra cantidad'} valor={otro && dias ? dias : ''} readOnly={f.ro}
          onCambiar={(v) => { setOtro(true); f.setDias(Math.min(3650, Math.max(0, Number(v) || 0))); }} />
      </div>
      {dias > 0 && <Anillo pct={pct} tono={!mantiene ? 'neutro' : quedan < 0 ? 'peligro' : quedan <= 15 ? 'aviso' : 'ok'} centro={mantiene ? Math.max(0, quedan) : dias}
        titulo={mantiene ? (quedan < 0 ? `Vencida hace ${n(-quedan)}` : quedan === 0 ? 'Vence hoy' : `Le quedan ${n(quedan)}`) : `Vencería el ${fmt(vence)}`}
        detalle={mantiene ? `Del ${fmt(ini)} al ${fmt(vence)}` : 'Si se firma hoy'} />}
    </Bloque>
  );
}

const FIRMA = 'm-0 grid gap-1 [&_figcaption]:text-xs [&_figcaption]:text-muted-foreground [&_img]:h-20 [&_img]:max-w-full [&_img]:rounded-md [&_img]:border [&_img]:border-border [&_img]:bg-white [&_img]:object-contain [&_img]:p-2';

export function Cierre({ f, d }: { f: Fe; d: FormEval }) {
  const [img, setImg] = useState<FirmaMedicoEval | null>(null);
  const med = d.medicos.find((m) => m.id === f.medico), emp = d.empresas.find((e) => e.id === f.empresa);
  useEffect(() => { setImg(null); if (f.medico) void firmaMedico(f.medico).then(setImg).catch(() => setImg({ firma: null, sello: null, sello_forma: '' })); }, [f.medico]);
  const datosEmp: [string, string][] = !emp ? [] : [['RNC', emp.rnc], ['Teléfono', emp.telefono], ['Correo', emp.email], ['Dirección', emp.direccion],
    ['Contacto de Recursos Humanos', [emp.contacto_nombre, emp.contacto_cargo].filter(Boolean).join(' · ')], ['Correo del contacto', emp.contacto_email]];
  return (
    <Seccion id="cierre" f={f}>
      <div className="grid min-w-0 grid-cols-1 gap-6 @3xl:grid-cols-2">
        <Bloque titulo="Médico que firma" icono="user-round-check">
          <Seleccion id="ev_med" className={LEER_LISTA} aria-label="Médico que firma" ayuda="Su firma y sello salen al pie del PDF." valor={String(f.medico ?? '')} deshabilitada={f.ro}
            onCambiar={(v) => f.setMedico(Number(v) || null)} placeholder="Elige el médico" opciones={d.medicos.map((m) => ({ valor: String(m.id), etiqueta: `${m.titulo} ${m.nombre}${m.especialidad ? ` · ${m.especialidad}` : ''}` }))} />
          {!med ? !f.ro && <NotaCampo tono="aviso">Hace falta para completar y firmar.</NotaCampo> : <>
            {med.exequatur && <p className={APOYO}>Exequátur {med.exequatur}</p>}
            {!img ? <Cargando n={2} /> : img.firma || img.sello ? <div className="flex min-w-0 flex-wrap items-start gap-4">
              {img.firma && <figure className={FIRMA}><figcaption>Firma</figcaption><img src={img.firma} alt="Firma del médico" /></figure>}
              {img.sello ? <figure className={FIRMA}><figcaption>Sello</figcaption><img src={img.sello} alt="Sello del médico" /></figure> : <p className={APOYO}><Icono n="info" /> Sin sello registrado (Médicos › Firma y sello).</p>}
            </div> : <NotaCampo tono="aviso">Este médico no tiene firma digital registrada (Médicos › Firma y sello).</NotaCampo>}</>}
        </Bloque>
        {d.empresas.length > 0 && <Bloque titulo="Empresa (opcional)" icono="building-2">
          <Seleccion id="ev_emp" className={LEER_LISTA} aria-label="Empresa" ayuda="Salud ocupacional: sale en el PDF solo si aplica." valor={String(f.empresa ?? '')} deshabilitada={f.ro} onCambiar={(v) => f.setEmpresa(Number(v) || null)}
            opciones={[{ valor: '', etiqueta: 'No aplica (particular)' }, ...d.empresas.map((e) => ({ valor: String(e.id), etiqueta: e.nombre }))]} />
          {emp && <Pares items={datosEmp.filter(([, v]) => v).map(([clave, v]) => ({ clave, valor: <span className="break-all">{v}</span> }))} />}
        </Bloque>}
      </div>
      <Vigencia f={f} d={d} />
    </Seccion>
  );
}
