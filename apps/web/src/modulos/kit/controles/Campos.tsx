import { useState } from 'react';
import { Campo, CampoArea, Fecha, Hora, Seleccion } from '@/kit';
import { Estado, Pieza } from './Estado';

const SEGUROS = [
  { valor: 'senasa', etiqueta: 'SeNaSa' },
  { valor: 'humano', etiqueta: 'Humano' },
  { valor: 'universal', etiqueta: 'Universal' },
  { valor: 'privado', etiqueta: 'Privado', deshabilitada: true },
];

/** Campo, CampoArea y Seleccion: normal, con ayuda, obligatorio, con error, deshabilitado y la clase vieja al lado. */
export function MuestraCamposEstados() {
  const [nombre, setNombre] = useState('María Pérez');
  const [nota, setNota] = useState('Paciente refiere dolor lumbar desde hace dos semanas.');
  const [seguro, setSeguro] = useState('senasa');
  return (
    <Pieza
      titulo="Campos de texto y lista"
      nota="Campo, CampoArea y Seleccion llevan su etiqueta, su ayuda y su error en una sola pieza; tienen el mismo alto que el botón (D1)."
    >
      <Estado nombre="Campo · normal, obligatorio y con ayuda">
        <Campo
          className="w-full"
          etiqueta="Nombre completo"
          obligatorio
          ayuda="Como aparece en la cédula."
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
        />
      </Estado>
      <Estado nombre="Campo · correo que se revisa al salir">
        <Campo className="w-full" etiqueta="Correo" type="email" defaultValue="maria@" placeholder="nombre@correo.com" />
      </Estado>
      <Estado nombre="Campo · con error y deshabilitado">
        <div className="flex w-full flex-col gap-2">
          <Campo etiqueta="Cédula" defaultValue="001-12" error="La cédula lleva 11 dígitos." />
          <Campo etiqueta="Código del paciente" defaultValue="PAC-2026-00001" disabled />
        </div>
      </Estado>
      <Estado nombre="CampoArea · con contador de caracteres">
        <CampoArea
          className="w-full"
          etiqueta="Motivo de consulta"
          maxLength={120}
          value={nota}
          onChange={(e) => setNota(e.target.value)}
        />
      </Estado>
      <Estado nombre="Seleccion · normal, con error y deshabilitada">
        <div className="flex w-full flex-col gap-2">
          <Seleccion etiqueta="Seguro médico" opciones={SEGUROS} valor={seguro} onCambiar={setSeguro} />
          <Seleccion etiqueta="Médico" opciones={SEGUROS} onCambiar={() => {}} error="Elige el médico." />
          <Seleccion etiqueta="Sucursal" opciones={SEGUROS} valor="humano" onCambiar={() => {}} deshabilitada />
        </div>
      </Estado>
      <Estado nombre="Clases viejas ck-input y ck-select (puente de la fase 2): se ven igual">
        <div className="flex w-full flex-col gap-2">
          <input className="ck-input" aria-label="Ejemplo de ck-input" defaultValue="Texto en ck-input" />
          <select className="ck-select" aria-label="Ejemplo de ck-select" defaultValue="b">
            <option value="a">Primera opción</option>
            <option value="b">Opción en ck-select</option>
          </select>
        </div>
      </Estado>
    </Pieza>
  );
}

/** Fecha y Hora: vacías, elegidas, con horarios libres y con error. */
export function MuestraTiempoEstados() {
  const [dia, setDia] = useState('2026-12-15');
  const [nac, setNac] = useState('');
  const [hora, setHora] = useState('09:30');
  return (
    <Pieza
      titulo="Fecha y hora"
      nota="Calendario y reloj propios del kit. La fecha de nacimiento abre por año; la hora muestra arriba los horarios libres del día."
    >
      <Estado nombre="Fecha · elegida">
        <Fecha className="w-full" etiqueta="Fecha de la cita" valor={dia} onCambiar={setDia} />
      </Estado>
      <Estado nombre="Fecha · de nacimiento, vacía y obligatoria">
        <Fecha className="w-full" etiqueta="Nacimiento" nacimiento obligatorio valor={nac} onCambiar={setNac} />
      </Estado>
      <Estado nombre="Fecha · con error">
        <Fecha className="w-full" etiqueta="Vence" valor="" onCambiar={() => {}} error="Elige la fecha de vencimiento." />
      </Estado>
      <Estado nombre="Hora · con horarios libres">
        <Hora
          className="w-full"
          etiqueta="Hora"
          valor={hora}
          onCambiar={setHora}
          libres={['09:00', '09:30', '10:15', '11:00']}
        />
      </Estado>
      <Estado nombre="Hora · deshabilitada">
        <Hora className="w-full" etiqueta="Hora de cierre" valor="18:00" onCambiar={() => {}} deshabilitado />
      </Estado>
    </Pieza>
  );
}
