import { useRef, useState } from 'react';
import { colorEmp, inicialesEmp } from '@ecovita/shared';
import { Icono, abrirMenu, confirmar, toast } from '@/kit';
import { invalidar } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import { quitarLogo, srcLogo, subirLogo } from '../logo';
import { LOGO_BOTON, LOGO_CAMARA, LOGO_FICHA } from '../clases';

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
  const fondo = img ? undefined : { background: colorEmp(id) };
  const cara = img ? <img src={img} alt={`Logo de ${nombre}`} className="size-full rounded-3xl bg-white object-contain" /> : <span>{inicialesEmp(nombre)}</span>;
  if (!editar) return <div className={LOGO_FICHA} style={fondo}>{cara}</div>;
  return (
    <>
      <button type="button" className={cn(LOGO_FICHA, LOGO_BOTON, ocupado && 'pointer-events-none opacity-60')} style={fondo} aria-label={`Cambiar el logo de ${nombre}`}
        aria-busy={ocupado} onClick={(e) => (logo ? abrirMenu(e.currentTarget, [
          { ico: 'image-up', txt: 'Cambiar el logo', fn: () => input.current?.click() },
          { ico: 'trash-2', txt: 'Quitar el logo', danger: true, fn: () => void confirmar({ title: '¿Quitar el logo?', text: 'La empresa vuelve a mostrar sus iniciales. Puedes subir otro cuando quieras.', icon: 'warning', confirmButtonText: 'Quitar' })
            .then((c) => { if (c.isConfirmed) void quitarLogo(id).then((r) => { toast('ok', r.mensaje); refrescar(); }, (x: Error) => toast('error', x.message)); }) },
        ]) : input.current?.click())}>
        {cara}<span className={LOGO_CAMARA} aria-hidden="true"><Icono n="camera" /></span>
      </button>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => void subir(e.target.files?.[0])} />
    </>
  );
}
