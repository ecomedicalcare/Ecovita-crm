import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import type { SesionPortal } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { CargandoValidacion, PaginaValidacion, type CentroPublico } from '@/components/ecognia/Validacion';
import { api, ErrorApi } from '@/lib/api';
import { guardarSesion, leer, sesionGuardada } from './api';
import { DocsPortal } from './DocsPortal';
import { FormEntrada } from './FormEntrada';

/**
 * Portal del paciente (qr-2b, V3–V4, Carlos, 18-dic-2026): /portal/V-…#k=CLAVE desde el QR del ticket, o /portal para
 * escribir los datos a mano. La clave llega en el fragmento (no viaja al servidor) y se borra de la barra al abrir.
 */
export default function PaginaPortal() {
  const { numero = '' } = useParams();
  const [clave] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('k') ?? '');
  const [s, setS] = useState<SesionPortal | null>(null), [centro, setCentro] = useState<CentroPublico | null>(null);
  const [cargando, setCargando] = useState(() => !!sesionGuardada()), [ocupado, setOcupado] = useState(false), [aviso, setAviso] = useState('');

  useEffect(() => {
    if (window.location.hash.includes('k=')) window.history.replaceState(window.history.state, '', window.location.pathname);
    api<CentroPublico>('/api/publico/certificado?centro=1').then(setCentro).catch(() => undefined);
  }, []);

  const abrir = (x: SesionPortal) => { guardarSesion(x.sesion); setS(x); setAviso(''); };
  const refrescar = async (sesion: string) => {
    setOcupado(true);
    try { abrir(await leer(sesion)); } catch (e) {
      guardarSesion('');
      setS(null);
      setAviso(e instanceof ErrorApi ? e.message : 'No se pudo cargar el portal. Inténtelo de nuevo.');
    } finally { setOcupado(false); setCargando(false); }
  };
  // Al volver de un documento (o recargar), la sesión guardada trae los documentos sin pedir la clave otra vez
  useEffect(() => { const g = sesionGuardada(); if (g) void refrescar(g); }, []);

  return (
    <PaginaValidacion titulo="Portal del paciente" centro={centro} sub="Portal del paciente" provista="Portal del paciente de">
      {aviso && <Aviso tono="aviso" icono="clock">{aviso}</Aviso>}
      {cargando ? <CargandoValidacion texto="Abriendo sus documentos…" /> : s ? (
        <DocsPortal s={s} ocupado={ocupado} onActualizar={() => void refrescar(s.sesion)}
          onSalir={() => { guardarSesion(''); setS(null); setAviso(''); }} />
      ) : (
        <FormEntrada numero={decodeURIComponent(numero)} clave={clave} onEntrar={abrir} />
      )}
    </PaginaValidacion>
  );
}
