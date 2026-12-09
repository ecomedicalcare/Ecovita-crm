import { useState } from 'react';
import { Icono } from '@/kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Casilla } from '@/components/ecognia/Chips';
import { SeccionValidacion } from '@/components/ecognia/Validacion';
import { api, ErrorApi } from '@/lib/api';

/**
 * Aceptar la cotización desde su enlace (empresas-5, plan-empresas §7), sin iniciar sesión: nombre completo, cédula o
 * pasaporte y «Acepto». El servidor guarda quién, cuándo y desde dónde; la clínica la ve como aceptada en Empresas y Ventas.
 */
export function AceptarCotizacion({ token, alAceptar }: { token: string; alAceptar: () => void }) {
  const [f, setF] = useState({ nombre: '', documento: '', acepto: false });
  const [error, setError] = useState(''), [ocupado, setOcupado] = useState(false);
  const enviar = async () => {
    setError('');
    if (f.nombre.trim().length < 5) return setError('Escribe tu nombre completo.');
    if (f.documento.trim().length < 5) return setError('Escribe tu cédula o pasaporte.');
    if (!f.acepto) return setError('Marca «Acepto la cotización».');
    setOcupado(true);
    try { await api('/api/publico/factura', { method: 'POST', body: JSON.stringify({ token, ...f }) }); alAceptar(); }
    catch (e) { setError(e instanceof ErrorApi ? e.message : 'No se pudo aceptar la cotización. Inténtalo de nuevo.'); }
    finally { setOcupado(false); }
  };
  return (
    <SeccionValidacion icono="file-check" titulo="Aceptar la cotización">
      <form className="grid gap-3" noValidate onSubmit={(e) => { e.preventDefault(); void enviar(); }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field><FieldLabel htmlFor="acep-nombre">Nombre completo</FieldLabel>
            <Input id="acep-nombre" autoComplete="name" maxLength={120} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></Field>
          <Field><FieldLabel htmlFor="acep-doc">Cédula o pasaporte</FieldLabel>
            <Input id="acep-doc" maxLength={30} value={f.documento} onChange={(e) => setF({ ...f, documento: e.target.value })} /></Field>
        </div>
        <Casilla checked={f.acepto} onCheckedChange={(v) => setF({ ...f, acepto: v === true })} etiqueta="Acepto la cotización"
          ayuda="En nombre de la empresa, con los servicios, cantidades y precios que muestra." />
        {error && <FieldError role="alert">{error}</FieldError>}
        <Button type="submit" size="lg" disabled={ocupado}><Icono n="check" /> {ocupado ? 'Enviando…' : 'Aceptar cotización'}</Button>
      </form>
    </SeccionValidacion>
  );
}
