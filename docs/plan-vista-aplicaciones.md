# Plan a futuro: vista de aplicaciones (Carlos, 7-dic-2026)

> «Créame un plan a futuro de hacer una modalidad de vista de aplicaciones del CRM con esa misma temática o un poco más
> moderna que la de Kontab, con opción de volver a la barra lateral normal. Que sea solo modo claro, delicado.»

**Estado:** plan. No se construye hasta que Carlos lo pida y cierre el módulo en curso (regla de CLAUDE.md).

## 1. Qué es
Es una segunda forma de navegar por Ecognia. En vez del menú lateral, se ve un **inicio con las aplicaciones en
cuadrícula**. Cada módulo es una tarjeta con su ícono, y al entrar a una aplicación arriba sale una **barra de su
sección** con sus pestañas. La referencia es la pantalla «Aplicaciones» de Kontab (`/inicio`), con estas mejoras:

- más aire y jerarquía;
- íconos sobre una pastilla suave en lugar del bloque de color fuerte;
- favoritos y recientes arriba;
- búsqueda grande (Ctrl+K);
- números vivos en cada tarjeta.

Se elige en **Personalizar › Tema y paleta › Navegación**, con dos opciones:
- **Menú lateral**, la de siempre y la predeterminada;
- **Aplicaciones**.

Se cambia al instante y se vuelve igual de fácil. También hay un botón «Volver al menú lateral» en el encabezado de la
vista. La elección es por usuario y se guarda en `usuario_preferencias`, como el resto de Personalizar.

## 2. Solo modo claro
- Con «Aplicaciones», Ecognia queda en claro: el interruptor de tema se oculta y `data-theme` queda en `light`.
- Al volver al menú lateral, se recupera el tema que el usuario tenía.
- Estilo delicado:
  - fondo de página gris muy claro;
  - tarjetas blancas con borde fino y sombra apenas visible;
  - texto gris pizarra;
  - el acento de la paleta solo en el ícono, el foco y lo activo;
  - sin corriente de fondo, sin vidrio fuerte y sin manchas.
- Se respetan la paleta, la densidad y el contenedor de Personalizar. «Solo cambia el acento» sigue vigente.

## 3. Pantallas

### 3.1 Inicio de aplicaciones (`/apps`)
1. **Encabezado** fino con:
   - logo;
   - empresa activa, con «Cambiar empresa», que lleva a `/empresa`;
   - buscador;
   - notificaciones;
   - Personalizar;
   - cuenta;
   - «Volver al menú lateral».
2. **Saludo y pulso del día**: 3 o 4 cifras del Dashboard (citas de hoy, por cobrar, estudios por informar, alertas),
   con las piezas del kit.
3. **Favoritos y recientes**: los favoritos del menú, que ya existen en `useFavoritos`, y los últimos 6 módulos abiertos.
4. **Cuadrícula de aplicaciones por grupo**, los mismos de `menu-ecognia.ts`: Operaciones, Módulos clínicos, Documentos
   médicos, Finanzas, Maestros, Gestión y Configuración.
   - Cada tarjeta lleva el ícono en una pastilla con el acento al 10 %, el nombre y una línea con su número vivo (las
     mismas insignias del menú: «3 por informar», «177 agotados»).
   - Los módulos sin permiso no salen.
   - Los que están «en camino» salen apagados, con su vista previa.
5. Primeros pasos de la empresa, solo mientras falten (como Kontab): completar Mi empresa, primer paciente, primera
   factura e invitar al equipo.

### 3.2 Dentro de una aplicación
- Arriba va la **barra de la aplicación**: ícono y nombre del módulo, y su menú desplegable de secciones, por ejemplo
  Ventas › Documentos, Clientes y Reportes.
- Las secciones salen de los submenús que ya existen (Agenda: Calendario, Tareas…).
- El botón de cuadrícula vuelve a `/apps`.
- No hay menú lateral. El contenido usa todo el ancho y conserva sus pestañas y filtros (orden pestañas → filtros →
  contenido).

### 3.3 Celular y tablet
- La cuadrícula baja a 3 columnas en tablet y a 2 en celular, desde 240 px.
- Se mantiene la barra inferior actual.

## 4. Cómo se construye (sin romper lo que hay)
- **Una sola fuente de verdad:** el mismo `menu-ecognia.ts`, los mismos permisos, insignias y favoritos. La vista de
  aplicaciones solo es otra forma de pintar ese menú.
- **Preferencia nueva:**
  - `navegacion: 'lateral' | 'apps'` en `packages/shared/src/preferencias.ts`, en la lista blanca y en los valores por
    defecto;
  - `data-nav` en `<html>` desde `marco/prepintado.ts`, para que no parpadee al cargar.
- **Marco:**
  - `marco/` elige entre `BarraLateral` y el nuevo `marco/apps/` (`InicioApps`, `BarraApp`, `TarjetaApp`);
  - cada archivo de menos de 300 líneas, con Tailwind y las piezas del kit, sin CSS nuevo en `modulos/`;
  - tokens nuevos, si hacen falta, solo en `estilos/tokens.css`.
- **Rutas:**
  - `/apps` como inicio cuando `navegacion = 'apps'`;
  - las demás rutas no cambian, así un enlace sirve en las dos vistas.
- **Accesibilidad:** la cuadrícula se recorre con las flechas, cada tarjeta es un enlace con nombre y número, el foco es
  visible y nada depende del mouse.
- **Movimiento:** al entrar, las tarjetas aparecen con un escalonado corto. Con «reducir movimiento» no se animan.

## 5. Rondas
| Ronda | Qué |
|---|---|
| apps-1 | Maqueta con capturas para Carlos: inicio, una aplicación por dentro y celular, comparada con Kontab. Solo después de su visto bueno sigue el resto |
| apps-2 | La preferencia `navegacion`, el cambio en Personalizar, el modo claro fijo y el botón «Volver al menú lateral» |
| apps-3 | El inicio `/apps`: pulso, favoritos y recientes, la cuadrícula por grupo con insignias y los primeros pasos |
| apps-4 | La barra de la aplicación con sus secciones y la navegación con teclado |
| apps-5 | Celular y tablet, pase de `ecovita-diseno` (critique, audit y polish), `unslop-ui` y `tools/qa-responsive.cjs` |

## 6. Decisiones para Carlos
1. ~~¿También en el celular?~~ **Decidido (Carlos, 12-dic):** sí. En el celular va como la pestaña «Apps», con el
   encabezado compacto y el botón «+ Crear»: `plan-vista-app.md` (app-1…7).
2. ¿Cuáles cifras van en el pulso del inicio? Propuesta: las 4 de arriba, según los permisos.
3. ¿El administrador puede fijar una vista para todos, o cada usuario elige? Propuesta: cada usuario elige.
