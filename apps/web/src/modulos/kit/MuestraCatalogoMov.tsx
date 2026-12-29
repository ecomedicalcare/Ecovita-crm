import { useState } from 'react';
import { Boton, BotonIcono, CATALOGO_MOVIMIENTO, Celda, CeldaAcciones, CeldaTitulo, Fila, Lista, Modal, Panel, Tabla, toast } from '@/kit';

/** Efectos del catálogo que se pueden repetir aquí mismo (mov-1). */
type Demo = 'aparece' | 'vuelve' | 'modal' | 'panel' | 'aviso';
const DEMO: Record<string, Demo> = {
  'Aparición de pantalla': 'aparece', Escalonado: 'aparece', 'Volver a una pantalla vista': 'vuelve',
  Modal: 'modal', 'Hoja lateral': 'panel', 'Aviso (toast)': 'aviso',
};
const PIEZAS = ['Citas de hoy', 'Por cobrar', 'Estudios sin informe', 'Pacientes nuevos'];

/**
 * /kit › Movimiento: el catálogo oficial (kit/movimiento.ts) con su muestra viva. Con Movimiento apagado en Personalizar
 * o «reducir movimiento» del sistema, las muestras aparecen sin animar, como en el CRM.
 */
export function MuestraCatalogoMov() {
  const [vez, setVez] = useState(0), [clase, setClase] = useState('eco-aparece'), [capa, setCapa] = useState<'modal' | 'panel' | null>(null);
  const ver = (d: Demo) => {
    if (d === 'aparece' || d === 'vuelve') { setClase(d === 'aparece' ? 'eco-aparece' : 'eco-vuelve'); setVez((n) => n + 1); }
    else if (d === 'aviso') toast('ok', 'Guardado (demostración)');
    else setCapa(d);
  };
  return (
    <section className="ck-apilado">
      <div className="ck-card grid gap-4 p-4">
        <h3 className="ck-lbl">Muestra</h3>
        <div key={vez} className="grid grid-cols-opciones gap-2">
          {PIEZAS.map((p, i) => (
            <div key={p} className={`${clase} rounded-lg border border-border bg-hondo p-4 text-sm font-semibold`} ref={(n) => n?.style.setProperty('--eco-i', String(i))}>{p}</div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Boton icono="play" onClick={() => ver('aparece')}>Aparición con escalonado</Boton>
          <Boton icono="rotate-ccw" onClick={() => ver('vuelve')}>Volver a la pantalla</Boton>
        </div>
      </div>
      <Lista etiqueta="Catálogo de movimiento">
        <Tabla etiqueta="Catálogo de movimiento" cols="minmax(9rem,1.1fr) minmax(9rem,1.2fr) minmax(9rem,1.2fr) minmax(8rem,1fr) minmax(8rem,1fr) 6rem"
          cabeceras={['Efecto', 'Pieza', 'Duración', 'Qué se anima', 'Movimiento apagado']}>
          {CATALOGO_MOVIMIENTO.map((e) => {
            const d = DEMO[e.nombre];
            return (
              <Fila key={e.nombre}>
                <CeldaTitulo><b>{e.nombre}</b></CeldaTitulo>
                <Celda etiqueta="Pieza"><span className="font-mono text-sm">{e.pieza}</span></Celda>
                <Celda etiqueta="Duración">{e.duracion}</Celda>
                <Celda etiqueta="Qué se anima">{e.propiedad}</Celda>
                <Celda etiqueta="Movimiento apagado">{e.reducido}</Celda>
                <CeldaAcciones>{d && <BotonIcono icono="play" etiqueta={`Ver ${e.nombre.toLowerCase()}`} onClick={() => ver(d)} />}</CeldaAcciones>
              </Fila>
            );
          })}
        </Tabla>
      </Lista>
      <Modal abierto={capa === 'modal'} onCerrar={() => setCapa(null)} titulo="Modal de muestra" pie={<Boton variante="primary" onClick={() => setCapa(null)}>Cerrar</Boton>}>
        <p className="m-0">Entra en 250 ms con un rebote corto; en el celular sube como hoja.</p>
      </Modal>
      <Panel abierto={capa === 'panel'} onCerrar={() => setCapa(null)} nombre="Hoja lateral de muestra">
        <p className="m-0">Se desliza desde la derecha en 250 ms.</p>
      </Panel>
    </section>
  );
}
