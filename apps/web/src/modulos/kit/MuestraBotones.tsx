import { useState } from 'react';
import { Boton, BotonIcono, Contador, Icono, Interruptor, PestanasGoo, Segmentado } from '@/kit';

/** Muestra: botones, íconos, interruptor, selector segmentado, pestañas elásticas, contador y etiquetas. */
export function MuestraBotones() {
  const [pest, setPest] = useState('todos');
  const [seg, setSeg] = useState('dia');
  const [n, setN] = useState(1280);
  const [on, setOn] = useState(true);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '1rem', marginTop: '1rem' }}>
      <section className="ck-card" style={{ padding: '1.1rem' }}>
        <div className="ck-sec__head">
          <span className="ck-sec__ico">
            <Icono n="layout-grid" />
          </span>
          <h2>Botones</h2>
        </div>
        <div className="ck-actions">
          <Boton variante="primary" icono="plus">
            Nuevo paciente
          </Boton>
          <Boton variante="ghost" icono="download">
            Exportar CSV
          </Boton>
          <Boton variante="soft" icono="filter">
            Filtros
          </Boton>
          <Boton variante="ok" icono="check">
            Aprobar
          </Boton>
          <Boton variante="warn" icono="triangle-alert">
            Revisar
          </Boton>
          <Boton variante="danger" icono="trash-2">
            Eliminar cita
          </Boton>
          <Boton variante="danger-ghost">Anular</Boton>
          <Boton variante="primary" tamano="sm">
            Pequeño
          </Boton>
          <Boton variante="primary" tamano="lg">
            Grande
          </Boton>
          <Boton variante="primary" ocupado>
            Guardando…
          </Boton>
          <Boton variante="ghost" disabled>
            Deshabilitado
          </Boton>
        </div>
        <div className="ck-actions" style={{ marginTop: '.8rem' }}>
          <BotonIcono icono="pencil" etiqueta="Editar" />
          <BotonIcono icono="check" etiqueta="Aprobar" tono="ok" />
          <BotonIcono icono="clock" etiqueta="Pendiente" tono="warn" />
          <BotonIcono icono="trash-2" etiqueta="Eliminar" tono="danger" />
          <span className="ck-live">
            <span className="ck-live__dot" /> En vivo
          </span>
          <span className="ck-tag ck-tag--ok">Activo</span>
          <span className="ck-tag ck-tag--warn">Por vencer</span>
          <span className="ck-tag ck-tag--danger">Vencido</span>
          <span className="ck-tag ck-tag--info">Información</span>
          <span className="ck-tag ck-tag--viol">Otro</span>
          <span className="ck-code">PAC-2026-00001</span>
        </div>
      </section>

      <section className="ck-card" style={{ padding: '1.1rem' }}>
        <div className="ck-sec__head">
          <span className="ck-sec__ico">
            <Icono n="sliders-horizontal" />
          </span>
          <h2>Controles</h2>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '1rem' }}>
          <Interruptor etiqueta="Enviar recordatorio por WhatsApp" checked={on} onChange={(e) => setOn(e.target.checked)} />
          <Segmentado
            valor={seg}
            onCambiar={setSeg}
            opciones={[
              { valor: 'dia', titulo: 'Día', detalle: 'Citas de hoy', icono: 'calendar-days', insignia: 12 },
              { valor: 'semana', titulo: 'Semana', detalle: 'Lunes a domingo', icono: 'calendar-range', color: '#7c3aed' },
              { valor: 'mes', titulo: 'Mes', detalle: 'Vista mensual', icono: 'calendar', color: '#d97706' },
            ]}
          />
          <PestanasGoo
            etiqueta="Estados"
            activa={pest}
            onCambiar={setPest}
            pestanas={[
              { valor: 'todos', etiqueta: 'Todos', icono: 'layers', color: '#0284c7', contador: 42 },
              { valor: 'activos', etiqueta: 'Activos', icono: 'circle-check', color: '#059669', contador: 30 },
              { valor: 'vencer', etiqueta: 'Por vencer', icono: 'clock', color: '#d97706', contador: 9, aviso: 'warn' },
              { valor: 'vencidos', etiqueta: 'Vencidos', icono: 'timer-off', color: '#dc2626', contador: 0 },
            ]}
            entre={<p className="m-0 text-sm text-muted-foreground">«entre»: lo fijo bajo la barra y antes del panel (las cifras de la página).</p>}
            paneles={{ todos: <p className="m-0">Panel «Todos»</p>, activos: <p className="m-0">Panel «Activos»</p>, vencer: <p className="m-0">Panel «Por vencer»</p>, vencidos: <p className="m-0">Panel «Vencidos»</p> }}
          />
          <div className="ck-actions">
            <span className="ck-big">
              <Contador valor={n} />
            </span>
            <Boton variante="soft" icono="shuffle" onClick={() => setN(Math.round(Math.random() * 5000))}>
              Otro número
            </Boton>
          </div>
        </div>
      </section>
    </div>
  );
}
