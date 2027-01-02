import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Boton, Campo, Icono } from '@/kit';
import { Card, CardContent } from '@/components/ui/card';
import { verificar2fa } from '@/modulos/perfil/api';
import { useAccion } from '@/modulos/perfil/useAccion';
import { FinDeNavegacion } from '@/marco/Marco';

const nada = () => undefined;

/** La tarjeta que sale en lugar de un módulo delicado: pide el código o, a quien no tiene los dos pasos, lo lleva a activarlos. */
export function PuertaCerrada({ modulo, falta }: { modulo: string; falta: 'codigo' | 'activar' }) {
  const navegar = useNavigate(), { pathname, search } = useLocation();
  const accion = useAccion(nada); // aplica la sesión nueva que manda la API: la puerta se abre sola
  const [codigo, setCodigo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => campo.current?.focus(), []);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (ocupado || codigo.trim().length < 6) return;
    setOcupado(true);
    const r = await accion(() => verificar2fa(codigo), true);
    if (r) return; // ya se está abriendo el módulo
    setOcupado(false);
    setCodigo('');
    campo.current?.focus();
  };
  const activar = () => navegar(`/perfil?configurar_2fa=1&volver=${encodeURIComponent(pathname + search)}#security`);

  return (
    <Card data-puerta={falta} className="mx-auto my-8 w-full max-w-md border-border max-sm:py-4">
      <CardContent className="grid gap-6 max-sm:px-4">
        <div className="grid justify-items-center gap-2 text-center">
          <span className="grid size-12 place-items-center rounded-md bg-acc-100 text-primary dark:text-primary-claro"><Icono n="shield-check" className="size-6" /></span>
          <h1 className="m-0 text-lg font-semibold text-balance">{falta === 'codigo' ? `Confirma que eres tú para abrir ${modulo}` : `${modulo} pide la verificación en dos pasos`}</h1>
          <p className="m-0 text-sm text-pretty text-muted-foreground">
            {falta === 'codigo'
              ? 'Escribe el código de 6 dígitos de tu app. Se pide una vez y vale para todos los módulos delicados durante 12 horas.'
              : 'Aquí hay información delicada del centro. Actívala con una app de tu teléfono: toma unos dos minutos y se hace una sola vez. El resto de Ecognia sigue abierto como siempre.'}
          </p>
        </div>
        {falta === 'codigo' ? (
          <form className="grid gap-4" onSubmit={enviar}>
            <Campo ref={campo} etiqueta="Código de tu app o uno de respaldo" autoComplete="one-time-code" maxLength={20} value={codigo} onChange={(e) => setCodigo(e.target.value)} />
            <Boton type="submit" variante="primary" icono="shield-check" className="w-full" ocupado={ocupado} disabled={codigo.trim().length < 6}>Abrir {modulo}</Boton>
          </form>
        ) : (
          <div className="grid gap-2">
            <Boton variante="primary" icono="shield-plus" className="w-full" onClick={activar}>Activar ahora</Boton>
            <Boton variante="ghost" className="w-full" onClick={() => navegar('/')}>Volver al inicio</Boton>
          </div>
        )}
      </CardContent>
      <FinDeNavegacion />
    </Card>
  );
}
