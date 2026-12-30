import { useEffect, useState } from 'react';
import { TEMAS_AVISO, temaAviso, type FrecuenciaAviso, type MisAvisos as Datos, type SuscripcionAviso } from '@ecovita/shared';
import { Boton, BotonEnlace, Cargando, toast, Vacio } from '@/kit';
import { ErrorApi } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_MIOS, guardarMios, leerMios, probarAviso } from '../../avisos/api';
import { FilaTema } from '../../avisos/FilaTema';
import { AYUDA, Caja, PIE } from '../piezas';
import { Canales } from './Canales';

/**
 * Perfil › Avisos (av-1, plan docs/plan-avisos-tiempo-real.md): cada persona elige qué avisos recibe y cada cuánto,
 * solo entre los temas que sus permisos le dan, y por dónde: correo y notificación en el celular (av-2); WhatsApp, con el
 * teléfono verificado, en av-3.
 */
type Estado = Record<string, { activo: boolean; frecuencia: FrecuenciaAviso }>;
const desde = (subs: SuscripcionAviso[], temas: string[]): Estado =>
  Object.fromEntries(temas.map((t) => {
    const s = subs.find((x) => x.tema === t && x.activo) ?? subs.find((x) => x.tema === t);
    return [t, { activo: !!s?.activo, frecuencia: s?.frecuencia ?? temaAviso(t)!.frecuencia }];
  }));
type Canal = 'correo' | 'push' | 'whatsapp';
/** Canales elegidos: los que tienen algún aviso activo; sin ninguno, correo (el que ya funciona en todos lados). */
const canalesDe = (subs: SuscripcionAviso[]): Record<Canal, boolean> => {
  const usa = (c: Canal) => subs.some((s) => s.canal === c && s.activo);
  return usa('correo') || usa('push') || usa('whatsapp') ? { correo: usa('correo'), push: usa('push'), whatsapp: usa('whatsapp') } : { correo: true, push: false, whatsapp: false };
};

export function MisAvisos() {
  const { datos: d, error } = useConsulta<Datos>(CLAVE_MIOS, (s) => leerMios(s));
  const [e, setE] = useState<Estado>({});
  const [canales, setCanales] = useState<Record<Canal, boolean>>({ correo: true, push: false, whatsapp: false });
  const [ocupado, setOcupado] = useState<'' | 'guardar' | 'prueba'>('');
  useEffect(() => { if (d) { setE(desde(d.suscripciones, d.temas)); setCanales(canalesDe(d.suscripciones)); } }, [d]);

  if (error && !d) return <Vacio icono="bell-off" titulo="No se pudieron cargar tus avisos" detalle={error} error />;
  if (!d) return <Cargando />;
  const temas = TEMAS_AVISO.filter((t) => d.temas.includes(t.clave));
  const poner = (t: string, x: Partial<Estado[string]>) => setE((v) => ({ ...v, [t]: { ...v[t]!, ...x } }));

  const guardar = async () => {
    setOcupado('guardar');
    try {
      // Cada canal elegido lleva los mismos temas; por WhatsApp solo salen lo urgente y el cierre (lo decide el servidor)
      const elegidos = (['correo', 'push', 'whatsapp'] as const).filter((c) => canales[c]);
      await guardarMios([...Object.entries(e).flatMap(([tema, x]) => elegidos.map((canal) => ({ tema, canal, frecuencia: x.frecuencia, activo: x.activo })))]);
      toast('ok', 'Tus avisos quedaron guardados.');
    } catch (x) { toast('error', x instanceof ErrorApi ? x.message : 'No se pudieron guardar tus avisos.'); }
    setOcupado('');
  };
  const probar = async () => {
    setOcupado('prueba');
    try {
      const r = await probarAviso();
      toast(r.ok ? 'ok' : 'error', r.ok ? `Te enviamos una prueba por ${r.por?.join(' y ') ?? 'correo'}.` : r.error ?? 'No se pudo enviar la prueba.');
    } catch (x) { toast('error', x instanceof ErrorApi ? x.message : 'No se pudo enviar la prueba.'); }
    setOcupado('');
  };

  if (!temas.length) return <Vacio icono="bell" titulo="Aún no tienes avisos disponibles" detalle="Los avisos de cobros, caja, asistencia y seguridad se dan por persona. Pídele a un administrador el permiso en Usuarios › Permisos › Avisos al celular." />;
  return (
    <Caja titulo="Avisos al celular" icono="bell-ring" color="var(--ck-acc)"
      ayuda="Elige qué te avisa Ecognia, cada cuánto y por dónde. Las irregularidades siempre salen al momento."
      extra={<BotonEnlace variante="ghost" icono="activity" href="/en-vivo">Ver en vivo</BotonEnlace>}>
      <Canales correo={canales.correo} push={canales.push} whatsapp={canales.whatsapp} direccion={d.correo} telefono={d.telefono}
        onCorreo={(v) => setCanales((c) => ({ ...c, correo: v }))} onPush={(v) => setCanales((c) => ({ ...c, push: v }))}
        onWhatsapp={(v) => setCanales((c) => ({ ...c, whatsapp: v }))} />
      <ul className="m-0 grid list-none p-0">
        {temas.map((t) => e[t.clave] && <FilaTema key={t.clave} tema={t} activo={e[t.clave]!.activo} frecuencia={e[t.clave]!.frecuencia}
          onActivo={(v) => poner(t.clave, { activo: v })} onFrecuencia={(f) => poner(t.clave, { frecuencia: f })} />)}
      </ul>
      <p className={AYUDA}>«Cada hora» junta en un solo correo lo de la hora que terminó. «En el cierre del día» lo trae dentro del cierre automático.</p>
      <div className={PIE}>
        <Boton variante="ghost" icono="send" ocupado={ocupado === 'prueba'} disabled={!!ocupado} onClick={() => void probar()}>Enviar una prueba</Boton>
        <Boton variante="primary" icono="check" ocupado={ocupado === 'guardar'} disabled={!!ocupado} onClick={() => void guardar()}>Guardar avisos</Boton>
      </div>
    </Caja>
  );
}
