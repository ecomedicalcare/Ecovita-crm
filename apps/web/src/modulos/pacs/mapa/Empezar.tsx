import { regionMapa, type RespMapaPacs, type SistemaVaso } from '@ecovita/shared';
import { useState } from 'react';
import { Alternar, Boton, confirmar, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { SeccionPacs } from '../comun/Bloques';
import * as m from './api';

/**
 * map-2a · el estudio todavía no tiene mapa. Con el servicio «Mapeo vascular» en la orden o la factura se empieza
 * directo; sin él, «Agregar mapeo» pide confirmar y queda pendiente de cobro (D3). Esta ronda dibuja miembros inferiores;
 * las demás regiones llegan en map-3 a map-5.
 */
const SISTEMAS: Record<string, SistemaVaso[]> = { ambos: ['venoso', 'arterial'], venoso: ['venoso'], arterial: ['arterial'] };

export function Empezar({ estudioId, r, puede, listo }: { estudioId: number; r: RespMapaPacs; puede: boolean; listo: () => void }) {
  const [sis, setSis] = useState('ambos'), [ocupado, setOcupado] = useState(false);
  const hab = r.habilita, region = hab?.region ?? 'mi', disponible = region === 'mi';
  const empezar = async () => {
    if (!hab) {
      const c = await confirmar({ title: '¿Agregar el mapeo vascular?', icon: 'question', confirmButtonText: 'Agregar mapeo',
        text: 'Este estudio no trae el servicio «Mapeo vascular» en su orden ni en su factura. Queda «Por facturar» en Caja: el informe se puede firmar, pero no se entrega al paciente hasta cobrarlo.' });
      if (!c.isConfirmed) return;
    }
    setOcupado(true);
    try {
      const x = await m.crearMapa(estudioId, { region, sistemas: SISTEMAS[sis] ?? ['venoso', 'arterial'], sinOrden: !hab });
      toast('ok', x.msg);
      listo();
    } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <SeccionPacs titulo="Empezar el mapa vascular" icono="route">
      {hab ? <p className="m-0 text-sm">El estudio trae el servicio <b>{hab.servicio}</b> en su {hab.origen}. Región: {regionMapa(region)?.t}.</p>
        : <Aviso tono="aviso" icono="receipt" titulo="Sin el servicio en la orden">Si lo agregas, queda «Por facturar» en Caja y el informe no se entrega hasta cobrarlo.</Aviso>}
      {disponible ? (
        <>
          <div className="grid gap-2">
            <span className="text-sm font-semibold">Qué vas a explorar</span>
            <Alternar etiqueta="Sistemas del mapa" valor={sis} onCambiar={setSis}
              opciones={[{ valor: 'ambos', etiqueta: 'Venoso y arterial' }, { valor: 'venoso', etiqueta: 'Solo venoso' }, { valor: 'arterial', etiqueta: 'Solo arterial' }]} />
            <small className="text-xs text-muted-foreground">Las etapas de lo que no explores se saltan. Venoso primero, después arterial.</small>
          </div>
          {puede ? <div><Boton variante={hab ? 'primary' : 'soft'} icono={hab ? 'play' : 'plus'} ocupado={ocupado} onClick={() => void empezar()}>{hab ? 'Empezar el mapa' : 'Agregar mapeo'}</Boton></div>
            : <p className="m-0 text-sm text-muted-foreground">Solo quien puede informar estudios empieza el mapa.</p>}
        </>
      ) : <p className="m-0 text-sm text-muted-foreground">El mapa de {regionMapa(region)?.t.toLowerCase()} llega en una próxima ronda. Por ahora está el de miembros inferiores.</p>}
    </SeccionPacs>
  );
}
