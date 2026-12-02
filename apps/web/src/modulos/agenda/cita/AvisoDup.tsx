import { DUP } from './clases';
import { useEffect, useState } from 'react';
import type { CoincidenciaDup } from '@ecovita/shared';
import { Boton, Icono } from '@/kit';
import { duplicados } from '../../pacientes/api';
import { pacientes, type PacienteCita } from '../api';
import type { FormCita } from './estado';

/**
 * ag-1b · aviso de duplicados en el modal (paridad con el PHP, `agPac._pintarDup`): mientras se escriben los datos de un
 * paciente sin ficha, se buscan los ya registrados (documento, nombre con nacimiento o teléfono, nombre). «Usar este
 * paciente» vincula su ficha; «No es la misma persona» lo descarta (el documento repetido no se puede descartar).
 * La ficha nueva no se crea aquí: nace al cobrar la cita (Carlos, 27-nov).
 */
export function AvisoDup({ f, elegir }: { f: FormCita; elegir: (p: PacienteCita) => void }) {
  const [lista, setLista] = useState<CoincidenciaDup[]>([]),
    [fuera, setFuera] = useState<Set<number>>(new Set());
  const doc = f.cedula_pasaporte.replace(/[\s.-]/g, ''),
    cedula = /^\d{11}$/.test(doc);
  useEffect(() => {
    if (f.paciente_id || ((f.nombre.trim().length < 2 || f.apellido.trim().length < 2) && doc.length < 5))
      return setLista([]);
    let vivo = true;
    const t = window.setTimeout(() => {
      void duplicados({
        nombre: f.nombre,
        apellido: f.apellido,
        cedula: cedula ? doc : '',
        pasaporte: cedula ? '' : doc,
        telefono: f.telefono,
        fechaNacimiento: f.fecha_nacimiento,
      })
        .then((r) => vivo && setLista(r.coincidencias))
        .catch(() => vivo && setLista([]));
    }, 500);
    return () => {
      vivo = false;
      window.clearTimeout(t);
    };
  }, [f.paciente_id, f.nombre, f.apellido, doc, cedula, f.telefono, f.fecha_nacimiento]);
  const ver = lista.filter((c) => !fuera.has(c.id));
  if (f.paciente_id || !ver.length) return null;
  const porDoc = ver.find((c) => c.motivo === 'documento'),
    fuerte = ver.some((c) => c.nivel === 'fuerte');
  const usar = async (c: CoincidenciaDup) => {
    const [p] = await pacientes('', c.id);
    if (p) elegir(p);
  };
  return (
    <div className={DUP.raiz} role="status">
      <b className={DUP.titulo}>
        <Icono n="triangle-alert" />
        {porDoc
          ? `Ya existe un paciente con ${porDoc.pasaporte && !porDoc.cedula ? 'ese pasaporte' : 'esa cédula'}`
          : fuerte
            ? 'Este paciente ya parece estar registrado'
            : 'Posible paciente ya registrado (mismo nombre y apellido)'}
      </b>
      {ver.map((c) => (
        <div key={c.id} className={DUP.item}>
          <span className={DUP.quien}>
            <b>{c.nombreCompleto}</b>
            <small>{[c.razon, c.codigo, c.cedula || c.pasaporte, c.telefono].filter(Boolean).join(' · ')}</small>
          </span>
          <span className={DUP.acciones}>
            <Boton variante="primary" tamano="sm" icono="user-check" onClick={() => void usar(c)}>
              Usar este paciente
            </Boton>
            {c.motivo !== 'documento' && (
              <Boton variante="ghost" tamano="sm" onClick={() => setFuera((s) => new Set(s).add(c.id))}>
                No es la misma persona
              </Boton>
            )}
          </span>
        </div>
      ))}
    </div>
  );
}
