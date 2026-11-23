# Plan · Actualizaciones seguras desde el CRM (Carlos, 23-nov-2026)

> Estado: **en el plan** (Carlos lo pidió anotar; se construye cuando él lo diga). Vive en Configuraciones ›
> Seguridad y accesos (o como módulo propio «Actualizaciones»).

## Lo que pidió Carlos
Que las mejoras de un módulo se puedan «adjuntar en un archivo» y aplicarse solas en el CRM.

## Por qué no se sube un archivo con código
Subir código desde la pantalla es la puerta más fácil para meter algo malicioso: quien entre con un administrador (o
le robe la clave) podría cambiar el sistema y leer datos de pacientes; y una actualización a medias puede dañar el CRM.
Choca con `docs/seguridad.md` (CSP, permisos por ruta, nada de código en línea).

## Cómo se hará (igual que WordPress u Odoo, pero firmado)
1. **Pantalla «Actualizaciones»**: versión instalada, novedades de cada mejora en palabras simples (qué cambia y en qué
   módulo), y el historial de versiones.
2. **«Actualizar ahora»**: no se sube nada. El servidor descarga la versión desde el repositorio oficial, comprueba la
   **firma** (solo versiones aprobadas y fusionadas a `main`), hace copia de la base, aplica el código y las
   migraciones `sql/pg/NNN-*.sql` solo, y si algo falla **vuelve a la versión anterior**. Queda en la bitácora.
3. **Interruptores de mejoras** (feature flags): una mejora puede llegar apagada y se enciende por módulo desde
   Configuración, sin tocar el código; se puede volver a apagar.
4. Solo el superadministrador actualiza; aviso a los usuarios conectados antes de reiniciar.

## Lo que ya existe
El despliegue automático al fusionar a `main`. Falta: novedades, botón con firma y reversa, e interruptores.
