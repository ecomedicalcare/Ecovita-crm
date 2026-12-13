import { useState } from 'react';
import { abrirMenu, AccionesCabecera, Boton, BotonIcono, confirmar, Icono, Modal, Panel, toast } from '@/kit';
import { Campo, CampoArea, Seleccion } from '@/components/ecognia/Campos';
import { Formulario, SeccionFormulario, useSalirSinGuardar } from '@/components/ecognia/Formulario';

/** Muestra: modal con formulario, panel lateral, avisos de los cinco tipos y diálogo de confirmación. */
export function MuestraCapas() {
  const [modal, setModal] = useState(false);
  const [panel, setPanel] = useState(false);
  const [sucio, setSucio] = useState(false);
  const [categoria, setCategoria] = useState('insumos');
  const salir = useSalirSinGuardar(sucio);
  const cerrarModal = () => (setModal(false), setSucio(false));

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '1rem', marginTop: '1rem' }}>
      {/* AccionesCabecera (app-7 P4): en el celular solo la principal y «⋯»; en tablet y escritorio, todas */}
      <section className="ck-card" style={{ padding: '1.1rem' }}>
        <header className="ck-header">
          <div><h2 className="ck-title">Acciones del encabezado</h2><p className="ck-sub">Achica la ventana: en el celular solo queda la acción principal y el resto pasa a «⋯».</p></div>
          <AccionesCabecera celular={[{ ico: 'file-chart-column', txt: 'Reportes', fn: () => toast('info', 'Reportes') }, { ico: 'download', txt: 'Exportar', fn: () => toast('info', 'Exportar') }]}
            mas={[{ ico: 'settings', txt: 'Ajustes', fn: () => toast('info', 'Ajustes') }]}>
            <Boton variante="ghost" icono="file-chart-column" onClick={() => toast('info', 'Reportes')}>Reportes</Boton>
            <Boton variante="ghost" icono="download" onClick={() => toast('info', 'Exportar')}>Exportar</Boton>
            <Boton variante="primary" icono="plus" onClick={() => toast('ok', 'Nuevo')}>Nuevo</Boton>
          </AccionesCabecera>
        </header>
      </section>
      <section className="ck-card" style={{ padding: '1.1rem' }}>
        <div className="ck-sec__head">
          <span className="ck-sec__ico">
            <Icono n="layers" />
          </span>
          <h2>Capas y avisos</h2>
        </div>
        <div className="ck-actions">
          <Boton variante="primary" icono="plus" onClick={() => setModal(true)}>
            Abrir modal
          </Boton>
          <Boton variante="ghost" icono="panel-right" onClick={() => setPanel(true)}>
            Abrir panel
          </Boton>
          <Boton variante="soft" onClick={() => toast('ok', 'Cambios guardados')}>
            Aviso OK
          </Boton>
          <Boton variante="soft" onClick={() => toast('error', 'No se pudo guardar')}>
            Aviso error
          </Boton>
          <Boton variante="soft" onClick={() => toast('info', 'Hay 3 citas nuevas', { accion: { txt: 'Ver', fn: () => undefined } })}>
            Aviso con acción
          </Boton>
          <Boton variante="soft" onClick={() => toast('warn', 'El certificado vence mañana')}>
            Aviso advertencia
          </Boton>
          <Boton variante="soft" onClick={() => toast('live', 'Actualizado en vivo')}>
            Aviso en vivo
          </Boton>
          <Boton
            variante="danger-ghost"
            icono="trash-2"
            onClick={async () => {
              const r = await confirmar({ title: '¿Enviar a la papelera?', text: 'Podrás restaurarlo desde la Papelera.', confirmButtonText: 'Sí, enviar', confirmButtonColor: 'danger' });
              if (r.isConfirmed) toast('ok', 'Enviado a la papelera');
            }}
          >
            Confirmar
          </Boton>
          <Boton
            variante="ghost"
            icono="pencil"
            onClick={async () => {
              const r = await confirmar({
                title: 'Motivo de la anulación',
                icon: 'question',
                input: 'text',
                inputLabel: 'Motivo',
                inputPlaceholder: 'Escribe al menos 5 letras',
                inputValidator: (v) => (v.trim().length < 5 ? 'Escribe al menos 5 letras.' : null),
                confirmButtonText: 'Anular',
                confirmButtonColor: '#dc2626',
              });
              if (r.isConfirmed) toast('ok', `Anulada: ${String(r.value)}`);
            }}
          >
            Confirmar con campo
          </Boton>
        </div>
      </section>

      <Modal
        abierto={modal}
        onCerrar={cerrarModal}
        antesDeCerrar={salir}
        icono="package"
        titulo="Nuevo artículo"
        subtitulo="Así se ve un modal con formulario."
        pie={
          <div className="ck-modal__foot-r">
            <BotonIcono
              icono="ellipsis"
              etiqueta="Más acciones"
              onClick={(e) =>
                abrirMenu(e.currentTarget, [
                  { txt: 'Duplicar', ico: 'copy', fn: () => toast('ok', 'Duplicado') },
                  {
                    txt: 'Descartar borrador',
                    ico: 'trash-2',
                    danger: true,
                    fn: async () => {
                      const r = await confirmar({ title: '¿Descartar el borrador?', text: 'Se perderá lo escrito.', confirmButtonText: 'Descartar', confirmButtonColor: 'danger' });
                      if (r.isConfirmed) cerrarModal();
                    },
                  },
                ])
              }
            />
            <Boton variante="ghost" onClick={async () => (await salir()) && cerrarModal()}>
              Cancelar
            </Boton>
            <Boton type="submit" form="kit-articulo" variante="primary" icono="save">
              Guardar
            </Boton>
          </div>
        }
      >
        <Formulario id="kit-articulo" onSucio={setSucio} onGuardar={() => (toast('ok', 'Guardado'), cerrarModal())}>
          <SeccionFormulario titulo="Identificación" columnas={2}>
            <Campo name="nombre" etiqueta="Nombre" obligatorio placeholder="Ej.: Guantes de nitrilo" ayuda="Como aparecerá en la lista." data-autofocus />
            <Seleccion
              name="categoria"
              etiqueta="Categoría"
              valor={categoria}
              onCambiar={setCategoria}
              opciones={[
                { valor: 'insumos', etiqueta: 'Insumos' },
                { valor: 'medicamentos', etiqueta: 'Medicamentos' },
              ]}
            />
          </SeccionFormulario>
          <SeccionFormulario titulo="Contacto del proveedor" columnas={2}>
            <Campo name="email" type="email" etiqueta="Correo" />
            <Campo name="telefono" type="tel" etiqueta="Teléfono" />
            <CampoArea name="notas" etiqueta="Notas" maxLength={300} className="sm:col-span-2" />
          </SeccionFormulario>
        </Formulario>
      </Modal>

      <Panel
        abierto={panel}
        onCerrar={() => setPanel(false)}
        antetitulo="Kardex del artículo"
        iconoAntetitulo="clipboard-list"
        nombre="Guantes de nitrilo talla M"
        meta={
          <>
            <span>
              <Icono n="hash" /> INS-0042
            </span>
            <span>
              <Icono n="boxes" /> 120 unidades
            </span>
          </>
        }
        acento="#7c3aed"
        ancho
        pie={
          <Boton variante="primary" icono="package-plus" onClick={() => setPanel(false)}>
            Registrar entrada
          </Boton>
        }
      >
        <section>
          <h4>
            <Icono n="info" /> Datos
          </h4>
          <div className="ck-kvgrid">
            <div className="ck-kv">
              <span>Proveedor</span>
              <b>Proveedor de prueba</b>
            </div>
            <div className="ck-kv">
              <span>Último movimiento</span>
              <b>hace 3 días</b>
            </div>
            <div className="ck-kv ck-kv--wide">
              <span>Ubicación</span>
              <b>Almacén principal, estante B</b>
            </div>
          </div>
        </section>
      </Panel>
    </div>
  );
}
