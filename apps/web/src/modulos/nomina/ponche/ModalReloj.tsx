import { useEffect, useState } from 'react';
import { CONEXIONES_RELOJ, NOMBRE_CONEXION, ZONA_RELOJ, relojSchema, type ConexionReloj, type RelojFila } from '@ecovita/shared';
import { Apilado, Boton, Campo, CampoControl, Modal, toast, Seleccion, useErrores, useCambios } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Casilla } from '@/components/ecognia/Chips';
import { useConsulta } from '@/lib/consulta';

import { APOYO, CAMPOS } from '../clases';
import { CLAVE_HORARIOS, guardarReloj, horarios, servidorEcognia } from './api';

/**
 * Agregar o editar un reloj (pon-3a, R1): sirve cualquier marca. Lo que cambia es la conexión; según ella, la ventana dice
 * qué escribir en el reloj. La llave (API y eventos HTTP, pon-3b) se ve una sola vez, al crearla.
 */
const VACIO = { nombre: '', sucursal_id: '', conexion: 'adms' as ConexionReloj, serie: '', marca: '', modelo: '', zona: ZONA_RELOJ, ip_permitida: '', usa_teclas: false, activo: true };
const copiar = (t: string) => void (navigator.clipboard?.writeText(t) ?? Promise.reject(new Error()))
  .then(() => toast('ok', 'Copiado.'), () => toast('error', 'No se pudo copiar: selecciónalo y cópialo a mano.'));

/** Un dato para escribir en el reloj, con su botón de copiar. */
function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <span className="text-sm text-muted-foreground">{etiqueta}:</span>
      <code className="min-w-0 break-all rounded-md bg-muted p-2 text-sm">{valor}</code>
      <Boton tamano="sm" icono="copy" onClick={() => copiar(valor)}>Copiar</Boton>
    </div>
  );
}

function Instrucciones({ conexion }: { conexion: ConexionReloj }) {
  const s = servidorEcognia();
  if (conexion === 'adms') return (
    <Aviso titulo="Qué escribir en el reloj">
      <div className="flex flex-col gap-2">
        <span>En el reloj: Menú › Comunicación › Servidor en la nube (también «Cloud Server», «ADMS» o «Push»).</span>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2"><Dato etiqueta="Dirección del servidor" valor={s.host} /><Dato etiqueta="Puerto" valor={s.puerto} /></div>
        <span>Encienda «Nombre de dominio» si la dirección no es un número y deje el proxy apagado. El reloj aparece aquí como conectado en un minuto.</span>
      </div>
    </Aviso>
  );
  if (conexion === 'api') return (
    <Aviso titulo="Cómo se usa la API">
      <div className="flex flex-col gap-2">
        <Dato etiqueta="POST" valor={`${s.url}/api/reloj/marcas`} />
        <span>Con la cabecera «Authorization: Bearer» y la llave que se muestra al guardar. Cuerpo: {'{"marcas":[{"codigo":"12","hora":"2026-12-15 08:03:00","estado":"0"}]}'}.</span>
      </div>
    </Aviso>
  );
  if (conexion === 'archivo') return <Aviso titulo="Cómo se usa">Baje el archivo del reloj (memoria USB o su programa) y súbalo con «Subir archivo» en la lista de relojes.</Aviso>;
  return (
    <Aviso titulo="Qué escribir en el reloj">
      <div className="flex flex-col gap-2">
        <span>Hikvision: Configuración › Red › Avanzado › «Escucha HTTP» (HTTP Listening). Dahua: Red › «Subir eventos» (HTTP).
          Otros: donde diga «webhook» o «servidor de eventos».</span>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2"><Dato etiqueta="Dirección del servidor" valor={s.host} /><Dato etiqueta="Puerto" valor={s.puerto} /></div>
        <span>Protocolo HTTP o HTTPS (el que use Ecognia) y formato JSON. La ruta lleva la llave: se ve al crear el reloj o con «Nueva llave» en la lista.
          Si el reloj tiene modo de asistencia, encienda «El reloj indica el tipo con sus teclas».</span>
      </div>
    </Aviso>
  );
}
/** La dirección a la que el reloj manda las marcas, según su conexión. */
const direccion = (conexion: ConexionReloj, llave: string) =>
  conexion === 'http' ? `/api/reloj/eventos/${llave}` : `${servidorEcognia().url}/api/reloj/marcas`;

export function LlaveReloj({ abierto, titulo, llave, conexion, onCerrar }: { abierto: boolean; titulo: string; llave: string; conexion: ConexionReloj; onCerrar: () => void }) {
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} icono="key-round" titulo={titulo} pie={<Boton variante="primary" onClick={onCerrar}>Cerrar</Boton>}>
      <Apilado>
        <Aviso tono="aviso" titulo="Se muestra una sola vez">Cópiela ahora y póngala en el reloj o en el programa. Si se pierde, cree otra.</Aviso>
        <Dato etiqueta="Llave" valor={llave} />
        <Dato etiqueta={conexion === 'http' ? 'Ruta en el reloj' : 'Dirección'} valor={direccion(conexion, llave)} />
      </Apilado>
    </Modal>
  );
}

export function ModalReloj({ r, onCerrar }: { r: RelojFila | 'nuevo' | null; onCerrar: () => void }) {
  const { datos: h } = useConsulta(CLAVE_HORARIOS, horarios);
  const [f, setF] = useState(VACIO);
  const [ocupado, setOcupado] = useState(false);
  const [llave, setLlave] = useState<string | null>(null);
  const e = useErrores();
  const cambios = useCambios(f, !!r);
  useEffect(() => {
    setLlave(null);
    if (r && r !== 'nuevo') setF({ nombre: r.nombre, sucursal_id: String(r.sucursal_id), conexion: r.conexion, serie: r.serie ?? '', marca: r.marca ?? '', modelo: r.modelo ?? '',
      zona: r.zona, ip_permitida: r.ip_permitida ?? '', usa_teclas: r.usa_teclas, activo: r.activo });
    else setF({ ...VACIO, sucursal_id: h?.sedes.length === 1 ? String(h.sedes[0]!.id) : '' });
  }, [r, h]);
  if (!r) return null;
  if (llave) return <LlaveReloj abierto titulo={`Llave de ${f.nombre}`} llave={llave} conexion={f.conexion} onCerrar={onCerrar} />;
  const guardar = async () => {
    if (ocupado) return;
    const d = e.validar(relojSchema.safeParse({ ...f, id: r === 'nuevo' ? undefined : r.id, sucursal_id: Number(f.sucursal_id) }));
    if (!d) return;
    setOcupado(true);
    try {
      const res = await guardarReloj(d);
      toast('ok', res.mensaje);
      if (res.llave) setLlave(res.llave); else onCerrar();
    } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  const t = (k: keyof typeof VACIO) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal abierto onCerrar={onCerrar} antesDeCerrar={cambios.preguntar} icono="fingerprint" tamano="lg" titulo={r === 'nuevo' ? 'Agregar reloj' : `Editar ${r.nombre}`}
      pie={<><Boton onClick={cambios.cerrarCon(onCerrar)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar reloj</Boton></>}>
      <Apilado como="form" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        <p className={APOYO}>Sirve cualquier marca. La marca y el modelo son solo para reconocerlo; lo que importa es cómo entrega las marcas.</p>
        <div className={CAMPOS}>
          <CampoControl etiqueta="Nombre *" {...e.para('nombre')}><Campo value={f.nombre} onChange={t('nombre')} placeholder="Reloj de la entrada" /></CampoControl>
          <CampoControl etiqueta="Sede *" {...e.para('sucursal_id')}><Seleccion valor={f.sucursal_id} onCambiar={(v) => t('sucursal_id')({ target: { value: v } })} opciones={[{ valor: "", etiqueta: "Elige la sede" }, ...(h?.sedes ?? []).map((s) => ({ valor: String(s.id), etiqueta: s.nombre }))]} /></CampoControl>
          <CampoControl etiqueta="Conexión *" {...e.para('conexion')}><Seleccion valor={f.conexion} onCambiar={(v) => t('conexion')({ target: { value: v } })} opciones={[...CONEXIONES_RELOJ.map((c) => ({ valor: String(c), etiqueta: NOMBRE_CONEXION[c] }))]} /></CampoControl>
          <CampoControl etiqueta={f.conexion === 'adms' ? 'Número de serie *' : 'Número de serie'} ayuda="En el reloj: Menú › Sistema › Información del equipo" {...e.para('serie')}>
            <Campo value={f.serie} onChange={t('serie')} autoComplete="off" /></CampoControl>
          <CampoControl etiqueta="Marca" {...e.para('marca')}><Campo value={f.marca} onChange={t('marca')} placeholder="ZKTeco, Hikvision, Anviz…" /></CampoControl>
          <CampoControl etiqueta="Modelo" {...e.para('modelo')}><Campo value={f.modelo} onChange={t('modelo')} /></CampoControl>
          <CampoControl etiqueta="Zona horaria del reloj" {...e.para('zona')}><Campo value={f.zona} onChange={t('zona')} /></CampoControl>
          {f.conexion !== 'archivo' && <CampoControl etiqueta="IP permitida" ayuda="Opcional: solo acepta marcas desde esta IP pública" {...e.para('ip_permitida')}>
            <Campo claseEntrada="tabular-nums" inputMode="decimal" value={f.ip_permitida} onChange={t('ip_permitida')} /></CampoControl>}
        </div>
        <fieldset className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
          <Casilla etiqueta="El reloj indica el tipo con sus teclas" checked={f.usa_teclas} onCheckedChange={(v) => setF({ ...f, usa_teclas: v === true })}
            ayuda="Enciéndalo solo si en el reloj se toca Entrada, Salida o Almuerzo al marcar. Apagado, Ecognia lo deduce con el turno." />
          <Casilla etiqueta="Activo" checked={f.activo} onCheckedChange={(v) => setF({ ...f, activo: v === true })} ayuda="Apagado, el reloj no puede mandar marcas." />
        </fieldset>
        <Instrucciones conexion={f.conexion} />
      </Apilado>
    </Modal>
  );
}
