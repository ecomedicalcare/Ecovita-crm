import { Component, type ReactNode } from 'react';
import { useLocation, useRouteError } from 'react-router-dom';
import { Boton, Icono } from '@/kit';
import { reportarError } from '@/lib/reportarError';

/**
 * Red de seguridad de cada pantalla: si un módulo falla al pintarse, el menú y el encabezado siguen en pie y se muestra
 * un aviso con «Reintentar» (antes toda la app quedaba en blanco, incluso al volver atrás). Al cambiar de ruta se reinicia.
 */
class Atrapa extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state: { error: Error | null } = { error: null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  override componentDidCatch(error: Error) { console.error('[pantalla]', error); reportarError('pantalla', error); }
  override render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="ck-page"><div className="ck-empty ck-empty--err" role="alert">
        <div className="ck-empty__ico"><Icono n="circle-alert" /></div>
        <div className="ck-empty__t">Esta pantalla tuvo un problema</div>
        <div className="ck-empty__s">Se avisó a soporte. Puedes reintentar o ir a otro módulo desde el menú.</div>
        <Boton variante="primary" icono="refresh-cw" onClick={() => (archivoNoBajo(this.state.error) ? location.reload() : this.setState({ error: null }))}>Reintentar</Boton>
      </div></div>
    );
  }
}

export function RedPantalla({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <Atrapa key={pathname}>{children}</Atrapa>;
}

/** Un archivo de código que no bajó (red cortada o versión nueva publicada): React.lazy guarda el fallo, solo recargar lo arregla (SKE-006). */
const archivoNoBajo = (e: unknown) => /dynamically imported module|Importing a module script failed|Loading chunk|error loading dynamically/i.test(String((e as Error | null)?.message ?? e));

/**
 * Pieza del marco que no es la pantalla (Eco, avisos, hojas): si falla, se esconde sola y el CRM sigue en pie. Antes, si
 * no bajaba su archivo, todo el CRM caía a una página de error en inglés y se perdía lo escrito (auditoría SKE-001).
 */
export class Callado extends Component<{ nombre: string; children: ReactNode }, { error: boolean }> {
  override state = { error: false };
  static getDerivedStateFromError() { return { error: true }; }
  override componentDidCatch(error: Error) { if (!archivoNoBajo(error)) reportarError('pantalla', new Error(`[marco:${this.props.nombre}] ${error.message}`)); }
  override render() { return this.state.error ? null : this.props.children; }
}

/** Último recurso del router: un aviso en español con «Recargar», nunca la página de error de React Router. */
export function PantallaCaida() {
  const error = useRouteError();
  const nueva = archivoNoBajo(error);
  return (
    <div className="ck-page grid min-h-screen place-items-center p-4"><div className="ck-empty ck-empty--err" role="alert">
      <div className="ck-empty__ico"><Icono n="circle-alert" /></div>
      <div className="ck-empty__t">{nueva ? 'Hay una versión nueva de Ecognia o se cortó la conexión' : 'Algo no salió bien'}</div>
      <div className="ck-empty__s">Recarga la página para seguir. Si vuelve a pasar, avisa a soporte.</div>
      <Boton variante="primary" icono="refresh-cw" onClick={() => location.reload()}>Recargar</Boton>
    </div></div>
  );
}
