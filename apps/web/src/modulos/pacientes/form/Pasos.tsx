import type { ReactNode } from 'react';
import { ESTADOS_CIVILES, NACIONALIDADES, PARENTESCOS, TIPOS_SANGRE, cedulaValida } from '@ecovita/shared';
import { Boton, Icono, Interruptor } from '@/kit';
import { cn } from '@/lib/utils';
import { Campo, Fichas, Paso, REJILLA, Rotulo, Segmento, Selector } from './Campos';
import { edad, esMenor, mascaraCedula, mascaraTel, type Form } from './util';

/**
 * Los pasos del formulario completo (nuevo y editar): 1 Identidad · 2 Documento (+ aviso de
 * duplicados) · Menor de edad (tutor) · 3 Contacto · Empresa · 4 Datos clínicos (solo si ya tiene historia clínica: es
 * donde se guardan) · 5 Notas.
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
        <div className={REJILLA}>
          <Campo id="f_nombre" label="Nombre(s)" obligatorio valor={f.nombre} poner={(v) => poner('nombre', v)} max={80} autoFocus />
          <Campo id="f_apellido" label="Apellido(s)" obligatorio valor={f.apellido} poner={(v) => poner('apellido', v)} max={80} />
          <div className="col-span-full flex flex-col gap-1.5">
            <Rotulo>Sexo</Rotulo>
            <Segmento nombre="Sexo" valor={f.sexo} poner={(v) => poner('sexo', v as Form['sexo'])}
              opciones={[['F', 'venus', 'Femenino'], ['M', 'mars', 'Masculino'], ['Otro', 'user-round', 'Otro']]} />
          </div>
          <Campo id="f_fn" label="Fecha de nacimiento" tipo="date" valor={f.fechaNacimiento} poner={(v) => poner('fechaNacimiento', v)} maxFecha={hoy()}
            extra={e ? <output aria-live="polite" className={cn('font-bold', e.y < 18 ? 'text-aviso-texto' : 'text-primary dark:text-primary-claro')}>{e.txt}</output> : undefined} />
          <Campo id="f_nac" label="Nacionalidad" valor={f.nacionalidad} poner={(v) => poner('nacionalidad', v)} max={60} lista="pfNacList" />
          <datalist id="pfNacList">{NACIONALIDADES.map((n) => <option key={n} value={n} />)}</datalist>
        </div>
      </Paso>

      <Paso id="documento" n={2} titulo="Documento" sub="Cédula, pasaporte o «Sin documento»." hecho={hecho.documento}
        extra={f.docTipo === 'ninguno' ? undefined : <Boton tamano="sm" icono="scan-text" onClick={onLeer}>Leer documento</Boton>}>
        <Segmento nombre="Tipo de documento" valor={f.docTipo} poner={(v) => poner('docTipo', v as Form['docTipo'])}
          opciones={[['cedula', 'id-card', 'Cédula'], ['pasaporte', 'book-open', 'Pasaporte'], ['ninguno', 'file-x', 'Sin documento']]} />
        {f.docTipo === 'cedula' && (
          <div className="max-w-sm">
            <Campo id="f_ced" label="Cédula de identidad" valor={f.cedula} poner={(v) => poner('cedula', mascaraCedula(v))} max={20} mono modo="numeric"
              extra={<small className={cn(ok === true && 'font-bold text-ok-texto', ok === false && 'font-bold text-aviso-texto')}>
                {ok === true ? '✓ Cédula válida' : ok === false ? 'Revisa los números: el dígito final no cuadra' : '000-0000000-0 · el guion se pone solo'}</small>} />
          </div>
        )}
        {f.docTipo === 'pasaporte' && <div className="max-w-sm"><Campo id="f_pas" label="Número de pasaporte" valor={f.pasaporte} poner={(v) => poner('pasaporte', v)} max={20} mono /></div>}
        {f.docTipo === 'ninguno' && (
          <div className="flex items-center gap-2 rounded-2xl border border-border bg-muted px-3.5 py-2.5 text-sm"><Icono n="info" className="text-primary dark:text-primary-claro" /><span>El paciente queda registrado <b>sin documento</b>. Lo puedes agregar después desde «Editar».</span></div>
        )}
        {aviso}
      </Paso>

      <Paso id="menor" ico="baby" titulo="Menor de edad" apagado={!menor} hecho={menor && hecho.menor}
        sub={e ? (menor ? `Por su fecha de nacimiento tiene ${e.txt}: anota quién es su responsable.` : 'Es mayor de edad según su fecha de nacimiento.')
          : menor ? 'Marcado como menor de edad: anota quién es su responsable.' : 'Se activa solo si la fecha de nacimiento da menos de 18 años. Sin fecha, márcalo aquí.'}
        extra={
          <span title="Marcar a mano cuando no se sabe la fecha de nacimiento">
            <Interruptor etiqueta="Es menor" checked={menor} disabled={!!e} onChange={(ev) => poner('esMenor', ev.target.checked)} />
          </span>
        }>
        {menor && (
          <div className={REJILLA}>
            <Campo id="f_tnom" label="Nombre del tutor o responsable" valor={f.tutorNombre} poner={(v) => poner('tutorNombre', v)} max={120} completo />
            <div className="col-span-full flex flex-col gap-1.5"><Rotulo>Parentesco</Rotulo>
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
        <div className={REJILLA}>
          <Campo id="f_tel" label="Teléfono principal" tipo="tel" valor={f.telefono} poner={(v) => poner('telefono', mascaraTel(v))} max={20} mono />
          <Campo id="f_tel2" label="Teléfono alternativo" tipo="tel" valor={f.telefono2} poner={(v) => poner('telefono2', mascaraTel(v))} max={20} mono />
          <Campo id="f_mail" label="Correo electrónico" tipo="email" valor={f.email} poner={(v) => poner('email', v)} max={120} completo modo="email" />
          <Campo id="f_dir" label="Dirección (calle, sector, ciudad)" valor={f.direccion} poner={(v) => poner('direccion', v)} max={500} completo area={2} />
        </div>
      </Paso>

      {empresas.length > 0 && (
        <Paso id="empresa" ico="building-2" titulo="Empresa" sub="Solo si viene por salud ocupacional.">
          <div className={REJILLA}>
            <Selector id="f_emp" label="Empleador actual" valor={String(f.empresaId ?? '')} poner={(v) => poner('empresaId', v ? Number(v) : null)} completo
              opciones={[['', '— Sin empresa —'], ...empresas.map((e) => [String(e.id), e.nombre] as [string, string])]} />
            {f.empresaId && <Campo id="f_cargo" label="Cargo" valor={f.cargo} poner={(v) => poner('cargo', v)} max={100} />}
            {f.empresaId && <Campo id="f_area" label="Área" valor={f.area} poner={(v) => poner('area', v)} max={100} />}
          </div>
        </Paso>
      )}

      {conHc || nuevo ? (
        <Paso id="clinico" n={4} titulo="Datos clínicos generales" sub={conHc ? 'Se guardan en su historia clínica.' : 'Se guardan en su historia clínica: si llenas alguno, se crea al registrar.'} hecho={hecho.clinico}>
          <div className="flex flex-col gap-1.5"><Rotulo>Tipo de sangre</Rotulo>
          <Fichas nombre="Tipo de sangre" valor={f.tipoSangre} poner={(v) => poner('tipoSangre', v as Form['tipoSangre'])}
            opciones={TIPOS_SANGRE.map((t) => [t, t === 'Desconocido' ? 'No sé' : t])} ico={(v) => (v === 'Desconocido' ? null : 'droplet')} /></div>
          <div className={REJILLA}>
            <Selector id="f_ec" label="Estado civil" valor={f.estadoCivil} poner={(v) => poner('estadoCivil', v)} opciones={Object.entries(ESTADOS_CIVILES)} />
            <Campo id="f_oc" label="Ocupación" valor={f.ocupacion} poner={(v) => poner('ocupacion', v)} max={80} />
            <Campo id="f_seg" label="Seguro / ARS" valor={f.seguroMedico} poner={(v) => poner('seguroMedico', v)} max={100} lista="pfSegList" />
            <Campo id="f_pol" label="Nº de póliza" valor={f.numeroPoliza} poner={(v) => poner('numeroPoliza', v)} max={60} mono />
            <datalist id="pfSegList">{seguros.map((s) => <option key={s} value={s} />)}</datalist>
          </div>
        </Paso>
      ) : (
        <Paso id="clinico" ico="clipboard-list" titulo="Datos clínicos generales"
          sub="Aún no tiene historia clínica: estos datos se registran al crearla." />
      )}

      <Paso id="notas" n={5} titulo="Notas" sub="Lo que el equipo debe saber de este paciente." hecho={hecho.notas}>
        <Campo id="f_notas" label="Notas internas para el equipo" valor={f.notas} poner={(v) => poner('notas', v)} max={5000} completo area={4} />
      </Paso>
    </>
  );
}
