import { useEffect, useState } from 'react';
import { sedePoncheSchema, type SedePonche } from '@ecovita/shared';
import { Boton, Campo, CampoControl, Modal, toast, Apilado, useErrores, useCambios } from '@/kit';

import { APOYO, CAMPOS } from '../clases';
import { guardarSede } from './api';

/**
 * Ubicación de la sede para marcar con el teléfono (pon-1, D3): latitud, longitud y radio (150 m por defecto). «Usar mi
 * ubicación» toma la del equipo, pensado para hacerlo parado en la sede.
 */
export function ModalSede({ s, onCerrar }: { s: SedePonche | null; onCerrar: () => void }) {
  const [f, setF] = useState({ lat: '', lng: '', radio: '150' });
  const [ocupado, setOcupado] = useState(false);
  const cambios = useCambios(f, !!s, s);
  const [buscando, setBuscando] = useState(false);
  const e = useErrores();
  useEffect(() => { if (s) setF({ lat: s.lat?.toString() ?? '', lng: s.lng?.toString() ?? '', radio: String(s.radio_m) }); }, [s]);
  if (!s) return null;
  const aqui = () => {
    if (!navigator.geolocation) { toast('error', 'Este equipo no da su ubicación: escribe la latitud y la longitud a mano.'); return; }
    setBuscando(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setF((x) => ({ ...x, lat: p.coords.latitude.toFixed(6), lng: p.coords.longitude.toFixed(6) })); setBuscando(false); },
      () => { toast('error', 'No se pudo leer la ubicación: revisa el permiso del navegador.'); setBuscando(false); },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };
  const guardar = async () => {
    if (ocupado) return;
    const d = e.validar(sedePoncheSchema.safeParse({ id: s.id, lat: f.lat === '' ? undefined : Number(f.lat), lng: f.lng === '' ? undefined : Number(f.lng), radio_m: Number(f.radio) }));
    if (!d) return;
    setOcupado(true);
    try { toast('ok', (await guardarSede(d)).mensaje); onCerrar(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto onCerrar={onCerrar} antesDeCerrar={cambios.preguntar} icono="map-pin" titulo={`Ubicación de ${s.nombre}`}
      pie={<><Boton onClick={cambios.cerrarCon(onCerrar)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar ubicación</Boton></>}>
      <Apilado como="form" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        <p className={APOYO}>Desde el teléfono solo se podrá marcar dentro de este radio alrededor de la sede.</p>
        <Boton icono="map-pin" ocupado={buscando} className="self-start" onClick={aqui}>Usar mi ubicación</Boton>
        <div className={CAMPOS}>
          <CampoControl etiqueta="Latitud *" {...e.para('lat')}><Campo claseEntrada="tabular-nums" inputMode="decimal" value={f.lat} onChange={(e) => setF({ ...f, lat: e.target.value })} placeholder="18.486100" /></CampoControl>
          <CampoControl etiqueta="Longitud *" {...e.para('lng')}><Campo claseEntrada="tabular-nums" inputMode="decimal" value={f.lng} onChange={(e) => setF({ ...f, lng: e.target.value })} placeholder="-69.931200" /></CampoControl>
          <CampoControl etiqueta="Radio (metros)" {...e.para('radio')}><Campo claseEntrada="tabular-nums" type="number" min={50} max={1000} step={10} value={f.radio} onChange={(e) => setF({ ...f, radio: e.target.value })} /></CampoControl>
        </div>
      </Apilado>
    </Modal>
  );
}
