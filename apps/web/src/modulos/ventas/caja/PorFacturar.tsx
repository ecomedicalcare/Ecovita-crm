import { useState } from 'react';
import { Alternar, BarraHerramientas, BotonEnlace, Celda, CeldaAcciones, CeldaTitulo, Fila, Icono, Lista, Tabla } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { SUB, TITULO } from '../clases';
import { colsCaja } from './columnas';

/**
 * fin-13e · «Por facturar»: lo que se atendió sin factura (urgencias con permiso y motivo). «Pendientes» es lo que falta
 * facturar, del más viejo al más nuevo; «Del día» es el listado diario para el superadmin y quien revisa la caja (pendiente
 * o ya facturado). Se factura desde la cita: Agenda › Cobrar con «Emitir factura». El mapeo vascular agregado durante un
 * estudio (map-2b) se factura aparte: «Facturar el mapeo» abre la factura con el paciente y su ítem.
 */
const fh = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)} ${f.slice(11, 16)}`;

export function PorFacturar() {
  const [vista, setVista] = useState<'pendientes' | 'hoy'>('pendientes');
  const { datos: d } = useConsulta(api.clavePorFacturar(vista), () => api.porFacturar(api.clavePorFacturar(vista)), { mantener: true, cadaMs: 60_000 });
  if (!d || (!d.pendientes && vista === 'pendientes' && !d.items.length)) return null;
  return (
    <Lista etiqueta="Por facturar">
      <BarraHerramientas>
        <h2 className={TITULO}><Icono n="file-clock" /> Por facturar{d.pendientes ? <Insignia tono="aviso">{d.pendientes}</Insignia> : null}</h2>
        <Alternar etiqueta="Qué mostrar" valor={vista} onCambiar={(v) => setVista(v as 'pendientes' | 'hoy')}
          opciones={[{ valor: 'pendientes', etiqueta: 'Pendientes' }, { valor: 'hoy', etiqueta: 'Del día' }]} />
      </BarraHerramientas>
      {!d.items.length ? <Vacio icono="file-check" titulo={vista === 'hoy' ? 'Hoy no se atendió nada sin factura' : 'Nada por facturar'} />
        : <Tabla etiqueta="Atendido sin factura" cols={colsCaja} cabeceras={['Paciente', 'Servicio', 'Motivo', 'Factura']}>
          {d.items.map((x) => <Fila key={x.id}>
            <CeldaTitulo><b>{x.paciente.nombre}</b><small>{fh(x.fecha)}{x.dias > 0 ? ` · hace ${x.dias} día${x.dias === 1 ? '' : 's'}` : ' · hoy'}</small></CeldaTitulo>
            <Celda etiqueta="Servicio"><b>{x.estudio || x.servicio}</b><small className={SUB}>{x.servicio}{x.registro ? ` · ${x.registro}` : ''}</small></Celda>
            <Celda etiqueta="Motivo">{x.urgente && <Insignia tono="peligro">Urgente</Insignia>}<span>{x.motivo}</span><small className={SUB}>Autorizó {x.autorizo || 'sin dato'}</small></Celda>
            <Celda etiqueta="Factura">{x.factura ? <Insignia tono="ok">{x.factura}</Insignia> : <Insignia tono="aviso">Por facturar</Insignia>}</Celda>
            <CeldaAcciones>{x.mapeo && !x.factura
              ? <BotonEnlace tamano="sm" icono="receipt" href={`/ventas/nueva?paciente=${x.paciente.id}&item=${x.mapeo.item_id}&q=${encodeURIComponent(x.estudio)}`}>Facturar el mapeo</BotonEnlace>
              : x.cita_id && <BotonEnlace tamano="sm" icono="calendar-days" href={`/agenda?cita=${x.cita_id}`}>{x.factura ? 'Ver cita' : 'Facturar en la cita'}</BotonEnlace>}</CeldaAcciones>
          </Fila>)}
        </Tabla>}
    </Lista>
  );
}
