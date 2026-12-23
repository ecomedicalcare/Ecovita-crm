import { useEffect, useState } from 'react';
import { apiBlob } from '@/lib/api';
import * as api from '../api';

/**
 * pacs-d4 (piloto 23-dic-2026): la miniatura de la bandeja es un archivo clínico y la API la entrega solo con la sesión.
 * Un <img src> no manda el token, así que salía rota: se pide con apiBlob y se muestra como URL local (blob:).
 */
export function Miniatura({ id }: { id: number }) {
  const [url, setUrl] = useState<string | null>(null);
  const [falla, setFalla] = useState(false);
  useEffect(() => {
    let vivo = true, u: string | null = null;
    apiBlob(api.urlSinAsignar(id)).then((b) => { u = URL.createObjectURL(b); if (vivo) setUrl(u); else URL.revokeObjectURL(u); }).catch(() => { if (vivo) setFalla(true); });
    return () => { vivo = false; if (u) URL.revokeObjectURL(u); };
  }, [id]);
  const caja = 'h-24 w-32 rounded-md border border-border bg-muted object-cover';
  if (!url) return <div className={caja} role="img" aria-label={falla ? 'No se pudo cargar la imagen' : 'Cargando imagen'} />;
  return <img src={url} alt="" className={caja} />;
}
