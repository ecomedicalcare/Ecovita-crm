import { Cargando, FalloLinea } from '@/kit';
import { cn } from '@/lib/utils';
import { Insignia } from '@/components/ecognia/Insignias';
import { NotaCampo } from '@/components/ecognia/Bloques';
import { AVI } from '../clasesPaneles';
import { useEffect, useState } from 'react';
import type { OpcionesAgenda } from '@ecovita/shared';
import { Link } from 'react-router-dom';
import { Boton, Icono, Interruptor, Panel, confirmar, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_AVISOS, avisos, enviar, type Disparo } from '../api';

/**
 * Avisos y recordatorios de la Agenda: el interruptor del corte y el estado de los canales. Recordatorios, momentos y
 * plantillas se configuran en Communication Hub › Notificaciones (una sola fuente). El interruptor «Envíos automáticos de
 * Ecognia» queda APAGADO hasta el día del corte, para que ningún paciente reciba dos recordatorios.
 */
interface Props { abierto: boolean; op: OpcionesAgenda; onCerrar: () => void }

export function PanelAvisos({ abierto, op, onCerrar }: Props) {
  const { datos, error, recargar } = useConsulta(CLAVE_AVISOS, avisos, { activa: abierto });
  const [esq, setEsq] = useState<Disparo[]>([]);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (datos) setEsq(datos.esquema); }, [datos]);
  const conf = op.perm.configurar;
  const guardar = async (accion: string, cuerpo: Record<string, unknown>) => {
    setOcupado(true);
    try { toast('ok', (await enviar(accion, cuerpo)).msg); } catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo guardar el cambio de avisos. Vuelve a intentarlo.'); } finally { setOcupado(false); }
  };
  const interruptor = async (v: boolean) => {
    if (v) {
      const x = await confirmar({ title: '¿Encender los envíos automáticos de Ecognia?', icon: 'warning', confirmButtonText: 'Sí, ningún otro sistema los envía', confirmButtonColor: '#dc2626',
        html: 'Hazlo <b>solo el día del corte</b>, cuando ningún otro sistema envíe recordatorios. Si dos sistemas envían, cada paciente recibirá dos recordatorios.' });
      if (!x.isConfirmed) return;
    }
    await guardar('avisos_guardar', { automaticos: v });
  };
  const d = datos;

  return (
    <Panel abierto={abierto} onCerrar={onCerrar} antetitulo="Agenda" iconoAntetitulo="send" nombre="Avisos y recordatorios" ancho
      meta={<span>{d ? (d.automaticos ? 'Envíos automáticos ENCENDIDOS en Ecognia' : 'Envíos automáticos apagados hasta el día del corte') : 'Correo, SMS y WhatsApp al paciente'}</span>}>
      {error && !d ? <FalloLinea mensaje={error} onReintentar={recargar} /> : !d ? <Cargando /> : (
        <div className={AVI.raiz}>
          <div className={AVI.corte(!!d.automaticos)}>
            <Icono n={d.automaticos ? 'zap' : 'circle-pause'} />
            <div><b>Envíos automáticos de Ecognia</b><small>{d.automaticos ? 'Ecognia envía los recordatorios programados. Asegúrate de que ningún otro sistema lo haga.' : 'Apagados a propósito hasta el día del corte.'}</small></div>
            <Interruptor etiqueta="" aria-label="Envíos automáticos de Ecognia" checked={d.automaticos} disabled={!conf || ocupado} onChange={(e) => void interruptor(e.target.checked)} />
          </div>
          <Link className={cn('rounded-2xl border border-border bg-card shadow-sm', AVI.hub)} to="/configuracion/hub?s=notificaciones" onClick={onCerrar}><span><Icono n="message-circle" /></span>
            <span><b>Recordatorios, momentos del viaje y plantillas</b><small>{esq.filter((x) => x.activo).length} recordatorio(s) activos · se configuran en Centro de comunicaciones › Notificaciones, con la vista previa real y la prueba de cada canal.</small></span><Icono n="arrow-right" /></Link>
          {(
            <section className={AVI.seccion}>
              <ul className={AVI.canales}>
                {([['correo', 'Correo (SMTP)', 'mail'], ['sms', 'SMS (Twilio)', 'smartphone'], ['whatsapp', 'WhatsApp (WATI)', 'message-circle']] as const).map(([k, l, ico]) => {
                  const n = d.mes.filter((m) => (k === 'correo' ? m.canal === 'email' : m.canal === k));
                  return <li key={k}><Icono n={ico} /><b>{l}</b><Insignia tono={d[k] ? 'ok' : 'aviso'}>{d[k] ? 'Configurado' : 'Sin configurar'}</Insignia>
                    <small>Últimos 30 días: {n.filter((m) => m.estado !== 'fallido').reduce((a, m) => a + m.n, 0)} enviados{n.some((m) => m.estado === 'fallido') ? ` · ${n.filter((m) => m.estado === 'fallido').reduce((a, m) => a + m.n, 0)} no llegaron` : ''}</small></li>;
                })}
              </ul>
              <NotaCampo><Icono n="shield" /> Las claves de cada servicio (SMTP, Twilio, WATI) se guardan en Configuraciones y nunca se muestran aquí.</NotaCampo>
              {conf && <div className={AVI.resumen}>
                <span><b>Resumen diario al administrador</b><small>Citas confirmadas de hoy por los canales elegidos en Configuraciones. La prueba no cuenta como el envío del día.</small></span>
                <Boton variante="ghost" tamano="sm" icono="send" ocupado={ocupado} onClick={() => void guardar('resumen_diario_prueba', {})}>Enviar de prueba ahora</Boton>
              </div>}
            </section>
          )}
        </div>
      )}
    </Panel>
  );
}
