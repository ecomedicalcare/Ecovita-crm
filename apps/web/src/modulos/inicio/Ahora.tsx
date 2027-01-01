import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { PERFILES_DASH, type DatosDash, type PermisoPedido } from '@ecovita/shared';
import { Boton, Icono, nf, moneyCorto, useScrollHint } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { moduloPorClave, rutaDe } from '@/marco/catalogo';
import { oculto } from './usePanel';
import { ACCESOS, COLA, FRASE, FRASE_ICO, SEC_T, urgente } from './clases';

/** «Citas de hoy…» → «citas de hoy…», pero las siglas quedan («PACS», «ARS», «e-CF»). */
const minusculaInicial = (t: string) => (/^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);

/**
 * Capa «Ahora» (plan §1 y §6b-C):
 * - la frase de estado sigue «¿Qué cambió? → ¿Por qué? → ¿Qué hago?» y sale de reglas fijas (Eco IA la redactará después
 *   con los mismos permisos); siempre trae una acción;
 * - la cola de lo urgente: cada alerta abre el lugar exacto;
 * - los accesos rápidos del perfil, solo los que el usuario puede abrir (con menos de 2, no salen).
 */
export function fraseEstado(d: DatosDash, privado: boolean): { cambio: string; porque: string; accion: string; url: string } | null {
  const ag = d.agenda?.ok ? d.agenda.d : null, fi = d.finanzas?.ok ? d.finanzas.d : null;
  const px = d.modulos?.ok ? d.modulos.d.find((m) => m.id === 'pacs') : undefined;
  const sinInforme = px?.kpis.find((k) => k.id === 'sin_informe')?.v ?? 0;
  const partes: string[] = [];
  if (ag) partes.push(`Hoy hay ${nf(ag.hoy.total)} ${ag.hoy.total === 1 ? 'cita' : 'citas'} y ${nf(ag.hoy.por_atender)} por atender.`);
  if (fi) partes.push(`Llevas ${oculto(privado, moneyCorto(fi.hoy.v))} cobrados hoy${fi.hoy.delta !== null ? ` (${fi.hoy.delta >= 0 ? '+' : ''}${nf(fi.hoy.delta, 0)} % frente a ayer)` : ''}.`);
  if (!partes.length && sinInforme) partes.push(sinInforme === 1 ? '1 estudio de PACS espera su informe.' : `${nf(sinInforme)} estudios de PACS esperan su informe.`);
  if (!partes.length) return null;
  let porque = '', accion = 'Abrir la agenda', url = '/agenda';
  const fuera = ag?.puntos.find((p) => p.k === d.rango.hoy && p.fuera);
  if (fuera) porque = fuera.fuera ?? '';
  else if (ag && ag.inasistencia.delta !== null && Math.abs(ag.inasistencia.delta) >= 3) {
    porque = `La inasistencia ${ag.inasistencia.delta > 0 ? 'subió' : 'bajó'} ${nf(Math.abs(ag.inasistencia.delta), 1)} puntos frente al período anterior (${nf(ag.inasistencia.v, 1)} %).`;
    if (ag.inasistencia.delta > 0) accion = 'Revisar los recordatorios';
  }
  // La primera alerta ya sale justo debajo, en «Lo urgente» (31-dic-2026): la frase solo la toma si no hay agenda que abrir
  if (!ag && d.alertas[0]) { porque = `${d.alertas[0].titulo}: ${d.alertas[0].valor}.`; accion = `Ver ${minusculaInicial(d.alertas[0].titulo)}`; url = d.alertas[0].url; }
  return { cambio: partes.join(' '), porque, accion, url };
}

export function FraseEstado({ d, privado }: { d: DatosDash; privado: boolean }) {
  const ir = useNavigate(), f = fraseEstado(d, privado);
  // Sin un porqué, la frase solo repetía las cifras de «Hoy» y del pulso (SIS-2, 31-dic-2026): sale cuando explica algo
  if (!f || !f.porque) return null;
  return (
    <section className={FRASE} aria-label="Resumen de ahora">
      <span className={FRASE_ICO} aria-hidden="true"><Icono n="activity" /></span>
      <p><b>{f.cambio}</b>{f.porque && <> <span>{f.porque}</span></>}</p>
      {/* «Abrir la agenda» ya está en la tarjeta «Hoy»: la frase solo trae botón cuando lleva a otro lugar (31-dic-2026) */}
      {f.accion !== 'Abrir la agenda' && <Boton variante="ghost" tamano="sm" icono="arrow-right" className="h-auto min-h-10 max-w-full pointer-coarse:min-h-12 text-start whitespace-normal" onClick={() => ir(f.url)}>{f.accion}</Boton>}
    </section>
  );
}

/** Con las flechas del kit (useScrollHint) a los lados cuando no caben todas: en pantallas chicas se veían cortadas. */
export function ColaUrgente({ d }: { d: DatosDash }) {
  const ir = useNavigate();
  const host = useRef<HTMLDivElement>(null), fila = useRef<HTMLUListElement>(null);
  const pista = useScrollHint(fila, host, { empujon: false });
  useEffect(() => { pista.current?.actualizar(); }, [d.alertas.length, pista]);
  if (!d.alertas.length) return null;
  return (
    <section aria-label="Lo urgente">
      <h2 className={SEC_T}><Icono n="bell" />Lo urgente <small>{d.alertas.length}</small></h2>
      <div ref={host} className="relative">
      <ul ref={fila} className={COLA}>
        {d.alertas.map((a) => (
          <li key={a.titulo}>
            <button type="button" className={urgente(a.nivel)} onClick={() => ir(a.url)}>
              <Icono n={a.icono} /><b>{a.valor}</b><span>{a.titulo}{a.detalle && <small>{a.detalle}</small>}</span><Icono n="arrow-right" />
            </button>
          </li>
        ))}
      </ul>
      </div>
    </section>
  );
}

export function Accesos({ d }: { d: DatosDash }) {
  const { puede } = useAuth(), ir = useNavigate();
  // Con las flechas del kit cuando no caben (ESP-9): en el celular el tercer botón quedaba cortado sin pista
  const host = useRef<HTMLDivElement>(null), fila = useRef<HTMLUListElement>(null);
  const pista = useScrollHint(fila, host, { empujon: false });
  const lista = PERFILES_DASH[d.perfil.id].accesos.map((k) => moduloPorClave.get(k)).filter((m): m is NonNullable<typeof m> => {
    if (!m || m.soon || !m.u) return false;
    const p = m.p;
    return !p || (Array.isArray(p) ? p : [p]).some((x) => puede(x as PermisoPedido));
  });
  useEffect(() => { pista.current?.actualizar(); }, [lista.length, pista]);
  if (lista.length < 2) return null;
  // Botones con su nombre en una fila deslizable (31-dic-2026): el dock solo mostraba el nombre al pasar el mouse, y en
  // táctil quedaban íconos sin texto; en el celular partía en dos filas con un ícono suelto
  return (
    <nav aria-label="Accesos rápidos" className="print:hidden">
      <div ref={host} className="relative">
        <ul ref={fila} className={ACCESOS}>
          {lista.map((m) => <li key={m.k}><Boton variante="ghost" icono={m.i} onClick={() => ir(rutaDe(m))}>{m.l}</Boton></li>)}
        </ul>
      </div>
    </nav>
  );
}
