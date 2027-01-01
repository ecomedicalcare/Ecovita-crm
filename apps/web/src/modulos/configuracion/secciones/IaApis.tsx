import { useState } from 'react';
import { PROVEEDORES_IA, proveedorIa, type DefProveedorIa } from '@ecovita/shared';
import { Alternar, Boton, BotonEnlace, Campo, Icono, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Tarjeta } from '../empresa/piezas';
import { MarcoSeccion, useSeccion, type Seccion } from './useSeccion';
import { GastoIa, RespaldoIa } from './GastoIa';
import { MedicionBanco } from './MedicionBanco';

/**
 * ia-inf-1 (plan-informe-pacs §C3): Configuración › Inteligencia › IA y APIs, solo superadministrador. Proveedor del
 * asistente (Claude, ChatGPT o Gemini), la clave de cada uno (nunca se muestra; vacío = se conserva), el modelo, la
 * prueba de conexión con lo guardado y qué módulos usan la IA (cada uno se enciende en su propia sección).
 */
interface Usos { pacs: boolean; evaluaciones: boolean; gasto: boolean; eco: boolean; chat: boolean; servidor: boolean }
const USOS: { k: keyof Omit<Usos, 'servidor'>; t: string; d: string; ruta: string; icono: string }[] = [
  { k: 'pacs', t: 'Asistente del informe (PACS)', d: 'Redactar, revisar y chat al lado del informe', ruta: '/configuracion/servicios?s=pacs', icono: 'monitor' },
  { k: 'evaluaciones', t: 'Evaluación médica', d: '«Extraer con IA» lee audiometrías, espirometrías y análisis', ruta: '/configuracion/documentos?s=evaluaciones', icono: 'heart-pulse' },
  { k: 'gasto', t: 'Gasto Express', d: 'Lee la foto o el texto del comprobante', ruta: '/configuracion/finanzas?s=contabilidad', icono: 'zap' },
  { k: 'eco', t: 'Asistente IA', d: 'Contesta lo que el asistente no sabe, con permiso y tope', ruta: '/configuracion/inteligencia?s=asistente', icono: 'message-circle' },
  { k: 'chat', t: 'Conversaciones', d: 'Sugiere respuestas y resume lo que escribió el paciente', ruta: '/configuracion/inteligencia?s=asistente', icono: 'messages-square' },
];

const conClave = (s: Seccion, k: string, servidor: boolean) =>
  !!(s.d?.extra as { secretos?: Record<string, boolean> } | undefined)?.secretos?.[proveedorIa(k).clave] || (k === 'claude' && servidor);

function TarjetaProveedor({ s, p, elegido, servidor }: { s: Seccion; p: DefProveedorIa; elegido: boolean; servidor: boolean }) {
  const guardada = conClave(s, p.k, servidor);
  return (
    <Tarjeta icono="key-round" tinte={elegido ? 'violet' : 'blue'} titulo={`${p.t} · ${p.empresa}`} desc={p.nota}
      extra={<Insignia tono={guardada ? 'ok' : 'neutro'}>{elegido ? 'En uso · ' : ''}{guardada ? 'Clave guardada' : 'Sin clave'}</Insignia>}>
      <div className="grid gap-4 md:grid-cols-2">
        <Campo etiqueta="Clave de la API" type="password" autoComplete="new-password" spellCheck={false} value={s.b<string>(p.clave) ?? ''}
          placeholder={guardada ? '•••••••• (vacío = no cambiarla)' : 'Pégala aquí'} onChange={(e) => s.poner(p.clave, e.target.value)}
          ayuda={p.k === 'claude' && servidor ? 'El servidor ya trae una clave de Claude y manda sobre esta.' : `Se crea en ${p.consola}. Nunca se muestra después de guardarla.`} />
        <Campo etiqueta="Modelo" list={`ia-modelos-${p.k}`} spellCheck={false} value={s.b<string>(p.modelo) ?? ''} placeholder={p.modeloDef}
          onChange={(e) => s.poner(p.modelo, e.target.value)} ayuda={`De fábrica: ${p.modeloDef}. Puedes escribir otro.`} />
        <datalist id={`ia-modelos-${p.k}`}>{p.sugeridos.map((m) => <option key={m} value={m} />)}</datalist>
      </div>
    </Tarjeta>
  );
}

export function IaApis() {
  const s = useSeccion('ia');
  const [prueba, setPrueba] = useState<{ ok: boolean; msg: string } | null>(null), [ocupado, setOcupado] = useState(false);
  const probar = async () => {
    setOcupado(true); setPrueba(null);
    try { setPrueba(await api<{ ok: boolean; msg: string }>('/api/pacs/ia_verificar', { method: 'POST', body: '{}' })); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <MarcoSeccion s={s} titulo="IA y API">{() => {
      const usos = (s.d!.extra as { usos?: Usos }).usos, elegido = proveedorIa(s.b<string>('ia_proveedor'));
      const orden = [elegido, ...PROVEEDORES_IA.filter((p) => p.k !== elegido.k)];
      return <>
        <Tarjeta icono="sparkles" tinte="violet" titulo="Proveedor del asistente" desc="Con el que la IA redacta y revisa los informes">
          <Alternar className="self-start" etiqueta="Proveedor de IA" valor={elegido.k} onCambiar={(v) => s.poner('ia_proveedor', v)}
            opciones={PROVEEDORES_IA.map((p) => ({ valor: p.k, etiqueta: p.t }))} />
          <p className="m-0 flex items-start gap-2 text-xs text-muted-foreground [&>svg]:mt-0.5 [&>svg]:size-3.5 [&>svg]:flex-none">
            <Icono n="shield-check" /> En los informes, la IA recibe el tipo de estudio, la indicación, la edad, el sexo y lo que el médico escribió. Los nombres, cédulas, teléfonos y fechas que aparezcan se tapan antes de salir. Nunca recibe las imágenes, y nunca firma ni guarda sola.</p>
        </Tarjeta>
        <GastoIa s={s} />
        <RespaldoIa s={s} conClave={(k) => conClave(s, k, !!usos?.servidor)} />
        {orden.map((p) => <TarjetaProveedor key={p.k} s={s} p={p} elegido={p.k === elegido.k} servidor={!!usos?.servidor} />)}
        <Tarjeta icono="plug" tinte="emerald" titulo="Probar la conexión" desc="Una consulta mínima al proveedor con lo GUARDADO; no gasta consultas del día">
          {s.cambios.length > 0 && <p className="m-0 flex items-center gap-2 text-xs text-muted-foreground [&>svg]:size-3.5"><Icono n="info" /> Guarda primero los cambios: la prueba usa la configuración guardada.</p>}
          <Boton className="self-start" variante="soft" icono="plug" ocupado={ocupado} disabled={s.cambios.length > 0} onClick={() => void probar()}>Probar {elegido.t}</Boton>
          {prueba && <p role="status" className={cn('m-0 flex items-center gap-2 text-sm [&>svg]:size-4', prueba.ok ? 'text-ok-texto' : 'text-destructive-texto')}>
            <Icono n={prueba.ok ? 'circle-check' : 'circle-x'} /> {prueba.msg}</p>}
        </Tarjeta>
        <MedicionBanco bloqueado={s.cambios.length > 0 ? 'Guarda primero los cambios: la medición usa la configuración guardada.' : ''} />
        <Tarjeta icono="layout-grid" tinte="blue" titulo="Dónde se usa" desc="Cada módulo se enciende en su propia sección">
          <ul className="m-0 grid list-none gap-2 p-0">
            {USOS.map((u) => (
              <li key={u.k} className="flex flex-wrap items-center gap-2 rounded-md border border-border p-2 text-sm [&>svg]:size-4 [&>svg]:text-muted-foreground">
                <Icono n={u.icono} /><span className="min-w-0 flex-1"><b>{u.t}</b><small className="block text-muted-foreground">{u.d}</small></span>
                <Insignia tono={usos?.[u.k] ? 'ok' : 'neutro'}>{usos?.[u.k] ? 'Activo' : 'Inactivo'}</Insignia>
                <BotonEnlace variante="ghost" tamano="sm" href={u.ruta}>Abrir</BotonEnlace>
              </li>))}
          </ul>
        </Tarjeta>
      </>;
    }}</MarcoSeccion>
  );
}
