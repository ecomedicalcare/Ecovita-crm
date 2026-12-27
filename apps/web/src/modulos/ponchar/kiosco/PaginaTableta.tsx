import { useEffect, useState } from 'react';
import { Boton, Pagina, Vacio } from '@/kit';
import { ErrorApi } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { telonAbrir } from '@/lib/telon';
import { MARCA, tituloPestana } from '@/marco/marca';
import { CLAVE_TABLETA, datosTableta, estadoTableta, llaveTableta, marcarTableta, olvidarTableta } from './api';
import { Kiosco } from './Kiosco';

/**
 * /tableta-ponche#k=… (pon-5, Carlos 26-dic-2026): el kiosco de una sede con su enlace propio, sin iniciar sesión, fuera
 * del marco y a pantalla completa. La llave se guarda en la tableta y se borra de la barra de direcciones para que nadie
 * la copie. La lista se refresca sola, así que quien ponga su PIN aparece sin tocar la tableta.
 */
const CADA_MS = 5 * 60_000;
const COMO = 'Pídele a RR. HH. el enlace: se crea en Nómina › Ponche › «Enlace para la tableta».';

export default function PaginaTableta() {
  const [llave, setLlave] = useState(llaveTableta);
  const [caduco, setCaduco] = useState(false);
  // Enlace cambiado o quitado: se olvida y se dejan de ver los nombres en el acto
  const vigilar = async <T,>(p: Promise<T>): Promise<T> => {
    try { return await p; } catch (e) {
      if (e instanceof ErrorApi && e.codigo === 'enlace') { olvidarTableta(); setLlave(null); setCaduco(true); }
      throw e;
    }
  };
  const { datos: d, error, recargar } = useConsulta(CLAVE_TABLETA, () => vigilar(datosTableta()), { activa: !!llave, cadaMs: CADA_MS });
  const [completa, setCompleta] = useState(!!document.fullscreenElement);
  useEffect(() => {
    document.title = tituloPestana('Ponche');
    void telonAbrir('[data-marca-tableta]');
    const al = () => setCompleta(!!document.fullscreenElement);
    // Pegar el enlace nuevo en la misma pestaña solo cambia el «#»: se guarda y se empieza de cero
    const otro = () => { if (location.hash.includes('k=')) { llaveTableta(); location.reload(); } };
    document.addEventListener('fullscreenchange', al);
    window.addEventListener('hashchange', otro);
    return () => { document.removeEventListener('fullscreenchange', al); window.removeEventListener('hashchange', otro); };
  }, []);
  const ampliar = () => void document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => undefined);
  const marca = (
    <span data-marca-tableta className="self-start">
      <img className="h-8 w-auto dark:hidden" src={MARCA.logo} alt={MARCA.nombre} /><img className="hidden h-8 w-auto dark:block" src={MARCA.logoBlanco} alt={MARCA.nombre} /></span>
  );
  return (
    <main className="mx-auto min-h-dvh w-full max-w-5xl text-foreground lg:pt-6">
      {llave && (d || !error) ? <Kiosco d={d} error={error} nombreSede={d?.sedes[0]?.nombre} marca={marca}
        fuente={{ estado: (e, p) => vigilar(estadoTableta(e, p)), marcar: (m) => vigilar(marcarTableta(m)) }}
        acciones={!completa && document.fullscreenEnabled && <Boton variante="ghost" icono="maximize" onClick={ampliar}>Pantalla completa</Boton>} />
        : <Pagina>{marca}
          {!llave ? <Vacio icono="tablet" titulo={caduco ? 'Este enlace ya no sirve' : 'Falta el enlace de esta tableta'} detalle={COMO} />
            : <Vacio error icono="wifi-off" titulo="No se pudo abrir el ponche" detalle={error ?? undefined} extra={<Boton icono="refresh-cw" onClick={() => void recargar()}>Reintentar</Boton>} />}
        </Pagina>}
    </main>
  );
}
