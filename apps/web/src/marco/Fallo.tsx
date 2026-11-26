import { Component, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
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
        <Boton variante="primary" icono="refresh-cw" onClick={() => this.setState({ error: null })}>Reintentar</Boton>
      </div></div>
    );
  }
}

export function RedPantalla({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <Atrapa key={pathname}>{children}</Atrapa>;
}
