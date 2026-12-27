import { useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import { Apilado, Boton, Campo, confirmar, Modal, Seleccion, toast, Vacio } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { useConsulta } from '@/lib/consulta';
import { APOYO } from '../clases';
import { CLAVE_TABLETAS, crearTableta, enlaceTableta, quitarTableta, tabletas } from './api';

/**
 * Nómina › Ponche › «Enlace para la tableta» (pon-5, Carlos 26-dic-2026): uno por sede, sin iniciar sesión. Solo se guarda
 * su huella, así que se ve una vez, con un código QR para abrirlo apuntando la cámara de la tableta.
 */
const fecha = (iso: string) => new Date(iso).toLocaleString('es-DO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export function ModalTableta({ onCerrar }: { onCerrar: () => void }) {
  const { datos: d, error } = useConsulta(CLAVE_TABLETAS, tabletas);
  const [elegida, setElegida] = useState('');
  const [nuevo, setNuevo] = useState<{ sede: number; url: string } | null>(null);
  const [ocupado, setOcupado] = useState<'' | 'crear' | 'quitar'>('');
  const s = d?.find((x) => String(x.sucursal_id) === elegida) ?? d?.[0];
  const url = nuevo && nuevo.sede === s?.sucursal_id ? nuevo.url : '';
  const qr = useMemo(() => { if (!url) return ''; const q = qrcode(0, 'M'); q.addData(url); q.make(); return q.createDataURL(6, 12); }, [url]);

  const crear = async () => {
    if (!s) return;
    if (s.creado_en && !(await confirmar({ title: `¿Cambiar el enlace de ${s.sede}?`, text: 'Las tabletas que usan el de ahora dejan de marcar hasta que abran el nuevo.', icon: 'warning', confirmButtonText: 'Cambiar enlace' })).isConfirmed) return;
    setOcupado('crear');
    try { const r = await crearTableta(s.sucursal_id); setNuevo({ sede: s.sucursal_id, url: enlaceTableta(r.llave) }); toast('ok', r.mensaje); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(''); }
  };
  const quitar = async () => {
    if (!s || !(await confirmar({ title: `¿Quitar el enlace de ${s.sede}?`, text: 'Sus tabletas dejan de marcar. Las marcas hechas se conservan.', icon: 'warning', confirmButtonText: 'Quitar enlace' })).isConfirmed) return;
    setOcupado('quitar');
    try { toast('ok', (await quitarTableta(s.sucursal_id)).mensaje); setNuevo(null); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(''); }
  };
  const copiar = () => void (navigator.clipboard?.writeText(url) ?? Promise.reject(new Error()))
    .then(() => toast('ok', 'Enlace copiado.'), () => toast('error', 'No se pudo copiar: selecciónalo y cópialo a mano.'));

  return (
    <Modal abierto onCerrar={onCerrar} icono="tablet" titulo="Enlace para la tableta" subtitulo="Para marcar en recepción con PIN y foto, sin iniciar sesión"
      pie={<>
        {s?.creado_en && <Boton variante="ghost" icono="trash-2" ocupado={ocupado === 'quitar'} disabled={!!ocupado} onClick={() => void quitar()}>Quitar enlace</Boton>}
        {url ? <Boton variante="primary" icono="copy" onClick={copiar}>Copiar enlace</Boton>
          : <Boton variante={s?.creado_en ? 'ghost' : 'primary'} icono="link" ocupado={ocupado === 'crear'} disabled={!s || !!ocupado} onClick={() => void crear()}>{s?.creado_en ? 'Cambiar enlace' : 'Crear enlace'}</Boton>}
      </>}>
      {error && !d ? <Vacio error icono="wifi-off" titulo="No se pudieron cargar los enlaces" detalle={error} />
        : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>
          : !s ? <Vacio icono="map-pin" titulo="No hay sedes activas" />
            : <Apilado>
              {d.length > 1 && <Seleccion etiqueta="Sede" valor={String(s.sucursal_id)} onCambiar={setElegida} opciones={d.map((x) => ({ valor: String(x.sucursal_id), etiqueta: x.sede }))} />}
              {url ? <>
                <Aviso tono="aviso" titulo="Se muestra una sola vez">Ábrelo ahora en la tableta de {s.sede}: apunta su cámara al código o manda el enlace. Quien lo tenga puede abrir el ponche, así que no lo compartas.</Aviso>
                <img src={qr} alt={`Código QR del enlace de ${s.sede}`} className="mx-auto w-48 rounded-md" />
                <Campo etiqueta="Enlace" type="url" readOnly value={url} onFocus={(e) => e.target.select()} />
              </> : <p className={APOYO}>{s.creado_en
                ? `El enlace de ${s.sede} se creó el ${fecha(s.creado_en)} y ${s.ultimo_uso ? `se usó por última vez el ${fecha(s.ultimo_uso)}` : 'todavía no se ha abierto en ninguna tableta'}; si se perdió, cámbialo por uno nuevo.`
                : `${s.sede} todavía no tiene enlace. Al crearlo verás un código para abrirlo en la tableta.`}</p>}
              <p className={APOYO}>En la tableta solo salen las personas que ya pusieron su PIN en «Ponchar».</p>
            </Apilado>}
    </Modal>
  );
}
