import { BotonEnlace, nf } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { Aviso } from '@/components/ecognia/Bloques';
import { estadoDe } from '../../configuracion/secciones/PacsPuente';
import { LISTA, NOTA, T, VINETAS } from './piezas';
import type { PasoGuia } from './pasos-instalar';

/**
 * pacs-d4 · pasos 6 a 9 de la guía del puente: comprobar en vivo que está en línea, configurar el equipo (con lo que se
 * vio en el SonoScape E2), darlo de alta con un AE Title propio y la prueba de punta a punta. Al final, los problemas
 * que salieron en el piloto con su arreglo.
 */
const CFG_PACS = '/configuracion/servicios?s=pacs';

const comprobar: PasoGuia = {
  id: 'linea', titulo: 'Comprobar que el puente está en línea', icono: 'activity', cuerpo: ({ datos }) => {
    const activos = datos?.puentes.filter((p) => p.estado === 'activo') ?? [];
    return <>
      <p className="m-0">Antes de un minuto, el puente tiene que aparecer aquí como <T>En línea</T>. Esta parte se actualiza sola.</p>
      <div className="grid gap-2" aria-live="polite">
        {!datos ? <p className={NOTA}>Leyendo el estado del puente…</p>
          : !activos.length ? <Aviso tono="aviso" titulo="Todavía no hay ningún puente vinculado">Termina el paso 5. Si el código se venció, saca otro y vuelve a ejecutar el instalador.</Aviso>
          : activos.map((p) => { const e = estadoDe(p); return (
            <p key={p.id} className="m-0 flex flex-wrap items-center gap-2"><T>{p.nombre}</T> <Insignia tono={e.tono} punto>{e.texto}</Insignia>
              {p.ultimo_error && <span className="text-destructive">Último error: {p.ultimo_error}</span>}</p>); })}
      </div>
    </>;
  } };

const equipo: PasoGuia = {
  id: 'equipo', titulo: 'Configurar el ecógrafo', icono: 'scan-line', cuerpo: () => <>
    <p className="m-0">En el ecógrafo entra a su menú DICOM (en el SonoScape: <T>System Settings › DICOM</T>). Los nombres cambian un poco
      según la marca, pero siempre son estas tres cosas:</p>
    <ol className={LISTA}>
      <li><T>Nombre propio del equipo.</T> En <T>Local Setting</T> (o «Local AE»), cambia el <T>AE Title</T> por uno único: mayúsculas,
        sin espacios, hasta 16 letras, por ejemplo <T>SONOE2</T>. Muchos traen «AE» de fábrica y así Ecognia no distingue un equipo de otro. Pulsa <T>Apply</T>.</li>
      <li><T>Servidor de imágenes.</T> En <T>Dicom Service › Add</T>: Service Type <T>Storage</T>, Service Name <T>ECOGNIA</T>, AE Title <T>ECOGNIA</T>,
        IP y puerto <T>los que mostró el instalador</T> (la IP de la computadora, no la del ecógrafo; el puerto casi siempre es 4242). Guarda y pulsa
        <T> Verify</T>: tiene que decir <T>Success</T>.</li>
      <li><T>Lista de trabajo.</T> Otra vez <T>Add</T>: Service Type <T>Worklist</T>, con el mismo nombre, AE Title, IP y puerto. En
        <T> Study Type</T> elige <T>Only Ultrasound</T> (o All) y en <T>Query Date</T>, <T>Today</T>. Pulsa <T>Verify</T>.</li>
    </ol>
    <ul className={VINETAS}>
      <li>Deja la compresión de imágenes 2D en <T>Ninguna</T> y activa <T>Send at end of exam</T> (mandar al terminar el examen).</li>
      <li><T>Ping</T> casi siempre falla con Windows y con la Mac, y no importa. Lo que vale es <T>Verify</T>.</li>
      <li>Si ya hay otro sistema en la lista (por ejemplo otro PACS), déjalo como está: el ecógrafo manda a los dos.</li>
    </ul>
  </> };

const alta: PasoGuia = {
  id: 'alta', titulo: 'Dar de alta el equipo en Ecognia', icono: 'badge-check', cuerpo: ({ datos }) => <>
    <ol className={LISTA}>
      <li>Abre Configuración › PACS › <T>Equipos de imágenes</T> y pulsa <T>Dar de alta un equipo</T>.</li>
      <li>Nombre (por ejemplo «Ecógrafo SonoScape E2»), modalidad <T>Ecografía</T> y el <T>mismo AE Title</T> que pusiste en el equipo (SONOE2).</li>
      <li>La IP del ecógrafo es opcional, pero ayuda a encontrarlo. Deja encendidos <T>Worklist</T> y <T>Activo</T> y pulsa <T>Guardar</T>.</li>
    </ol>
    <p className={NOTA}>Solo las imágenes de un equipo dado de alta entran solas al estudio. Las de un equipo desconocido esperan en «Imágenes sin asignar»
      para que una persona confirme el paciente.{datos ? ` Hoy hay ${nf(datos.equipos)} equipo${datos.equipos === 1 ? '' : 's'} dado${datos.equipos === 1 ? '' : 's'} de alta.` : ''}</p>
    <div><BotonEnlace variante="soft" icono="settings" href={CFG_PACS} className="print:hidden">Abrir los equipos</BotonEnlace></div>
  </> };

const prueba: PasoGuia = {
  id: 'prueba', titulo: 'Hacer una prueba completa', icono: 'flask-conical', cuerpo: ({ datos }) => <>
    <ol className={LISTA}>
      <li>En Ecognia crea un estudio de ecografía para un paciente (PACS › Nuevo estudio).</li>
      <li>En el ecógrafo pulsa <T>New Patient › WorkList</T>. Aparece el paciente con su número de estudio: elígelo. No escribas los datos a mano.</li>
      <li>Toma 2 o 3 imágenes y termina el examen (<T>End Exam</T>).</li>
      <li>Espera 1 o 2 minutos: el puente espera un minuto sin imágenes nuevas antes de mandarlas. Abre el estudio en Ecognia: ahí están.</li>
    </ol>
    {!!datos?.sin_asignar && <Aviso tono="aviso" titulo={`Hay ${nf(datos.sin_asignar)} ${datos.sin_asignar === 1 ? 'imagen' : 'imágenes'} sin asignar`}
      accion={<BotonEnlace variante="soft" icono="inbox" href="/pacs/sin-asignar" className="print:hidden">Ver la bandeja</BotonEnlace>}>
      Llegaron, pero no se unieron solas: el AE Title del equipo no está dado de alta o no coincide. Asígnalas al estudio y revisa el paso 8.</Aviso>}
  </> };

const problemas: PasoGuia = {
  id: 'problemas', titulo: 'Si algo falla', icono: 'life-buoy', cuerpo: ({ so }) => <ul className={VINETAS}>
    <li><T>Verify dice Fail.</T> Revisa que la IP sea la de la computadora (no la del ecógrafo) y el puerto el del instalador, que Docker diga Engine running
      {so === 'windows' ? ' y que la red esté como Privada. Vuelve a ejecutar el instalador como administrador: agrega los permisos del firewall que faltan.' : ' y que el firewall de la Mac permita a Docker.'}</li>
    <li><T>La lista de trabajo sale vacía.</T> El estudio tiene que estar «Solicitado» o «En proceso» y de ecografía. Con Query Date «Today» salen también los
      pendientes de los últimos 7 días. Si dice «Connect to Scp Failed», falta el servidor de tipo Worklist del paso 7.</li>
    <li><T>Las imágenes caen en «Imágenes sin asignar».</T> El AE Title del equipo no está dado de alta o no es igual al del paso 7 (cuidado con espacios y mayúsculas).</li>
    <li><T>El puente sale «Fuera de línea».</T> La computadora se durmió, se apagó, no tiene internet o Docker está cerrado. Ábrelo y espera un minuto.</li>
    <li><T>Escribí mal la dirección o el código.</T> En la carpeta del puente borra el archivo <T>.env</T> {so === 'windows' ? <>(en PowerShell: <T>del .env</T>)</> : <>(en Terminal: <T>rm .env</T>)</>},
      saca un código nuevo y vuelve a ejecutar el instalador.</li>
    <li><T>Otro PACS ya usa el puerto 4242 en esa computadora.</T> El instalador lo nota y usa el 4243: ponlo así en el ecógrafo.</li>
    <li><T>Cambió la IP de la computadora.</T> Corrígela en los dos servidores del ecógrafo y reserva la IP en el router.</li>
  </ul> };

export const PASOS_EQUIPO: PasoGuia[] = [comprobar, equipo, alta, prueba];
export const AYUDA: PasoGuia = problemas;
