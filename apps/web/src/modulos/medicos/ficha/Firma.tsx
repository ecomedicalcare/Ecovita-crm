import { useState } from 'react';
import type { Medico } from '@ecovita/shared';
import { Alternar, Rotulo, Tarjeta, toast } from '@/kit';
import { SubirImagen } from '@/components/ecognia/SubirImagen';
import { imagenMedico, refrescar, selloForma } from '../api';
import { Cabeza } from '../piezas';
import { Autorizados } from './Autorizados';

/** Foto, firma y sello del médico (lim-5): se suben, se cambian y se quitan aquí; la forma del sello también. */
export function Firma({ m }: { m: Medico }) {
  const [forma, setForma] = useState(m.selloForma);
  const cambiar = async (f: 'circular' | 'rectangular') => {
    setForma(f);
    try {
      const r = await selloForma(m.id, f);
      if (!r.success) return toast('error', r.error);
      toast('ok', r.mensaje);
      refrescar(m.id);
    } catch (e) {
      toast('error', (e as Error).message);
      setForma(m.selloForma);
    }
  };
  return (
    <div className="flex flex-col gap-6">
      <Cabeza ico="signature" titulo="Foto, firma y sello" sub="La firma y el sello se imprimen en certificados, recetas, indicaciones y notas de evolución." />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Tarjeta libre clase="flex flex-col gap-4 p-6 max-sm:p-4">
          <SubirImagen forma="foto" ruta={m.foto} titulo="Foto" editable={m.puedeEditar} guardar={(b) => imagenMedico(m.id, 'foto', b)}
            ayuda="Se recorta cuadrada al centro. Sale en su ficha y en la Agenda." />
        </Tarjeta>
        <Tarjeta libre clase="flex flex-col gap-4 p-6 max-sm:p-4">
          <SubirImagen forma="firma" ruta={m.firmaPath} titulo="Firma digital" editable={m.puedeEditar} guardar={(b) => imagenMedico(m.id, 'firma', b)}
            ayuda="PNG con fondo transparente, unos 400 × 120 px." />
        </Tarjeta>
        <Tarjeta libre clase="flex flex-col gap-4 p-6 max-sm:p-4">
          <SubirImagen forma="sello" ruta={m.selloPath} titulo="Sello" circular={forma === 'circular'} editable={m.puedeEditar} guardar={(b) => imagenMedico(m.id, 'sello', b)}
            ayuda="PNG con fondo transparente, unos 200 × 200 px." />
          {m.puedeEditar && (
            <div className="flex flex-col gap-2"><Rotulo>Forma del sello</Rotulo>
              <Alternar etiqueta="Forma del sello" valor={forma} onCambiar={(v) => void cambiar(v === 'rectangular' ? 'rectangular' : 'circular')}
                opciones={[{ valor: 'circular', etiqueta: 'Circular', icono: 'circle' }, { valor: 'rectangular', etiqueta: 'Rectangular', icono: 'rectangle-horizontal' }]} /></div>
          )}
        </Tarjeta>
      </div>
      <Autorizados m={m} />
    </div>
  );
}
