import { NOMBRE_ROL, textoRegla } from '@ecovita/shared';
import { Boton, Modal, Vacio } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { APOYO, TITULO } from '../clases';
import { claveHistorial, historial } from './api';
import { fechaCorta } from './ReglasTabla';

/** H6: todas las versiones del acuerdo y de las reglas de un médico (o de la tabla de la clínica), de la más nueva a la más vieja. */
const periodo = (desde: string, hasta: string | null) => (hasta ? `Del ${fechaCorta(desde)} al ${fechaCorta(hasta)}` : `Desde el ${fechaCorta(desde)}`);

export function ModalHistorial({ de, onCerrar }: { de: { id: number; nombre: string } | null; onCerrar: () => void }) {
  const clave = claveHistorial(de?.id ?? 0);
  const { datos: h, error } = useConsulta(clave, () => historial(clave), { activa: !!de });
  if (!de) return null;
  return (
    <Modal abierto onCerrar={onCerrar} icono="history" tamano="lg" titulo={`Historial de ${de.nombre}`} pie={<Boton onClick={onCerrar}>Cerrar</Boton>}>
      {error && !h ? <Vacio error icono="wifi-off" titulo="No se pudo cargar el historial" detalle={String(error)} />
        : !h ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>
        : <div className="ck-apilado">
          {de.id > 0 && <section className="flex min-w-0 flex-col gap-2" aria-label="Versiones del acuerdo">
            <h3 className={TITULO}>Acuerdo</h3>
            {h.acuerdos.length ? h.acuerdos.map((a) => <p key={a.id} className={APOYO}><b className="text-foreground">{periodo(a.desde, a.hasta)}:</b>{' '}
              {a.cobra ? `${a.persona === 'sociedad' ? `sociedad (RNC ${a.rnc})` : 'persona física'}${a.minimo_mes ? `, mínimo RD$ ${a.minimo_mes.toLocaleString('es-DO')} al mes` : ''}${a.tramos.length ? `, ${a.tramos.length} tramo(s) escalonado(s)` : ''}${a.ars_directas.length ? `, factura directo a ${a.ars_directas.length} ARS` : ''}` : 'no cobra honorarios'}</p>)
              : <p className={APOYO}>Sin acuerdo propio: usa la tabla de la clínica.</p>}
          </section>}
          <section className="flex min-w-0 flex-col gap-2" aria-label="Versiones de las reglas">
            <h3 className={TITULO}>Reglas</h3>
            {h.reglas.length ? h.reglas.map((r) => <p key={r.id} className={APOYO}><b className="text-foreground">{periodo(r.desde, r.hasta)}:</b>{' '}
              {r.objeto} · {NOMBRE_ROL[r.rol]} · {textoRegla(r)}{r.descontar_insumos ? ' · descuenta insumos' : ''}</p>)
              : <p className={APOYO}>Todavía no tiene reglas.</p>}
          </section>
        </div>}
    </Modal>
  );
}
