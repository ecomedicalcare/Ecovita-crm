import { useState } from 'react';
import { browserSupportsWebAuthn, startRegistration } from '@simplewebauthn/browser';
import { Insignia } from '@/components/ecognia/Insignias';
import { Boton, BotonIcono, Campo, Icono, Modal, confirmar, toast } from '@/kit';
import { AYUDA, Caja, FILA_TXT, ICONO_FILA, LISTA, PIE } from '../piezas';
import { useConsulta } from '@/lib/consulta';
import { leerLlaves, opcionesLlave, quitarLlave, registrarLlave, renombrarLlave } from '../api';
import { fecha } from '../formato';
import { PedirPassword } from '../PedirPassword';
import type { useAccion } from '../useAccion';
import { diaHora } from './dispositivo';

/**
 * acc-1 · Llaves de acceso (passkeys): entrar con la huella, el rostro o el PIN del equipo, sin contraseña. Agregar
 * una pide la contraseña (como todo cambio de seguridad) y avisa por correo; también se renombran y se quitan.
 */
const RUTA = '/api/perfil/llaves';

export function TarjetaLlaves({ accion }: { accion: ReturnType<typeof useAccion> }) {
  const c = useConsulta(RUTA, (s) => leerLlaves(s));
  const llaves = c.datos?.llaves ?? [];
  const [pedir, setPedir] = useState(false);
  const [renombrar, setRenombrar] = useState<{ id: number; nombre: string } | null>(null);
  const soporta = typeof window !== 'undefined' && browserSupportsWebAuthn();

  const agregar = async (pwd: string) => {
    let r;
    try {
      r = await opcionesLlave(pwd);
    } catch {
      toast('error', 'No se pudo conectar con el servidor.');
      return;
    }
    if (!r.success) {
      toast('error', r.error);
      if (r.ir) window.setTimeout(() => (window.location.href = r.ir!), 1200);
      return;
    }
    setPedir(false);
    let respuesta;
    try {
      respuesta = await startRegistration({ optionsJSON: r.opciones });
    } catch (e) {
      const nombre = e instanceof Error ? e.name : '';
      toast('error', nombre === 'InvalidStateError' ? 'Este equipo ya tiene una llave de tu cuenta.' : 'Se canceló o el equipo no pudo crear la llave.');
      return;
    }
    await accion(() => registrarLlave(r.reto, respuesta, ''));
    c.recargar();
  };

  const quitar = async (id: number, nombre: string) => {
    const ok = await confirmar({ title: `¿Quitar «${nombre}»?`, text: 'Ya no podrás entrar con esa llave. Tu contraseña sigue igual.', confirmButtonText: 'Quitar' });
    if (ok.isConfirmed && (await accion(() => quitarLlave(id)))) c.recargar();
  };

  return (
    <Caja datos={{ 'data-llaves': '' }} icono="fingerprint" color="var(--ck-acc)" titulo="Llaves de acceso" ayuda="Entra con tu huella, tu rostro o el PIN de tu equipo, sin escribir la contraseña."
      extra={<Insignia tono={llaves.length ? 'ok' : 'neutro'}>{llaves.length}</Insignia>}>
      {llaves.length === 0 ? (
        <p className={AYUDA}>
          {soporta ? 'Aún no tienes llaves. Son más seguras que la contraseña: solo funcionan en Ecognia, así que una página falsa no puede robarlas.' : 'Este navegador no admite llaves de acceso.'}
        </p>
      ) : (
        <ul className={LISTA}>
          {llaves.map((l) => (
            <li key={l.id}>
              <span className={ICONO_FILA}><Icono n={l.respaldada ? 'cloud' : 'key-round'} /></span>
              <span className={FILA_TXT}>
                <b>{l.nombre}</b>
                <small>
                  Creada el {fecha(l.creadoEn)} · {l.ultimoUso ? `usada ${diaHora(l.ultimoUso)}` : 'sin usar'}
                </small>
              </span>
              <BotonIcono icono="pencil" etiqueta={`Renombrar ${l.nombre}`} onClick={() => setRenombrar({ id: l.id, nombre: l.nombre })} />
              <BotonIcono icono="trash-2" etiqueta={`Quitar ${l.nombre}`} tono="danger" onClick={() => void quitar(l.id, l.nombre)} />
            </li>
          ))}
        </ul>
      )}
      {soporta && (
        <div className={PIE}>
          <Boton variante={llaves.length ? undefined : 'primary'} icono="plus" onClick={() => setPedir(true)}>
            Agregar llave de acceso
          </Boton>
        </div>
      )}

      <PedirPassword
        abierto={pedir}
        titulo="Agregar una llave de acceso"
        detalle="Confirma tu contraseña. Después tu equipo te pedirá la huella, el rostro o el PIN para crear la llave."
        boton="Continuar"
        onCerrar={() => setPedir(false)}
        onConfirmar={agregar}
      />
      <Modal
        abierto={!!renombrar}
        onCerrar={() => setRenombrar(null)}
        titulo="Renombrar la llave"
        icono="pencil"
        tamano="sm"
        onSubmit={async (e) => {
          e?.preventDefault();
          if (renombrar && (await accion(() => renombrarLlave(renombrar.id, renombrar.nombre)))) {
            setRenombrar(null);
            c.recargar();
          }
        }}
        pie={
          <>
            <Boton onClick={() => setRenombrar(null)}>Cancelar</Boton>
            <Boton variante="primary" icono="check" type="submit" disabled={!renombrar?.nombre.trim()}>
              Guardar
            </Boton>
          </>
        }
      >
        <Campo
            etiqueta="Nombre"
            maxLength={60}
            value={renombrar?.nombre ?? ''}
            placeholder="Ej.: iPhone de trabajo"
            onChange={(e) => setRenombrar((r) => (r ? { ...r, nombre: e.target.value } : r))}
          />
      </Modal>
    </Caja>
  );
}
