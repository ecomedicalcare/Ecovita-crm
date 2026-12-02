import { Icono } from '@/kit';
import { esWeb, origenIco, origenTxt } from './util';
import { origen } from './clasesDetalle';
import '@/kit/estilos/modulos/agenda.css';

/** Insignia de origen (Web / Admin) del CRM: azul-violeta para la web, gris para el personal. */
export function Origen({ c, corto = false }: { c: { origen: string | null }; corto?: boolean }) {
  return (
    <span className={origen(esWeb(c))} title={esWeb(c) ? 'Agendada desde la página web' : 'Creada por el personal (CRM)'}>
      <Icono n={origenIco(c)} />{!corto && <span>{origenTxt(c)}</span>}
    </span>
  );
}
