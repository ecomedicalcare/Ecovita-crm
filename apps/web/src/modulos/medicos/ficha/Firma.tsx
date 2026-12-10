import { useState } from 'react';
import type { Medico } from '@ecovita/shared';
import { toast } from '@/kit';
import { SubirImagen } from '@/components/ecognia/SubirImagen';
import { imagenMedico, refrescar, selloForma } from '../api';
import { Cabeza } from '../piezas';
import '@/kit/estilos/modulos/medicos.css';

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
    <>
      <Cabeza ico="signature" titulo="Foto, firma y sello" sub="La firma y el sello se imprimen en certificados, recetas, indicaciones y notas de evolución." />
      <div className="md-firma-grid">
        <div className="md-firma-box ck-card">
          <SubirImagen forma="foto" ruta={m.foto} titulo="Foto" editable={m.puedeEditar} guardar={(b) => imagenMedico(m.id, 'foto', b)}
            ayuda="Se recorta cuadrada al centro. Sale en su ficha y en la Agenda." />
        </div>
        <div className="md-firma-box ck-card">
          <SubirImagen forma="firma" ruta={m.firmaPath} titulo="Firma digital" editable={m.puedeEditar} guardar={(b) => imagenMedico(m.id, 'firma', b)}
            ayuda="PNG con fondo transparente, unos 400 × 120 px." />
        </div>
        <div className="md-firma-box ck-card">
          <SubirImagen forma="sello" ruta={m.selloPath} titulo="Sello" circular={forma === 'circular'} editable={m.puedeEditar} guardar={(b) => imagenMedico(m.id, 'sello', b)}
            ayuda="PNG con fondo transparente, unos 200 × 200 px." />
          {m.puedeEditar && (
            <div className="ck-field md-forma"><label className="ck-label" htmlFor="mdSelloForma">Forma del sello</label>
              <select id="mdSelloForma" className="ck-select" value={forma} onChange={(e) => void cambiar(e.target.value === 'rectangular' ? 'rectangular' : 'circular')}>
                <option value="circular">Circular</option><option value="rectangular">Rectangular</option>
              </select></div>
          )}
        </div>
      </div>
    </>
  );
}
