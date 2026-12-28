import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { AccionEco, NovedadEco, NovedadesEco } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { Boton, BotonIcono } from '@/kit';
import { ponerConsulta, useConsulta } from '@/lib/consulta';
import { rutaDeClave } from '../catalogo';
import { abrirEco, pedirEco } from './abrir';
import * as api from './api';
import { encender } from './Campana';
import { useNombreEco } from './identidad';
import { IconoEco } from './IconoEco';
import { OndasBoton } from './OndasBoton';
import { botonDe } from './useGlobo';
import { sumarDeEquipo } from './recorridos/mios';

const CADA_MS = 10 * 60_000;
const TACTIL = 'pointer-coarse:min-h-12';

/**
 * eco-5 (Carlos, 26-dic-2026) · Eco habla primero: el día al entrar, lo que queda por la tarde, la semana y lo nuevo. Un aviso
 * a la vez, abajo en una esquina, sin tapar la pantalla ni mover el foco; el que se cierra no vuelve. Lo decide la API.
 */
export function AvisosEco() {
  const navegar = useNavigate(), nombre = useNombreEco(), uid = useAuth().usuario?.id;
  const { datos } = useConsulta(api.CLAVE_NOVEDADES, api.novedades, { cadaMs: CADA_MS });
  const [destapada, setDestapada] = useState(false);
  const n = datos?.novedades[0], actual = useRef(n);
  actual.current = n;

  const visto = (x: NovedadEco) => {
    setDestapada(false);
    if (datos) ponerConsulta<NovedadesEco>(api.CLAVE_NOVEDADES, { ...datos, novedades: datos.novedades.filter((y) => y !== x) });
    // Si no se pudo anotar, volverá a salir la próxima vez: no hace falta interrumpir por eso
    void api.marcarVisto(x.tipo === 'nuevo' ? { tipo: 'nuevo', clave: x.clave ?? '', valor: x.valor } : { tipo: x.tipo }).catch(() => undefined);
  };
  const alVer = useRef(visto);
  alVer.current = visto;
  useEffect(() => { if (uid) void sumarDeEquipo(uid); }, [uid]);
  // Al abrir a Eco se oye el resumen: el del aviso ya no hace falta
  useEffect(() => {
    const al = () => { const x = actual.current; if (x && ['bienvenida', 'dia', 'cierre'].includes(x.tipo)) alVer.current(x); };
    window.addEventListener('eco:asistente', al);
    return () => window.removeEventListener('eco:asistente', al);
  }, []);

  const ir = (x: NovedadEco, a: AccionEco) => {
    visto(x);
    if (a.tipo === 'modulo') navegar(rutaDeClave(a.clave));
    else if (a.tipo === 'ir') navegar(a.ruta);
    else if (a.tipo === 'recorrido' && a.clave) pedirEco({ recorrido: a.clave });
  };
  const tapada = !!n?.tapada && !destapada;
  return (
    <div role="status">
      {n && <OndasBoton boton={() => botonDe('abajo') ?? botonDe('cabecera')} />}
      {n && (
        <aside className="eco-aviso fixed flex flex-col gap-4 overflow-y-auto scroll-oculto rounded-lg border border-border bg-popover p-4 md:gap-6 md:p-6 text-popover-foreground shadow-lg animable:animate-tarea-aviso" aria-label={`Aviso de ${nombre}`}>
          <header className="flex items-center gap-2">
            <IconoEco className="relative size-8 flex-none" />
            <b className="min-w-0 flex-1 text-base">{n.titulo}</b>
            <BotonIcono icono="x" etiqueta="Cerrar el aviso" className="pointer-coarse:size-12" onClick={() => visto(n)} />
          </header>
          <div className="flex flex-col gap-2">
            <p className="m-0 text-sm leading-relaxed text-pretty">{tapada ? 'Tu resumen está listo. Trae cifras del negocio.' : n.frase}</p>
            {!tapada && n.filas.length > 0 && (
              <dl className="m-0 flex flex-col divide-y divide-border border-y border-border">
                {n.filas.map((f) => (
                  <div key={f.txt} className="flex items-baseline justify-between gap-4 py-2 text-sm">
                    <dt className="min-w-0 break-words text-muted-foreground">{f.txt}</dt>
                    <dd className="m-0 text-right font-semibold tabular-nums">{f.valor}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
          <footer className="flex flex-wrap justify-end gap-2">
            <Boton variante="ghost" tamano="sm" className={TACTIL} onClick={() => void encender(false)}>Apagar avisos</Boton>
            {tapada ? <Boton variante="soft" tamano="sm" icono="eye" className={TACTIL} onClick={() => setDestapada(true)}>Ver el resumen</Boton>
              : n.accion ? <Boton variante="soft" tamano="sm" icono="arrow-right" className={TACTIL} onClick={() => ir(n, n.accion!)}>{n.accion.txt}</Boton>
              : <Boton variante="soft" tamano="sm" icono="arrow-right" className={TACTIL} onClick={() => { visto(n); abrirEco(); }}>Ver todo con {nombre}</Boton>}
          </footer>
        </aside>
      )}
    </div>
  );
}
