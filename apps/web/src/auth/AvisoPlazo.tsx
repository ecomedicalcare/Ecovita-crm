import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Aviso } from '@/components/ecognia/Bloques';
import { Boton } from '@/kit';

const LLAVE = 'eco-2fa-aviso', hoy = () => new Date().toDateString();
const callado = () => { try { return localStorage.getItem(LLAVE) === hoy(); } catch { return false; } };

/** Cuántos días quedan para activar los dos pasos. «Ahora no» lo guarda hasta mañana; el último día no se puede guardar. */
export function AvisoPlazo({ dias, modulo }: { dias: number; modulo?: string }) {
  const navegar = useNavigate(), { pathname, search } = useLocation();
  const [oculto, setOculto] = useState(callado);
  if (oculto && dias > 1) return null;
  const callar = () => { try { localStorage.setItem(LLAVE, hoy()); } catch { /* sin almacenamiento: vuelve al recargar */ } setOculto(true); };
  return (
    <Aviso
      tono={dias > 1 ? 'info' : 'aviso'} icono="shield-check" className="mx-3 mb-2 md:mx-4 lg:mx-1 lg:mb-6 print:hidden" /* el margen de .ck-page: queda en línea con la pantalla */
      titulo={dias > 1 ? `Te quedan ${dias} días para activar la verificación en dos pasos` : 'Hoy es el último día para activar la verificación en dos pasos'}
      accion={<div className="flex flex-wrap gap-2">
        {dias > 1 && <Boton tamano="sm" variante="ghost" onClick={callar}>Ahora no</Boton>}
        <Boton tamano="sm" variante="soft" onClick={() => navegar(`/perfil?configurar_2fa=1&volver=${encodeURIComponent(pathname + search)}#security`)}>Activar ahora</Boton>
      </div>}
    >
      {modulo ? `Después hará falta para abrir ${modulo}. El resto de Ecognia sigue igual.` : 'Después se te pedirá al entrar. Solo necesitas una app en tu teléfono.'}
    </Aviso>
  );
}
