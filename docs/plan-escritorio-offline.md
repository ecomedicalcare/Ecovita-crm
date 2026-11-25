# Plan a futuro: Ecognia de escritorio que trabaja sin internet

> Pedido de Carlos (25-nov-2026): una versión de escritorio para **Mac (desde macOS High Sierra 10.13)** y **Windows** que
> siga funcionando si se cae la red, para que el centro no se detenga, y que al volver internet **suba y baje todo lo
> que se hizo**. Es un plan: no se construye hasta que Carlos lo apruebe. Se hace **después** de terminar la migración
> (y antes o junto con el corte del CRM PHP, según decida Carlos).

## 1. Qué se quiere lograr
- Recepción, Agenda, cobros, Caja, historia clínica, recetas y certificados siguen funcionando **sin internet**.
- Varias computadoras del centro siguen viéndose entre sí sin internet (misma red local).
- Al volver internet, todo se sincroniza solo con la nube (servidor central) **sin duplicar ni perder** nada, y se
  avisa de cualquier conflicto para que una persona decida.
- Se instala como un programa normal (icono, se abre sin navegador) y se actualiza solo.

## 2. Lo que limita a High Sierra (hay que decidirlo)
- High Sierra (10.13) y Mojave (10.14) se quedaron en **Chrome 116**: Google, Electron (≥ 27) y Tauri 2 ya no los
  soportan. Consecuencias:
  - Para esas Mac solo sirve **Electron 26** (Chromium 116), que ya no recibe parches de seguridad.
  - La web tendría que seguir funcionando en Chromium 116 (hoy se compila para navegadores modernos).
- Propuesta:
  - **Versión moderna** para macOS 11+ y Windows 10/11, con Electron vigente y parches al día.
  - **Versión «heredada»** solo para las Mac viejas, con Electron 26: funciones completas, con el aviso de que ese
    equipo ya no recibe actualizaciones de seguridad de Apple ni de Chromium.
  - Recomendación: actualizar esas Mac a macOS 11+ (si el equipo lo permite) o usarlas solo como terminales.

## 3. Arquitectura propuesta: «nodo local» del centro
```
 [PC recepción]  [PC consultorio]  [Mac]        ← app de escritorio (Electron), cada una con su caché
        \              |             /
         └──── red local del centro ───┘
                       |
              [Nodo local Ecognia]            ← un equipo del centro (o un mini-PC): API + PostgreSQL local
                       |  (cuando hay internet)
              [Servidor en la nube]           ← el Ecognia de siempre (fuente de verdad)
```
- **Por qué un nodo y no una base en cada PC:** con una base por equipo, dos recepcionistas sin internet no ven lo que
  hizo la otra, y los choques se multiplican. Con un nodo, el centro trabaja como si nada; solo el nodo habla con la nube.
- El **nodo** es la misma API de Ecognia con PostgreSQL local (mismo código, mismas migraciones), en modo «sucursal».
- Las apps de escritorio buscan primero la nube; si no responde, usan el nodo de la red local; si tampoco hay nodo
  (un equipo suelto), trabajan con su **caché local cifrada** (lectura y una cola de cambios).
- Sin nodo, también se puede ofrecer solo la **PWA** (la web instalada en Chrome/Edge) con caché sin conexión: es más
  barata, pero solo para consultar y anotar en cola.

## 4. Sincronización (lo delicado)
- **Identificadores globales:** toda fila nueva lleva un UUID (además del id), así lo creado sin internet nunca choca.
  Las tablas se preparan en una migración (columna `uid uuid`, índices).
- **Bitácora de cambios (outbox):** cada cambio queda en una cola con quién, cuándo, qué tabla y qué antes/después; al
  volver internet se envía en orden y la nube responde qué aceptó. La nube manda de vuelta lo que cambió en ella.
- **Reglas por tipo de dato:**
  - Dinero y documentos (cobros, facturas, asientos, recetas firmadas): **solo se agregan**; nunca se pisan. Anular es
    otro registro.
  - Fichas (paciente, cita): por campo, gana el último cambio. Si los dos lados cambiaron el mismo campo, se guardan
    los dos y se avisa en una bandeja «Conflictos por revisar».
  - Configuración: solo se cambia en la nube (sin conexión se ve, no se edita).
- **Numeración sin internet:** cada nodo recibe por adelantado un **bloque reservado**:
  - Facturas y recibos: `FAC-S1-…`.
  - NCF: un rango propio de la secuencia.
  - Así dos sedes o el nodo y la nube nunca dan el mismo número.
- **e-CF sin internet:** la DGII permite la **contingencia**:
  - Se factura sin conexión (e-CF firmado en el nodo o serie B, según la norma vigente).
  - Se envía a la DGII al volver internet, dentro del plazo.
  - Lo hace la cola de fin-5c.
- **Archivos** (PACS, PDF, firmas): se suben cuando hay internet; mientras tanto viven cifrados en el nodo.

## 5. Seguridad
- Base local y caché **cifradas** (clave por equipo; la del nodo, guardada en el llavero del sistema).
- Cada equipo se **registra** una vez desde la nube (código de enrolamiento); un equipo perdido se revoca.
- Sin conexión se entra con el usuario y la contraseña de siempre (verificados contra un hash local que caduca, p. ej. a
  los 7 días sin conectarse); los permisos son los mismos.
- Instaladores **firmados**:
  - Mac: Developer ID de Apple con notarización.
  - Windows: certificado de firma de código.
- Actualizaciones automáticas firmadas.

## 6. Relacionado: varias empresas y registro de clientes externos
- Hoy cada instalación es **una empresa** (los datos de Mi empresa). El paso «Seleccionar / crear empresa» al entrar
  (25-nov-2026) ya existe para el usuario principal.
- **Varias empresas o sedes con datos separados y alta de clientes externos desde la web** (modelo de suscripción como
  Kontab) necesita separar los datos por empresa (`empresa_id` en cada tabla o una base por empresa), correos de
  bienvenida, pagos y planes. Se diseña junto con este plan, porque el nodo local también es «una sede».

## 7. Rondas propuestas (cuando Carlos lo apruebe)
| Ronda | Qué | Resultado |
|---|---|---|
| esc-0 | UUID en las tablas, bitácora de cambios, compilar la web también para Chromium 116 | Base lista para sincronizar |
| esc-1 | PWA instalable con caché sin conexión (consultar agenda, pacientes, precios) | Se sigue viendo todo sin red |
| esc-2 | Nodo local (API + PostgreSQL) con sincronización en dos sentidos y bandeja de conflictos | El centro trabaja sin internet |
| esc-3 | App de escritorio (Electron) para Windows y macOS 11+, más la heredada para High Sierra; instaladores firmados y actualizaciones | Se instala como programa |
| esc-4 | Numeración por bloques, NCF por rango del nodo y e-CF en contingencia | Facturar sin internet, legal |
| esc-5 | Piloto en el centro: cortar la red a propósito, medir, corregir | Listo para usar |

## 8. Lo que Carlos debe decidir
1. ¿Hay un equipo que pueda quedar como **nodo** del centro (siempre encendido), o se compra un mini-PC?
2. ¿Las Mac con High Sierra se actualizan, o se mantiene la versión heredada con su riesgo?
3. ¿Qué módulos deben funcionar sin internet desde el primer día? (propuesta: Agenda, Pacientes, cobro y Caja, Historia
   clínica, Recetas y Certificados).
4. ¿Cuánto tiempo puede trabajar un equipo sin conectarse antes de pedir conexión (propuesta: 7 días)?
