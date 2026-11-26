import type { ReactNode } from 'react';
import { ESTADOS_CIVILES, NACIONALIDADES, PARENTESCOS, TIPOS_SANGRE, cedulaValida } from '@ecovita/shared';
import { Boton, Icono } from '@/kit';
import { Campo, Fichas, Paso, Segmento, Selector } from './Campos';
import { edad, esMenor, mascaraCedula, mascaraTel, type Form } from './util';
import '@/kit/estilos/modulos/pacientes-form.css';

/**
 * Los pasos del formulario completo (pacientes.php › modo nuevo/editar): 1 Identidad · 2 Documento (+ aviso de
 * duplicados) · Menor de edad (tutor) · 3 Contacto · Empresa · 4 Datos clínicos (solo si ya tiene historia clínica: es
 * donde se guardan) · 5 Notas. Mismos campos y reglas que el CRM.
 */
export interface PropsPasos {
  f: Form;
  poner: <K extends keyof Form>(k: K, v: Form[K]) => void;
  hecho: Record<string, boolean>;
  empresas: { id: number; nombre: string }[];
  seguros: string[];
  conHc: boolean;
  nuevo: boolean;
  aviso: ReactNode;
  /** Abre «Leer cédula o pasaporte» (lectura local, pacientes-5). */
  onLeer: () => void;
}
const hoy = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export function PasosIdentidad({ f, poner, hecho, aviso, onLeer }: PropsPasos) {
  const e = edad(f.fechaNacimiento);
  const menor = esMenor(f);
  const ok = cedulaValida(f.cedula);
  return (
    <>
      <Paso id="identidad" n={1} titulo="Identidad" sub="Cómo se llama y cuándo nació." hecho={hecho.identidad}>
        <div className="pf-grid">
          <Campo id="f_nombre" label={<>Nombre(s) <em>*</em></>} valor={f.nombre} poner={(v) => poner('nombre', v)} max={80} autoFocus />
          <Campo id="f_apellido" label={<>Apellido(s) <em>*</em></>} valor={f.apellido} poner={(v) => poner('apellido', v)} max={80} />
          <div className="pf-field pf-field--full">
            <span className="pf-lbl">Sexo</span>
            <Segmento nombre="Sexo" valor={f.sexo} poner={(v) => poner('sexo', v as Form['sexo'])}
              opciones={[['F', 'venus', 'Femenino', 'f'], ['M', 'mars', 'Masculino', 'm'], ['Otro', 'user-round', 'Otro', 'otro']]} />
          </div>
          <Campo id="f_fn" label="Fecha de nacimiento" tipo="date" valor={f.fechaNacimiento} poner={(v) => poner('fechaNacimiento', v)} clase="pf-field--fn" maxFecha={hoy()}
            extra={<output className={`pf-edad${e ? ' is-on' : ''}${e && e.y < 18 ? ' is-menor' : ''}`} htmlFor="f_fn" aria-live="polite">{e?.txt ?? ''}</output>} />
          <Campo id="f_nac" label="Nacionalidad" valor={f.nacionalidad} poner={(v) => poner('nacionalidad', v)} max={60} lista="pfNacList" />
          <datalist id="pfNacList">{NACIONALIDADES.map((n) => <option key={n} value={n} />)}</datalist>
        </div>
      </Paso>

      <Paso id="documento" n={2} titulo="Documento" sub="Cédula, pasaporte o «Sin documento»." hecho={hecho.documento}
        extra={f.docTipo === 'ninguno' ? undefined : <Boton tamano="sm" icono="scan-text" onClick={onLeer}>Leer documento</Boton>}>
        <Segmento nombre="Tipo de documento" clase="pf-seg--doc" valor={f.docTipo} poner={(v) => poner('docTipo', v as Form['docTipo'])}
          opciones={[['cedula', 'id-card', 'Cédula'], ['pasaporte', 'book-open', 'Pasaporte'], ['ninguno', 'file-x', 'Sin documento']]} />
        {f.docTipo === 'cedula' && (
          <div className="pf-doc">
            <Campo id="f_ced" label="Cédula de identidad" valor={f.cedula} poner={(v) => poner('cedula', mascaraCedula(v))} max={20} mono modo="numeric"
              extra={<small className={`pf-hint${ok === true ? ' is-ok' : ok === false ? ' is-warn' : ''}`}>
                {ok === true ? '✓ Cédula válida' : ok === false ? 'Revisa los números: el dígito final no cuadra' : '000-0000000-0 · el guion se pone solo'}</small>} />
          </div>
        )}
        {f.docTipo === 'pasaporte' && <div className="pf-doc"><Campo id="f_pas" label="Número de pasaporte" valor={f.pasaporte} poner={(v) => poner('pasaporte', v)} max={20} mono /></div>}
        {f.docTipo === 'ninguno' && (
          <div className="pf-doc pf-note"><Icono n="info" /><span>El paciente queda registrado <b>sin documento</b>. Lo puedes agregar después desde «Editar».</span></div>
        )}
        {aviso}
      </Paso>

      <Paso id="menor" ico="baby" titulo="Menor de edad" clase={`pf-step--menor${menor ? ' is-menor' : ''}`} hecho={menor && hecho.menor}
        sub={e ? (menor ? `Por su fecha de nacimiento tiene ${e.txt}: anota quién es su responsable.` : 'Es mayor de edad según su fecha de nacimiento.')
          : menor ? 'Marcado como menor de edad: anota quién es su responsable.' : 'Se activa solo si la fecha de nacimiento da menos de 18 años. Sin fecha, márcalo aquí.'}
        extra={
          <label className="pf-switch" title="Marcar a mano cuando no se sabe la fecha de nacimiento">
            <input type="checkbox" checked={menor} disabled={!!e} onChange={(ev) => poner('esMenor', ev.target.checked)} />
            <span className="pf-switch__t" /><span className="pf-switch__l">Es menor</span>
          </label>
        }>
        {menor && (
          <div className="pf-tutor pf-grid">
            <Campo id="f_tnom" label="Nombre del tutor o responsable" valor={f.tutorNombre} poner={(v) => poner('tutorNombre', v)} max={120} completo />
            <div className="pf-field pf-field--full"><span className="pf-lbl">Parentesco</span>
              <Fichas nombre="Parentesco" valor={f.tutorParentesco} poner={(v) => poner('tutorParentesco', v)} opciones={PARENTESCOS.map((x) => [x, x])} /></div>
            <Campo id="f_tced" label="Cédula del tutor" valor={f.tutorCedula} poner={(v) => poner('tutorCedula', mascaraCedula(v))} max={20} mono modo="numeric" />
            <Campo id="f_ttel" label="Teléfono del tutor" tipo="tel" valor={f.tutorTelefono} poner={(v) => poner('tutorTelefono', mascaraTel(v))} max={20} mono />
          </div>
        )}
      </Paso>
    </>
  );
}

export function PasosResto({ f, poner, hecho, empresas, seguros, conHc, nuevo }: PropsPasos) {
  return (
    <>
      <Paso id="contacto" n={3} titulo="Contacto" sub="Para recordatorios, resultados y entregas." hecho={hecho.contacto}>
        <div className="pf-grid">
          <Campo id="f_tel" label="Teléfono principal" tipo="tel" ico="phone" valor={f.telefono} poner={(v) => poner('telefono', mascaraTel(v))} max={20} mono />
          <Campo id="f_tel2" label="Teléfono alternativo" tipo="tel" ico="smartphone" valor={f.telefono2} poner={(v) => poner('telefono2', mascaraTel(v))} max={20} mono />
          <Campo id="f_mail" label="Correo electrónico" tipo="email" ico="mail" valor={f.email} poner={(v) => poner('email', v)} max={120} completo modo="email" />
          <Campo id="f_dir" label="Dirección (calle, sector, ciudad)" ico="map-pin" valor={f.direccion} poner={(v) => poner('direccion', v)} max={500} completo area={2} />
        </div>
      </Paso>

      {empresas.length > 0 && (
        <Paso id="empresa" ico="building-2" titulo="Empresa" sub="Solo si viene por salud ocupacional." clase="pf-step--slim">
          <div className="pf-grid">
            <Selector id="f_emp" label="Empleador actual" valor={String(f.empresaId ?? '')} poner={(v) => poner('empresaId', v ? Number(v) : null)} completo
              opciones={[['', '— Sin empresa —'], ...empresas.map((e) => [String(e.id), e.nombre] as [string, string])]} />
            {f.empresaId && <Campo id="f_cargo" label="Cargo" valor={f.cargo} poner={(v) => poner('cargo', v)} max={100} />}
            {f.empresaId && <Campo id="f_area" label="Área" valor={f.area} poner={(v) => poner('area', v)} max={100} />}
          </div>
        </Paso>
      )}

      {conHc || nuevo ? (
        <Paso id="clinico" n={4} titulo="Datos clínicos generales" sub={conHc ? 'Se guardan en su historia clínica.' : 'Se guardan en su historia clínica: si llenas alguno, se crea al registrar.'} hecho={hecho.clinico}>
          <span className="pf-lbl">Tipo de sangre</span>
          <Fichas nombre="Tipo de sangre" clase="pf-chips--sangre" valor={f.tipoSangre} poner={(v) => poner('tipoSangre', v as Form['tipoSangre'])}
            opciones={TIPOS_SANGRE.map((t) => [t, t === 'Desconocido' ? 'No sé' : t])} ico={(v) => (v === 'Desconocido' ? null : 'droplet')} />
          <div className="pf-grid">
            <Selector id="f_ec" label="Estado civil" valor={f.estadoCivil} poner={(v) => poner('estadoCivil', v)} opciones={Object.entries(ESTADOS_CIVILES)} />
            <Campo id="f_oc" label="Ocupación" valor={f.ocupacion} poner={(v) => poner('ocupacion', v)} max={80} />
            <Campo id="f_seg" label="Seguro / ARS" valor={f.seguroMedico} poner={(v) => poner('seguroMedico', v)} max={100} lista="pfSegList" />
            <Campo id="f_pol" label="Nº de póliza" valor={f.numeroPoliza} poner={(v) => poner('numeroPoliza', v)} max={60} mono />
            <datalist id="pfSegList">{seguros.map((s) => <option key={s} value={s} />)}</datalist>
          </div>
        </Paso>
      ) : (
        <Paso id="clinico" ico="clipboard-list" titulo="Datos clínicos generales" clase="pf-step--slim"
          sub="Aún no tiene historia clínica: estos datos se registran al crearla." />
      )}

      <Paso id="notas" n={5} titulo="Notas" sub="Lo que el equipo debe saber de este paciente." hecho={hecho.notas}>
        <Campo id="f_notas" label="Notas internas para el equipo" valor={f.notas} poner={(v) => poner('notas', v)} max={5000} completo area={4} />
        <p className="pf-hint"><Icono n="image" /> La foto del paciente se cambia desde su expediente en el CRM mientras convivan los dos sistemas.</p>
      </Paso>
    </>
  );
}
