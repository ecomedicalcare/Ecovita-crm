import { useRef, useState } from 'react';
import { inicialesEmp } from '@ecovita/shared';
import { Icono, abrirMenu, toast } from '@/kit';
import { invalidar } from '@/lib/consulta';
import { quitarLogo, srcLogo, subirLogo } from '../logo';
import '@/kit/estilos/modulos/empresas.css';

/** Logo de la cabecera de la ficha: quien puede editar lo cambia o lo quita (empresas-2); los demás solo lo ven. */
export function LogoEditable({ id, nombre, logo, editar }: { id: number; nombre: string; logo: string | null; editar: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [ocupado, setOcupado] = useState(false);
  const refrescar = () => invalidar('/api/empresas');
  const subir = async (f: File | undefined) => {
    if (!f) return;
    setOcupado(true);
    try { toast('ok', (await subirLogo(id, f)).mensaje); refrescar(); } catch (e) { toast('error', (e as Error).message); }
    finally { setOcupado(false); if (input.current) input.current.value = ''; }
  };
  const img = srcLogo(logo);
  const cara = img ? <img src={img} alt={`Logo de ${nombre}`} className="emp-card__logo-img" /> : <span>{inicialesEmp(nombre)}</span>;
  if (!editar) return <div className="emp-hero__logo">{cara}</div>;
  return (
    <>
      <button type="button" className={`emp-hero__logo emp-hero__logo--btn${ocupado ? ' is-busy' : ''}`} aria-label={`Cambiar el logo de ${nombre}`}
        onClick={(e) => (logo ? abrirMenu(e.currentTarget, [
          { ico: 'image-up', txt: 'Cambiar el logo', fn: () => input.current?.click() },
          { ico: 'trash-2', txt: 'Quitar el logo', danger: true, fn: () => void quitarLogo(id).then((r) => { toast('ok', r.mensaje); refrescar(); }, (x: Error) => toast('error', x.message)) },
        ]) : input.current?.click())}>
        {cara}<span className="emp-hero__logo-cam" aria-hidden="true"><Icono n="camera" /></span>
      </button>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => void subir(e.target.files?.[0])} />
    </>
  );
}
