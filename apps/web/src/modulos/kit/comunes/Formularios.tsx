import { useState } from 'react';
import { Boton, toast } from '@/kit';
import { Campo, CampoArea, Seleccion } from '@/components/ecognia/Campos';
import { AccionesFormulario, Formulario, SeccionFormulario, useSalirSinGuardar } from '@/components/ecognia/Formulario';
import { Bloque } from '../primitivas/Bloque';

/** ui-4 D2: el formulario de página (fuera de un modal). El de modal está en «Modal, panel y avisos». */
export function Formularios() {
  const [sucio, setSucio] = useState(false);
  const [seguro, setSeguro] = useState('');
  const salir = useSalirSinGuardar(sucio);
  return (
    <Bloque
      origen="components/ecognia/Formulario"
      ancho
      titulo="Formulario"
      nota="Secciones con título y la etiqueta arriba de cada campo. Cada campo se revisa al salir; al guardar, el foco va al primer error. Avisa si sales sin guardar. Una sola acción principal, fija abajo en el celular."
      nueva={
        <Formulario
          onSucio={setSucio}
          onReset={() => setSeguro('')}
          onGuardar={async () => {
            await new Promise((r) => setTimeout(r, 400));
            toast('ok', 'Paciente guardado');
          }}
        >
          <SeccionFormulario
            titulo="Datos del paciente"
            descripcion="Los marcados con * son obligatorios."
            columnas={2}
          >
            <Campo name="nombres" etiqueta="Nombres" obligatorio autoComplete="given-name" />
            <Campo name="apellidos" etiqueta="Apellidos" obligatorio autoComplete="family-name" />
            <Seleccion
              name="seguro"
              etiqueta="Seguro médico"
              obligatorio
              valor={seguro}
              onCambiar={setSeguro}
              opciones={[
                { valor: 'privado', etiqueta: 'Privado' },
                { valor: 'ninguno', etiqueta: 'Sin seguro' },
              ]}
            />
          </SeccionFormulario>
          <SeccionFormulario titulo="Contacto" columnas={2}>
            <Campo name="telefono" type="tel" etiqueta="Teléfono" inputMode="tel" autoComplete="tel" />
            <Campo name="email" type="email" etiqueta="Correo" inputMode="email" autoComplete="email" />
            <CampoArea name="nota" etiqueta="Nota para recepción" maxLength={200} className="sm:col-span-2" />
          </SeccionFormulario>
          <AccionesFormulario>
            <Boton
              variante="ghost"
              onClick={async (e) => {
                const form = e.currentTarget.form;
                if (!(await salir())) return;
                form?.reset();
                if (sucio) toast('info', 'Cambios descartados');
              }}
            >
              Cancelar
            </Boton>
            <Boton type="submit" variante="primary" icono="save">
              Guardar paciente
            </Boton>
          </AccionesFormulario>
        </Formulario>
      }
    />
  );
}
