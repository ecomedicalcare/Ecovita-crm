import { useEffect, useState } from 'react';
import { ajustesAvisoSchema, type AjustesAviso } from '@ecovita/shared';
import { Campo } from '@/components/ecognia/Campos';
import { Boton, Cargando, Interruptor, toast, Vacio } from '@/kit';
import { ErrorApi } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_AJUSTES, guardarAjustes, leerAjustes } from '@/modulos/avisos/api';
import { Fila, Tarjeta } from '../empresa/piezas';

/**
 * Configuración › Notificaciones › Ajustes de los avisos: a qué hora sale el cierre del día, si llega el resumen de los
 * lunes, desde cuánto un cobro en efectivo o un descuento se avisa al momento y el horario de la clínica (fuera de él, un
 * cobro o una entrada al sistema se avisan como irregulares).
 */
export function AjustesAvisos() {
  const { datos, error } = useConsulta<AjustesAviso>(CLAVE_AJUSTES, (s) => leerAjustes(s));
  const [a, setA] = useState<AjustesAviso | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (datos) setA(datos); }, [datos]);
  const poner = (x: Partial<AjustesAviso>) => setA((v) => (v ? { ...v, ...x } : v));

  const guardar = async () => {
    if (!a) return;
    const r = ajustesAvisoSchema.safeParse(a);
    if (!r.success) { toast('error', r.error.issues[0]?.message ?? 'Revisa los ajustes.'); return; }
    setOcupado(true);
    try { await guardarAjustes(r.data); toast('ok', 'Ajustes de los avisos guardados.'); }
    catch (x) { toast('error', x instanceof ErrorApi ? x.message : 'No se pudieron guardar los ajustes.'); }
    setOcupado(false);
  };

  return (
    <Tarjeta id="cfgNtAvisosAjustes" icono="sliders-horizontal" tinte="teal" titulo="Ajustes de los avisos" desc="Hora del cierre del día y qué cuenta como fuera de lo normal"
      extra={<Boton variante="primary" icono="save" ocupado={ocupado} disabled={!a} onClick={() => void guardar()}>Guardar ajustes</Boton>}>
      {error && !a ? <Vacio icono="sliders-horizontal" titulo="No se pudieron cargar los ajustes" detalle={error} error /> : !a ? <Cargando /> : (
        <div className="grid gap-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Hora del cierre del día" type="time" value={a.cierre_hora} onChange={(e) => poner({ cierre_hora: e.target.value })}
              ayuda="Sale una vez al día, también si no hubo ventas." />
            <Campo etiqueta="Efectivo que se avisa al momento (RD$)" type="number" min={0} step={500} value={String(a.umbral_efectivo)}
              onChange={(e) => poner({ umbral_efectivo: Number(e.target.value) || 0 })} ayuda="Un cobro en efectivo desde este monto llega enseguida." />
            <Campo etiqueta="Descuento que se avisa al momento (%)" type="number" min={0} max={100} value={String(a.umbral_descuento)}
              onChange={(e) => poner({ umbral_descuento: Number(e.target.value) || 0 })} ayuda="Un descuento desde este porcentaje llega enseguida." />
            <div className="grid grid-cols-2 gap-2">
              <Campo etiqueta="La clínica abre" type="time" value={a.horario_desde} onChange={(e) => poner({ horario_desde: e.target.value })} />
              <Campo etiqueta="La clínica cierra" type="time" value={a.horario_hasta} onChange={(e) => poner({ horario_hasta: e.target.value })} />
            </div>
          </div>
          <Fila titulo="Resumen de la semana los lunes" desc="El lunes, a la hora del cierre, llega además el resumen de la semana anterior.">
            <Interruptor checked={a.resumen_semanal} onChange={(e) => poner({ resumen_semanal: e.target.checked })} aria-label="Resumen de la semana los lunes" />
          </Fila>
        </div>
      )}
    </Tarjeta>
  );
}
