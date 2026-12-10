import { useState } from 'react';
import type { Medico } from '@ecovita/shared';
import { Icono, toast } from '@/kit';
import { urlArchivo } from '@/lib/archivos';
import { refrescar, selloForma } from '../api';
import { Cabeza } from '../piezas';
import '@/kit/estilos/modulos/medicos.css';

/**
 * Firma y sello: se ven aquí y la forma del sello se cambia desde aquí. Subir o quitar las imágenes llega con lim-5
 * (docs/plan-ecognia-limpio.md); hasta entonces no hay botón.
 */
function Imagen({ ruta, alt, circular }: { ruta: string | null; alt: string; circular?: boolean }) {
  const [rota, setRota] = useState(false);
  if (!ruta || rota) return <div className="md-firma-ph">{rota ? 'No se pudo cargar la imagen' : `Sin ${alt.toLowerCase()} registrada`}</div>;
  return <img src={/^data:/.test(ruta) ? ruta : `${urlArchivo(ruta)}&v=${encodeURIComponent(ruta)}`} alt={alt} className={`md-firma-img${circular ? ' is-circ' : ''}`} onError={() => setRota(true)} />;
}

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
      <Cabeza ico="signature" titulo="Firma y sello" sub="Se imprimen en certificados, recetas, indicaciones y notas de evolución." />
      <div className="md-firma-grid">
        <div className="md-firma-box ck-card">
          <div className="md-firma-title"><Icono n="signature" /> Firma digital</div>
          <div className="md-firma-prev"><Imagen ruta={m.firmaPath} alt="Firma" /></div>
        </div>
        <div className="md-firma-box ck-card">
          <div className="md-firma-title"><Icono n="stamp" /> Sello</div>
          <div className="md-firma-prev"><Imagen ruta={m.selloPath} alt="Sello" circular={forma === 'circular'} /></div>
          {m.puedeEditar && (
            <div className="ck-field md-forma"><label className="ck-label" htmlFor="mdSelloForma">Forma del sello</label>
              <select id="mdSelloForma" className="ck-select" value={forma} onChange={(e) => void cambiar(e.target.value === 'rectangular' ? 'rectangular' : 'circular')}>
                <option value="circular">Circular</option><option value="rectangular">Rectangular</option>
              </select></div>
          )}
        </div>
      </div>
      <p className="md-firma-hint"><Icono n="lightbulb" /> Las imágenes PNG con fondo transparente se ven mejor en los PDF. Recomendado: firma de 400×120 px y sello de 200×200 px.</p>
    </>
  );
}
