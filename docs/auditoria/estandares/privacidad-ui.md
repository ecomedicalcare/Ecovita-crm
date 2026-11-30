# Estándar · Privacidad en la interfaz (PRI)

Lo usa el auditor de esta área. Los hallazgos siguen `_formato.md`; cada regla se cita como `privacidad-ui.md §N`.

1. Ningún dato de paciente en la URL (nombre, cédula o diagnóstico), solo ids. Revisar `useSearchParams` y los enlaces.
2. Nada clínico en `localStorage`, `sessionStorage` ni IndexedDB, salvo lo cifrado y documentado (POS sin conexión). Los borradores clínicos se guardan en el servidor.
3. Nada sensible en la consola, en el título de la pestaña (`document.title`) ni en las notificaciones del navegador.
4. Lo que se manda a la IA (Eco) va sin identificadores si no hace falta, y se avisa al usuario.
5. Las pantallas clínicas se tapan al quedar inactivas o al compartir pantalla, si la configuración lo pide. Complementa a `auditor-seguridad` (API) y a la Ley 172-13.
