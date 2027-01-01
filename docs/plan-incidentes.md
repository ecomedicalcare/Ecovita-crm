# Qué hacer ante un incidente de seguridad

> Guía corta para actuar sin pensar de más. La usa quien lleve Ecognia ese día. No es asesoría legal: lo marcado con ⚖️ lo
> confirma un abogado. Claves: `docs/rotacion-claves.md`. Respaldos: `docs/restaurar-respaldo.md`.

## Quién decide
| Papel | Persona | Teléfono |
|---|---|---|
| Responsable (decide y avisa) | _por definir_ | _fuera del repositorio_ |
| Sustituto | _por definir_ | _fuera del repositorio_ |
| Abogado | _por definir_ | _fuera del repositorio_ |

Los nombres y teléfonos se guardan impresos en la clínica, no aquí: este repositorio es público.

## Los primeros 30 minutos, siempre
1. **Anota la hora** y qué se vio, quién lo vio y dónde. Una foto de la pantalla ayuda.
2. **No borres nada** ni reinstales: se pierden las pruebas.
3. **Contén** con el caso de abajo que corresponda.
4. **Guarda las pruebas:** exporta la bitácora de esos días (Configuración › Seguridad › Bitácora) y baja un respaldo de la base.
5. **Avisa al responsable.** Solo esa persona habla con pacientes, prensa o proveedores.

## Caso 1 · Alguien entró con la cuenta de otra persona
1. Usuarios: desactiva la cuenta. Eso cierra sus sesiones.
2. Revisa en la bitácora qué hizo esa cuenta: entradas, fichas abiertas, exportaciones y cambios de permisos.
3. Cambia la contraseña, activa la verificación en dos pasos y vuelve a activar la cuenta.
4. Si era una cuenta con todos los permisos, sigue también el caso 2.

## Caso 2 · Se filtró una clave del servidor, de la base o de un proveedor
1. Cambia esa clave hoy, con los pasos de `docs/rotacion-claves.md`. Lee antes cuáles cifran datos.
2. Si era la de las sesiones, todos tendrán que volver a entrar. Es lo esperado.
3. Revisa en el panel del proveedor si hubo uso que no reconoces.
4. Si la clave llegó a GitHub, borrarla del archivo no basta: hay que cambiarla.

## Caso 3 · Datos de pacientes vistos o copiados sin permiso
1. Corta el acceso (caso 1) o quita el archivo o el enlace.
2. Haz la lista: qué pacientes, qué datos, desde cuándo y quién los vio. Las fichas abiertas están en la bitácora desde el 1-ene-2027.
3. ⚖️ Consulta al abogado a quién avisar y en qué plazo (Ley 172-13 y normas del expediente clínico).
4. Aviso a los pacientes, si corresponde: qué pasó, qué datos, qué se hizo, qué pueden hacer y a quién llamar.

## Caso 4 · Archivos cifrados o base dañada (ransomware)
1. Apaga el sitio desde el panel del hosting. No pagues ni respondas.
2. Cambia las claves del hosting, de FTP y de la base desde un equipo limpio.
3. Restaura el último respaldo bueno en una base **nueva**, sin pisar la dañada.
4. Comprueba pacientes, citas y cobros del último día antes de abrir el sitio.

## Caso 5 · El sitio no responde
1. Abre `/api/health`. Si no contesta, mira el último despliegue en GitHub › Actions.
2. Si cayó justo después de publicar, revierte ese cambio en GitHub: al fusionar el cambio contrario, se publica solo.
3. Si no hubo despliegue, abre un caso con el hosting. Mientras tanto, la clínica trabaja en papel.

## Después
1. Escribe en una página qué pasó, por qué, qué datos tocó y qué se cambia para que no se repita.
2. Anota cada tarea con responsable y fecha.
3. Revisa si hace falta avisar a alguien más. ⚖️

## Ensayo anual
- Restaurar un respaldo real en una base aparte y medir cuánto tarda.
- Simular el caso 1 con un usuario de prueba.
- Comprobar que los teléfonos de la lista siguen vigentes.
