import { Link } from 'react-router-dom';
import type { DocPortal, SesionPortal } from '@ecovita/shared';
import { Icono } from '@/kit/Icono';
import { Button } from '@/components/ui/button';
import { Insignia } from '@/components/ecognia/Insignias';
import { EtiquetaValidacion, IdValidacion, SeccionValidacion, TarjetaValidacion } from '@/components/ecognia/ValidacionPartes';

/**
 * Los documentos de la visita (V4): cada uno con su estado; los listos abren su página de /validar con el pase ya
 * puesto, donde se ven, se imprimen y se descargan (con su bitácora). Lo que no está listo dice por qué.
 */
const ICONO: Record<DocPortal['tipo'], string> = { indicacion: 'file-text', certificado: 'award', evaluacion: 'stethoscope', pacs: 'scan' };
// Espacios que no se cortan: «10:22 p. m.» nunca queda partido entre dos líneas
const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' }).replace(/\s/g, '\u00a0');

function Fila({ d }: { d: DocPortal }) {
  return (
    <li className="flex flex-wrap items-center gap-4 py-4 first:pt-0 last:pb-0">
      <span className="grid size-10 flex-none place-items-center rounded-md bg-muted text-muted-foreground">
        <Icono n={ICONO[d.tipo]} className="size-5" />
      </span>
      <div className="grid min-w-0 flex-1 gap-2">
        <span className="font-semibold break-words">{d.titulo}</span>
        <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span className="font-mono">{d.numero}</span>
          {d.estado === 'proceso' && <Insignia tono="aviso" icono="clock">En proceso</Insignia>}
          {d.estado === 'anulado' && <EtiquetaValidacion icono="ban" suave>Anulado</EtiquetaValidacion>}
        </span>
        {d.aviso && <span className="text-sm text-muted-foreground">{d.aviso}</span>}
      </div>
      {d.enlace && (
        <Button asChild variant="outline" className="h-12 max-sm:w-full">
          <Link to={d.enlace}><Icono n="download" /> Ver y descargar</Link>
        </Button>
      )}
    </li>
  );
}

export function DocsPortal({ s, ocupado, onActualizar, onSalir }: { s: SesionPortal; ocupado: boolean; onActualizar: () => void; onSalir: () => void }) {
  return (
    <TarjetaValidacion>
      <IdValidacion numero={s.visita.numero}>
        <EtiquetaValidacion icono="calendar">{s.visita.fecha}</EtiquetaValidacion>
      </IdValidacion>
      <SeccionValidacion icono="folder-open" titulo={`Hola${s.visita.paciente ? `, ${s.visita.paciente}` : ''}`}>
        {s.docs.length ? (
          <ul className="m-0 grid list-none divide-y divide-border p-0">{s.docs.map((d) => <Fila key={`${d.tipo}-${d.numero}`} d={d} />)}</ul>
        ) : (
          <p className="m-0 text-sm text-muted-foreground">Todavía no hay documentos en esta visita. Aparecerán aquí cuando estén listos.</p>
        )}
      </SeccionValidacion>
      <SeccionValidacion icono="shield-check" titulo="Su acceso">
        <div className="grid gap-4 pb-2 sm:pb-4">
          <p className="m-0 text-sm text-muted-foreground">
            Por seguridad, la sesión se cierra a las {hora(s.vence)}{s.visita.clave_vence ? ` y su clave sirve hasta el ${s.visita.clave_vence}.` : '.'}
          </p>
          <div className="flex flex-wrap gap-2 *:max-sm:flex-1 *:max-sm:basis-full">
            <Button variant="outline" className="h-12" disabled={ocupado} onClick={onActualizar}><Icono n="refresh-cw" /> {ocupado ? 'Actualizando…' : 'Actualizar'}</Button>
            <Button variant="outline" className="h-12" onClick={onSalir}><Icono n="log-out" /> Salir</Button>
          </div>
        </div>
      </SeccionValidacion>
    </TarjetaValidacion>
  );
}
