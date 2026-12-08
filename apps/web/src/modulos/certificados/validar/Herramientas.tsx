import { useState } from 'react';
import { Icono } from '@/kit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SeccionValidacion, TarjetaValidacion } from '@/components/ecognia/Validacion';
import { cn } from '@/lib/utils';

/**
 * Herramientas de la validación del certificado: el QR con el código corto y la URL, la comprobación del SHA-256 del
 * PDF (en el navegador, el archivo no se sube) y el formulario del código corto cuando el QR no sirve.
 */
export function QrYHash({ qr, url, codigo, hash }: { qr: string; url: string; codigo: string | null; hash: string | null }) {
  return (
    <TarjetaValidacion className="pt-4 pb-4">
      <SeccionValidacion icono="qr-code" titulo="QR de verificación">
        <div className="flex flex-wrap items-center gap-4 max-sm:flex-col max-sm:text-center">
          {/* El SVG lo arma qrcode-generator a partir de la URL pública: no lleva datos del usuario */}
          <div aria-label="QR de verificación" role="img" className="size-33 flex-none rounded-2xl border border-border bg-white p-2 *:block *:size-full" dangerouslySetInnerHTML={{ __html: qr }} />
          <div className="grid min-w-0 flex-1 basis-56 gap-1.5 max-sm:justify-items-center">
            {codigo && <><small className="text-xs text-muted-foreground">Código corto (para copias sin QR):</small>
              <span className="w-fit rounded-lg border border-dashed border-border bg-muted/50 px-3 py-1 font-mono text-lg font-bold tracking-widest">{codigo}</span></>}
            <span className="font-mono text-xs break-all text-muted-foreground">{url}</span>
          </div>
        </div>
      </SeccionValidacion>
      {hash && <Hash oficial={hash} />}
    </TarjetaValidacion>
  );
}

/** SHA-256 del PDF elegido, calculado en el navegador (crypto.subtle) y comparado con el hash oficial. */
function Hash({ oficial }: { oficial: string }) {
  const [res, setRes] = useState<{ ok: boolean | null; t: string }>({ ok: null, t: '' });
  const [sobre, setSobre] = useState(false);
  const verificar = async (f: File | undefined) => {
    if (!f) return;
    setRes({ ok: null, t: 'Calculando…' });
    try {
      const hex = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await f.arrayBuffer()))).map((b) => b.toString(16).padStart(2, '0')).join('');
      const ok = hex === oficial.trim().toLowerCase();
      setRes({ ok, t: ok ? 'Coincide: este archivo no ha sido modificado.' : 'No coincide: este archivo es distinto al emitido originalmente.' });
    } catch { setRes({ ok: false, t: 'No se pudo calcular el hash en este navegador.' }); }
  };
  const fuera = (e: React.DragEvent, s: boolean) => { e.preventDefault(); setSobre(s); };
  return (
    <SeccionValidacion icono="fingerprint" titulo="Integridad del PDF (SHA-256)">
      <p className="m-0 mb-3 font-mono text-xs break-all text-muted-foreground">{oficial}</p>
      <label htmlFor="val-verif-archivo" onDragEnter={(e) => fuera(e, true)} onDragOver={(e) => fuera(e, true)} onDragLeave={(e) => fuera(e, false)}
        onDrop={(e) => { fuera(e, false); void verificar(e.dataTransfer.files[0]); }}
        className={cn('relative flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed px-4 py-3 text-sm text-muted-foreground transition-colors focus-within:ring-3 focus-within:ring-ring/50 hover:border-primary hover:bg-primary/5',
          sobre ? 'border-primary bg-primary/5' : 'border-border bg-muted/40')}>
        <input type="file" id="val-verif-archivo" accept="application/pdf" className="sr-only" onChange={(e) => void verificar(e.target.files?.[0])} />
        <Icono n="file-text" className="size-6 flex-none text-foreground" />
        <span>¿Tienes el PDF? Selecciónalo o arrástralo aquí para confirmar que no fue alterado. Se procesa en tu navegador: <b className="text-foreground">no se sube a ningún servidor</b>.</span>
      </label>
      <p role="status" aria-live="polite" className={cn('m-0 mt-2 min-h-5 text-sm font-semibold', res.ok === true ? 'text-ok-texto' : res.ok === false ? 'text-destructive-texto' : 'text-muted-foreground')}>
        {res.ok !== null && <Icono n={res.ok ? 'circle-check' : 'circle-x'} className="mr-1.5 inline size-4 align-text-bottom" />}{res.t}
      </p>
    </SeccionValidacion>
  );
}

/** «¿Tienes el código corto?»: cuando el QR no abre, se escribe el código impreso en la copia. */
export function FormCodigo({ inicial, enviar }: { inicial: string; enviar: (c: string) => void }) {
  const [cod, setCod] = useState(inicial);
  return (
    <form className="grid justify-items-center gap-2 border-t border-dashed border-border bg-muted/40 px-5 pt-5 pb-6"
      onSubmit={(e) => { e.preventDefault(); enviar(cod.trim().toUpperCase()); }}>
      <label htmlFor="val-codigo-input" className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground">
        <Icono n="keyboard" className="size-4" /> ¿Tienes el código corto del certificado?</label>
      <div className="flex flex-wrap justify-center gap-2">
        <Input id="val-codigo-input" maxLength={8} placeholder="A3F7K9M" value={cod} onChange={(e) => setCod(e.target.value)} autoComplete="off" autoCapitalize="characters"
          spellCheck={false} required pattern="[A-Za-z0-9]{6,8}" className="h-11 w-48 text-center font-mono text-lg font-bold tracking-widest uppercase" />
        <Button type="submit" className="h-11">Verificar</Button>
      </div>
    </form>
  );
}
