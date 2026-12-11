import { useState } from 'react';
import { Boton, BotonIcono, Interruptor } from '@/kit';
import { Casilla, GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { Estado, Pieza } from './Estado';

const PAGOS = [
  { v: 'efectivo', t: 'Efectivo', i: 'banknote' },
  { v: 'tarjeta', t: 'Tarjeta', i: 'credit-card' },
  { v: 'transferencia', t: 'Transferencia', i: 'landmark' },
];

/** Boton y BotonIcono: cada variante y cada estado (normal, pequeño, grande, ocupado, deshabilitado). */
export function MuestraBotonesEstados() {
  return (
    <Pieza
      titulo="Botón"
      nota="Una sola pieza (<Boton>); las variantes cambian el tono y el acento sale de la paleta. Un solo botón principal por tarjeta."
    >
      <Estado nombre="Principal · normal, ocupado y deshabilitado">
        <Boton variante="primary" icono="plus">
          Nuevo paciente
        </Boton>
        <Boton variante="primary" ocupado>
          Guardando…
        </Boton>
        <Boton variante="primary" disabled>
          Guardar
        </Boton>
      </Estado>
      <Estado nombre="Secundario (ghost) y suave (soft)">
        <Boton variante="ghost" icono="download">
          Exportar
        </Boton>
        <Boton variante="soft" icono="filter">
          Filtros
        </Boton>
        <Boton variante="ghost" disabled>
          Deshabilitado
        </Boton>
      </Estado>
      <Estado nombre="Semánticos: listo, revisar, peligro y anular">
        <Boton variante="ok" icono="check">
          Aprobar
        </Boton>
        <Boton variante="warn" icono="triangle-alert">
          Revisar
        </Boton>
        <Boton variante="danger" icono="trash-2">
          Eliminar
        </Boton>
        <Boton variante="danger-ghost">Anular</Boton>
      </Estado>
      <Estado nombre="Tamaños: pequeño, normal y grande">
        <Boton variante="ghost" tamano="sm">
          Pequeño
        </Boton>
        <Boton variante="ghost">Normal</Boton>
        <Boton variante="ghost" tamano="lg">
          Grande
        </Boton>
      </Estado>
      <Estado nombre="Botón de ícono (con nombre para el lector) y sus tonos">
        <BotonIcono icono="pencil" etiqueta="Editar" />
        <BotonIcono icono="check" etiqueta="Aprobar" tono="ok" />
        <BotonIcono icono="clock" etiqueta="Pendiente" tono="warn" />
        <BotonIcono icono="trash-2" etiqueta="Eliminar" tono="danger" />
      </Estado>
      <Estado nombre="Clase vieja ck-btn (puente de la fase 2): se ve igual">
        <button type="button" className="ck-btn ck-btn--primary">
          Principal
        </button>
        <button type="button" className="ck-btn ck-btn--ghost">
          Secundario
        </button>
        <button type="button" className="ck-btn ck-btn--ghost" disabled>
          Deshabilitado
        </button>
      </Estado>
    </Pieza>
  );
}

/** Casilla, Opcion en GrupoOpciones (una o varias) e Interruptor, con sus estados. */
export function MuestraOpcionesEstados() {
  const [casilla, setCasilla] = useState(true);
  const [pago, setPago] = useState('efectivo');
  const [varios, setVarios] = useState<string[]>(['efectivo', 'tarjeta']);
  const [on, setOn] = useState(true);
  const alterna = (v: string) => setVarios((l) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]));
  return (
    <Pieza
      titulo="Opciones"
      nota="Casilla para sí o no en un formulario, Opcion para elegir entre varias a la vista e Interruptor para encender o apagar algo al instante."
    >
      <Estado nombre="Casilla · marcada, sin marcar y deshabilitada">
        <div className="flex flex-col gap-2">
          <Casilla
            etiqueta="Enviar la factura por correo"
            checked={casilla}
            onCheckedChange={(v) => setCasilla(v === true)}
          />
          <Casilla etiqueta="Paciente asegurado" ayuda="Pide el número de afiliado." checked={false} />
          <Casilla etiqueta="Cerrada por el sistema" checked disabled />
        </div>
      </Estado>
      <Estado nombre="Interruptor · encendido, apagado y deshabilitado">
        <div className="flex flex-col gap-2">
          <Interruptor etiqueta="Recordatorio por WhatsApp" checked={on} onChange={(e) => setOn(e.target.checked)} />
          <Interruptor etiqueta="Recordatorio por correo" checked={false} readOnly />
          <Interruptor etiqueta="Firma obligatoria" checked disabled readOnly />
        </div>
      </Estado>
      <Estado nombre="Opcion · una sola (radio)">
        <GrupoOpciones etiqueta="Forma de pago" columnas={2} className="w-full">
          {PAGOS.map((p) => (
            <Opcion key={p.v} icono={p.i} seleccionado={pago === p.v} onClick={() => setPago(p.v)}>
              {p.t}
            </Opcion>
          ))}
        </GrupoOpciones>
      </Estado>
      <Estado nombre="Opcion · varias (casillas), con detalle y una deshabilitada">
        <GrupoOpciones etiqueta="Formas de pago aceptadas" multiple columnas={2} className="w-full">
          {PAGOS.map((p) => (
            <Opcion
              key={p.v}
              multiple
              icono={p.i}
              detalle={p.v === 'transferencia' ? 'No disponible hoy' : undefined}
              disabled={p.v === 'transferencia'}
              seleccionado={varios.includes(p.v)}
              onClick={() => alterna(p.v)}
            >
              {p.t}
            </Opcion>
          ))}
        </GrupoOpciones>
      </Estado>
    </Pieza>
  );
}
