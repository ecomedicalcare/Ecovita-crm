# Página de pausa de Ecognia («Eco en la red»)

Es la página que ve la clínica mientras Ecognia está en mantenimiento: la identidad de Ecognia, un aviso de que vuelve
en unos minutos y un juego con Eco, el asistente de IA (salta los nudos y junta las luces del hilo neuronal).

## Cómo poner Ecognia en pausa
1. Descarga `tools/pausa/pausa-ecognia.html`.
2. Por FTP, súbelo a la carpeta del sitio (`Eco-crm`, al lado de `web.config`) **con el nombre `app_offline.htm`**.
3. Para volver, borra `app_offline.htm`. La página revisa `/api/health` cada 20 segundos: cuando responde, avisa
   «Ecognia ya está de vuelta» y, si nadie está jugando, entra sola a los 5 segundos.

## Reglas
- **En el repositorio nunca se llama `app_offline.htm`.** El despliegue sube `deploy/sitio/` (ver
  `tools/empaquetar-smarterasp.sh`), y esta carpeta no entra ahí; si un archivo con ese nombre llegara al servidor,
  Ecognia quedaría en pausa sola.
- Mientras `app_offline.htm` existe, IIS no sirve nada más del sitio: por eso todo va dentro de un solo archivo
  (estilos, código, logo, favicon y la letra del sistema). No se pide nada a Ecognia ni a terceros.
- Fuera del ASCII todo va escapado, así se lee bien aunque el servidor no diga que es UTF-8.
- El récord se guarda solo en el navegador (`localStorage`, clave `ecognia-pausa-record`). No se guarda nada más.

## Cómo cambiarla
Fuente: `pagina.html` (estructura y estilos), `eco.js` (la esfera de Eco), `juego.js` (el juego) y `pagina.js` (lo que
dice Eco, los controles y la revisión de vuelta). Después de editar, arma el archivo único y súbelo al repositorio:

```bash
node tools/pausa/armar.mjs
```
