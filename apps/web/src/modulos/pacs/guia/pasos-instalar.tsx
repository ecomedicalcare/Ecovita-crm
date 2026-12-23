import type { ReactNode } from 'react';
import type { DatosPuentes } from '@ecovita/shared';
import { Boton, BotonEnlace } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Comando, LISTA, NOTA, T, VINETAS } from './piezas';

/**
 * pacs-d4 (Carlos 23-dic-2026: «una guía paso a paso… tanto en Windows como en Mac»). Pasos 1 a 6: la computadora,
 * Docker, la red, el código y el instalador. Sale de lo que pasó en el piloto con el SonoScape E2: Docker para todos los
 * usuarios con WSL 2, la red como Privada, el firewall por programa y la dirección escrita sin nada más.
 */
export type So = 'windows' | 'mac';
export type Ctx = { so: So; origen: string; datos?: DatosPuentes; abrirCodigo: () => void };
export type PasoGuia = { id: string; titulo: string; icono: string; cuerpo: (c: Ctx) => ReactNode };
export const ZIP = '/descargas/puente-pacs.zip';

const requisitos: PasoGuia = {
  id: 'antes', titulo: 'Antes de empezar', icono: 'clipboard-list', cuerpo: ({ so }) => <>
    <p className="m-0">El puente es un programa que se queda encendido en una computadora de la clínica. Recibe las imágenes del ecógrafo
      y las manda solas al estudio del paciente en Ecognia. También le pasa al ecógrafo la lista de pacientes del día.</p>
    <ul className={VINETAS}>
      <li>Una computadora que pase <T>siempre encendida</T> en la clínica, en la <T>misma red</T> que el ecógrafo (puede ser la de recepción).</li>
      <li>{so === 'windows' ? <>Windows 10 u 11 de 64 bits, con usuario <T>administrador</T>.</> : <>macOS 13 o más nuevo, con la contraseña de un usuario administrador.</>} 4 GB de memoria o más y 20 GB libres.</li>
      <li>El ecógrafo conectado a la red por <T>cable</T> (muchos no tienen Wi-Fi), con su menú DICOM a mano.</li>
      <li>Unos 30 minutos la primera vez. Ten esta guía abierta en el celular mientras trabajas en la computadora.</li>
    </ul>
  </> };

const docker: PasoGuia = {
  id: 'docker', titulo: 'Instalar Docker Desktop', icono: 'package', cuerpo: ({ so }) => so === 'windows' ? <>
    <ol className={LISTA}>
      <li>Abre <T>docker.com/products/docker-desktop</T> y pulsa <T>Download for Windows – AMD64</T>.</li>
      <li>Abre el archivo descargado. Cuando pregunte, deja marcado <T>Use WSL 2 instead of Hyper-V</T> y elige instalarlo
        <T> para todos los usuarios</T> (All users). La instalación solo para tu usuario falla en muchas computadoras.</li>
      <li>Al terminar, <T>reinicia</T> la computadora.</li>
      <li>Abre Docker Desktop, acepta los términos y salta el inicio de sesión (<T>Skip</T>). Espera a que abajo diga <T>Engine running</T>.</li>
      <li>En el engrane (<T>Settings › General</T>) enciende <T>Start Docker Desktop when you sign in to your computer</T> y pulsa <T>Apply</T>.</li>
    </ol>
    <Aviso tono="aviso" titulo="Si sale un error de WSL o de «Virtual Machine Platform»">
      Abre PowerShell como administrador (paso 5 explica cómo), escribe estos dos comandos uno por uno, espera a que termine cada uno y reinicia:
      <div className="mt-2 grid gap-2"><Comando texto="wsl --install --no-distribution" /><Comando texto="wsl --update" /></div>
    </Aviso>
  </> : <>
    <ol className={LISTA}>
      <li>Mira qué chip tiene la Mac: toca la manzana arriba a la izquierda › <T>Acerca de esta Mac</T>. Dice <T>Apple M1, M2, M3…</T> o <T>Intel</T>.</li>
      <li>Abre <T>docker.com/products/docker-desktop</T> y descarga <T>Download for Mac – Apple Silicon</T> (chip M) o <T>Intel Chip</T>.</li>
      <li>Abre el archivo <T>Docker.dmg</T> y arrastra la ballena a <T>Aplicaciones</T>.</li>
      <li>Abre Docker desde Aplicaciones, acepta los términos, elige la configuración recomendada y escribe tu contraseña de la Mac.
        Salta el inicio de sesión (<T>Skip</T>). Espera a que abajo diga <T>Engine running</T>.</li>
      <li>En el engrane (<T>Settings › General</T>) enciende <T>Start Docker Desktop when you sign in to your computer</T> y pulsa <T>Apply</T>.</li>
    </ol>
  </> };

const red: PasoGuia = {
  id: 'red', titulo: 'Preparar la red de la computadora', icono: 'globe', cuerpo: ({ so }) => so === 'windows' ? <>
    <ol className={LISTA}>
      <li>Abre <T>Configuración › Red e Internet</T> y entra a la red que usas (<T>Wi-Fi</T> o <T>Ethernet</T>).</li>
      <li>En <T>Tipo de perfil de red</T> elige <T>Privada</T>. Si queda como Pública, Windows no deja entrar al ecógrafo.</li>
      <li>En <T>Configuración › Sistema › Inicio/apagado y batería › Pantalla y suspensión</T>, pon la suspensión en <T>Nunca</T> cuando está enchufada. Dormida no recibe imágenes.</li>
    </ol>
    <p className={NOTA}>Recomendado: pide a quien maneja el router que le reserve a esta computadora siempre la misma IP. Si la IP cambia,
      el ecógrafo deja de encontrarla y hay que corregirla en su menú.</p>
  </> : <>
    <ol className={LISTA}>
      <li>En <T>Ajustes del Sistema › Batería</T> (o <T>Energía</T>), activa <T>Evitar el reposo automático cuando la pantalla esté apagada</T>.
        En una MacBook, déjala siempre conectada al cargador. Dormida no recibe imágenes.</li>
      <li>En <T>Ajustes del Sistema › Red › Firewall</T>: si está activado, cuando aparezca <T>¿Permitir que Docker acepte conexiones entrantes?</T>,
        elige <T>Permitir</T>. Si no aparece, entra a <T>Opciones</T>, agrega Docker y marca <T>Permitir conexiones entrantes</T>.</li>
    </ol>
    <p className={NOTA}>Recomendado: pide a quien maneja el router que le reserve a esta Mac siempre la misma IP. Si la IP cambia,
      el ecógrafo deja de encontrarla.</p>
  </> };

const codigo: PasoGuia = {
  id: 'codigo', titulo: 'Sacar el código de vinculación', icono: 'link', cuerpo: ({ abrirCodigo }) => <>
    <p className="m-0">El código une esta computadora con Ecognia sin copiar claves largas. Vale <T>10 minutos y una sola vez</T>:
      sácalo justo antes del paso siguiente. Si se vence, saca otro.</p>
    <div><Boton variante="soft" icono="link" className="print:hidden" onClick={abrirCodigo}>Sacar el código ahora</Boton></div>
    <p className={NOTA}>También está en Configuración › PACS › Puente con los equipos › Vincular con código. Ponle de nombre el lugar, por ejemplo «Laptop recepción».</p>
  </> };

const instalar: PasoGuia = {
  id: 'instalar', titulo: 'Descargar y ejecutar el instalador', icono: 'download', cuerpo: ({ so, origen }) => <>
    <div><BotonEnlace variante="primary" icono="download" href={ZIP} download className="print:hidden">Descargar el instalador</BotonEnlace></div>
    {so === 'windows' ? <ol className={LISTA}>
      <li>En <T>Descargas</T>, clic derecho sobre <T>puente-pacs.zip › Extraer todo</T>, escribe <T>C:\</T> como destino y pulsa <T>Extraer</T>.
        Queda la carpeta <T>C:\puente-pacs</T>.</li>
      <li>Pulsa Inicio, escribe <T>PowerShell</T>, clic derecho sobre <T>Windows PowerShell › Ejecutar como administrador</T> y di que sí.
        PowerShell es la ventana azul donde se escriben comandos.</li>
      <li>Copia cada comando con el botón de al lado, pégalo con clic derecho y pulsa Enter:
        <div className="mt-2 grid gap-2"><Comando texto="cd C:\puente-pacs" /><Comando texto="powershell -ExecutionPolicy Bypass -File .\instalar.ps1" /></div></li>
    </ol> : <ol className={LISTA}>
      <li>Abre <T>Descargas</T> y haz doble clic en <T>puente-pacs.zip</T>: queda la carpeta <T>puente-pacs</T>.</li>
      <li>Abre <T>Terminal</T>: pulsa ⌘ + espacio, escribe <T>Terminal</T> y Enter. Es la ventana donde se escriben comandos.</li>
      <li>Copia cada comando con el botón de al lado, pégalo con ⌘V y pulsa Enter:
        <div className="mt-2 grid gap-2"><Comando texto="cd ~/Downloads/puente-pacs" /><Comando texto="bash instalar.sh" /></div></li>
    </ol>}
    <p className="m-0">El instalador hace dos preguntas:</p>
    <ul className={VINETAS}>
      <li><T>Dirección de Ecognia:</T> escribe solo esto y Enter (nada más en la línea):<div className="mt-2"><Comando texto={origen} /></div></li>
      <li><T>Código de vinculación:</T> el del paso 4.</li>
    </ul>
    <p className="m-0">La primera vez tarda de 5 a 10 minutos descargando. Al final muestra en verde <T>la IP y el puerto</T> que van en el ecógrafo:
      anótalos. También muestra una clave de Orthanc: guárdala, solo sirve en esa computadora.</p>
  </> };

export const PASOS_INSTALAR: PasoGuia[] = [requisitos, docker, red, codigo, instalar];
