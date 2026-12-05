---
id: ids-predecibles-idor
titulo: IDs predecibles y acceso por objeto (IDOR/BOLA)
categoria: seguridad
tags: [idor, bola, autorizacion, ids, uuid, autoincrement, enumeracion, qr, enlaces-publicos, public_id, multi-tenant]
aplica_a: [api, web, db]
severidad: critica
referencias:
  - OWASP API Security Top 10 (API1 Broken Object Level Authorization)
  - OWASP ASVS (capítulo de Control de acceso)
  - OWASP Cheat Sheet "Insecure Direct Object Reference Prevention"
ultima_revision: 2026-12-05
---

# IDs predecibles y acceso por objeto (IDOR/BOLA)

## Cuándo aplicar

Consulta esta guía antes de escribir o revisar cualquier código que:

- Reciba un ID por URL, query o body (`/certificados/298`, `?paciente=1204`, `{ "pacienteId": 15 }`).
- Cree rutas de detalle, edición, eliminación, descarga (PDF, ZIP, imágenes) o exportación.
- Genere enlaces o QR que salgan del CRM (correo, WhatsApp, PDF impreso).
- Cree una tabla nueva o defina el tipo de su llave primaria.
- Genere códigos correlativos de documentos (`CERT-2026-000066`, facturas, comprobantes).

## Qué es el problema (y qué no es)

Si un usuario cambia `/certificados/298` por `/certificados/297` y ve el registro de otro, la falla es **que el servidor no comprueba si ese usuario puede ver ese registro** (IDOR, también llamado BOLA). El autoincrement solo hace que adivinar sea trivial.

- Cambiar a UUID **sin** arreglar la autorización solo esconde el problema: cualquier enlace filtrado sigue abriendo el registro.
- Arreglar la autorización **sin** cambiar los IDs resuelve el acceso indebido, pero deja otras fugas: un atacante autenticado puede recorrer 1, 2, 3… para contar cuántos pacientes o certificados tiene el centro, y un ID secuencial en un enlace público permite descargar todos los documentos.

**Las dos defensas van juntas:** autorización en el servidor (la real) + IDs públicos no adivinables (en profundidad).

## Regla

### Hacer

1. **Cada consulta por ID incluye el alcance del usuario** en la propia consulta (`WHERE public_id = $1 AND <filtro de permiso>`). Nunca "busca el registro y luego verifica en el controlador".
2. **Denegar por defecto:** un rol sin política definida no ve nada.
3. Aplicar el mismo filtro a **lectura, edición, eliminación, descarga y exportación**, y también a listados, búsquedas y autocompletar.
4. Validar que **los IDs relacionados que llegan en el body** (paciente, médico, sede) también pertenecen al alcance del usuario.
5. Exponer un **`public_id` aleatorio** (UUID v4) en URLs, API, PDFs y enlaces. El `bigint` queda como llave interna.
6. **Responder 404** tanto si el registro no existe como si el usuario no tiene permiso.
7. Para QR y enlaces que salen del CRM, usar un **token aleatorio de 256 bits** con expiración, revocación y registro de cada acceso; guardar solo su hash.
8. Los códigos correlativos (`CERT-2026-000066`) **identifican** el documento, pero **nunca** sirven como llave de acceso.
9. Registrar los accesos denegados y alertar cuando un mismo usuario acumule muchos.

### No hacer

- No consultar solo por `WHERE id = $1`.
- No confiar en que el frontend oculta botones o rutas (React no es un control de seguridad).
- No devolver 403 "no tienes permiso" cuando el registro existe y 404 cuando no (confirma qué IDs existen).
- No aceptar `usuarioId`, `rol`, `sedeId`, `tenantId` o `medicoId` del body para decidir permisos.
- No usar UUID v7 como ID público si no quieres revelar la fecha de creación (v4 no la revela).
- No usar el número correlativo ni el ID interno en el QR de verificación.
- No generar el correlativo con `MAX(numero) + 1` (se duplica con dos usuarios a la vez).

## Ejemplo incorrecto

```ts
// ❌ Cualquiera con sesión puede pedir cualquier certificado
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const { rows } = await db.query('SELECT * FROM certificados WHERE id = $1', [params.id]);
  if (!rows[0]) return Response.json({ error: 'No existe' }, { status: 404 });
  return Response.json(rows[0]); // incluye id interno, paciente_id, medico_id...
}
// Ruta: /certificados/298  →  cambiar a 297 muestra el certificado anterior
```

Problemas: no hay filtro de permisos; el ID es adivinable; la respuesta expone IDs internos; el mensaje confirma que el registro no existe.

## Ejemplo correcto

### 1. Capa de acceso con alcance — `apps/api/src/acceso/certificados.ts`

Los roles de este ejemplo son ilustrativos: ajústalos a los roles reales de Ecognia.

```ts
export type Actor = {
  id: number;
  rol: 'admin' | 'gerente' | 'medico' | 'recepcion' | string;
  tenantId: number;
  sedeId?: number;
  medicoId?: number;
};

/** Devuelve el filtro SQL del alcance del usuario. $1 queda reservado para el ID público. */
export function filtroCertificados(actor: Actor, desde = 2): { sql: string; params: unknown[] } {
  switch (actor.rol) {
    case 'admin':
    case 'gerente':
      return { sql: `c.tenant_id = $${desde}`, params: [actor.tenantId] };
    case 'medico':
      return {
        sql: `c.tenant_id = $${desde} AND c.medico_id = $${desde + 1}`,
        params: [actor.tenantId, actor.medicoId],
      };
    case 'recepcion':
      return {
        sql: `c.tenant_id = $${desde} AND c.sede_id = $${desde + 1}`,
        params: [actor.tenantId, actor.sedeId],
      };
    default:
      return { sql: 'FALSE', params: [] }; // denegar por defecto
  }
}

export async function certificadoVisiblePara(actor: Actor, publicId: string) {
  const f = filtroCertificados(actor);
  const { rows } = await db.query(
    `SELECT c.public_id, c.numero, c.tipo, c.fecha_emision, c.aptitud, c.paciente_id, c.medico_id
       FROM certificados c
      WHERE c.public_id = $1 AND ${f.sql} AND c.eliminado_en IS NULL`,
    [publicId, ...f.params],
  );
  return rows[0] ?? null;
}
```

Haz lo mismo con cada recurso (`filtroPacientes`, `filtroRecetas`, `filtroDocumentos`, `filtroEstudios`…). Para listados y búsquedas, usa **el mismo filtro** sin la condición de ID, para que nunca haya dos reglas distintas.

### 2. Endpoint con respuesta uniforme y DTO — `apps/api/app/api/certificados/[publicId]/route.ts`

```ts
import { z } from 'zod';

const Params = z.object({ publicId: z.string().uuid() });

export async function GET(req: Request, ctx: { params: { publicId: string } }) {
  const actor = await exigirSesion(req);                       // 401 si no hay sesión completa
  const p = Params.safeParse(ctx.params);
  if (!p.success) return Response.json({ error: 'no_encontrado' }, { status: 404 });

  const cert = await certificadoVisiblePara(actor, p.data.publicId);
  if (!cert) {
    await auditoria.registrar({ evento: 'acceso_denegado', recurso: 'certificado', recursoId: p.data.publicId, actorId: actor.id, ip: obtenerIp(req) });
    return Response.json({ error: 'no_encontrado' }, { status: 404 }); // mismo mensaje exista o no
  }

  await auditoria.registrar({ evento: 'certificado_visto', recursoId: cert.public_id, actorId: actor.id });
  return Response.json(aDto(cert)); // expone publicId como "id"; NO el id interno
}

const aDto = (c: any) => ({ id: c.public_id, numero: c.numero, tipo: c.tipo, fechaEmision: c.fecha_emision, aptitud: c.aptitud });
```

**Escritura y eliminación:** repite el filtro y valida los IDs relacionados que lleguen en el body.

```ts
// PUT/POST: el paciente y el médico enviados también deben estar dentro del alcance del usuario
const paciente = await pacienteVisiblePara(actor, body.pacienteId);
if (!paciente) return Response.json({ error: 'no_encontrado' }, { status: 404 });
// Nunca confiar en body.medicoId, body.sedeId o body.tenantId: salen del actor autenticado
```

### 3. Migración a `public_id` en PostgreSQL (sin romper nada)

Hazla por etapas. La autorización del paso 1 es lo que realmente protege; el resto reduce el riesgo residual.

```sql
-- ETAPA 1 · Expandir (PostgreSQL 13+ incluye gen_random_uuid(); en versiones anteriores usa la extensión pgcrypto)
ALTER TABLE certificados ADD COLUMN public_id uuid NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX CONCURRENTLY certificados_public_id_uk ON certificados (public_id);
-- Repite para pacientes, recetas, ordenes, documentos_legales, estudios, citas...
-- Nota: gen_random_uuid() es volátil; en tablas grandes el ALTER reescribe la tabla. Hazlo en horario de baja carga.
```

1. **Etapa 1 (primero):** aplicar el filtro por alcance (sección 1 y 2) en **todos** los endpoints. Esto corrige el acceso indebido incluso con IDs numéricos.
2. **Etapa 2:** añadir `public_id` a todas las tablas con rutas de detalle.
3. **Etapa 3:** la API acepta `public_id` en las rutas; el frontend y los DTO pasan a usarlo. Durante un período corto, la ruta con ID numérico sigue funcionando **solo** con autenticación y filtro por alcance.
4. **Etapa 4:** regenerar PDFs, QR y enlaces con el nuevo identificador; los enlaces enviados antes se resuelven con la ruta de transición o se invalidan, según tu decisión.
5. **Etapa 5 (contraer):** eliminar la ruta con ID numérico y dejar de devolver el `id` interno en cualquier respuesta.

Las llaves foráneas internas siguen siendo `bigint`. Solo cambia lo que se ve desde afuera.

> **Si migras el CRM PHP/MySQL en el interín:** en MySQL 8.0.13+ puedes añadir `public_id BINARY(16) NOT NULL DEFAULT (UUID_TO_BIN(UUID()))` con índice único, y aplicar el mismo patrón de filtro por alcance dentro de `tienePermiso()` o de la capa de consultas.

### 4. Tokens para QR y enlaces públicos

```ts
import { randomBytes, createHash } from 'node:crypto';

export function crearTokenPublico() {
  const token = randomBytes(32).toString('base64url');            // 256 bits: va en el QR / enlace
  const hash = createHash('sha256').update(token).digest('hex');  // en BD solo el hash
  return { token, hash };
}
```

```sql
CREATE TABLE enlaces_publicos (
  id            bigserial PRIMARY KEY,
  tipo          text        NOT NULL,                 -- 'verificacion_certificado', 'descarga_estudio'...
  recurso_id    bigint      NOT NULL,
  token_hash    text        NOT NULL UNIQUE,
  expira_en     timestamptz NOT NULL,
  revocado_en   timestamptz,
  creado_por    bigint      NOT NULL,
  creado_en     timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE enlaces_publicos_accesos (
  id          bigserial PRIMARY KEY,
  enlace_id   bigint      NOT NULL REFERENCES enlaces_publicos(id),
  ip          inet,
  user_agent  text,
  accedido_en timestamptz NOT NULL DEFAULT now()
);
```

Endpoint público de verificación (`/verificar/{token}`):

```ts
export async function GET(req: Request, ctx: { params: { token: string } }) {
  if (!(await limiteVerificacion.permitir(`ip:${obtenerIp(req)}`))) {
    return Response.json({ error: 'demasiados_intentos' }, { status: 429 });
  }
  const hash = createHash('sha256').update(ctx.params.token).digest('hex');
  const e = await db.enlaces.vigentePorHash(hash);       // existe, no expiró, no está revocado
  if (!e) return Response.json({ error: 'no_encontrado' }, { status: 404 });

  await db.enlaces.registrarAcceso(e.id, obtenerIp(req), req.headers.get('user-agent'));
  const c = await db.certificados.porIdInterno(e.recurso_id);
  // Datos MÍNIMOS: lo necesario para validar, nada clínico adicional
  return Response.json({ valido: true, numero: c.numero, tipo: c.tipo, emitidoEn: c.fecha_emision, emisor: c.medico_nombre });
}
```

### 5. Códigos correlativos sin carreras

El correlativo puede ser visible y consecutivo (es lo que esperan los documentos formales), pero se genera de forma atómica:

```sql
CREATE TABLE secuencias_documento (
  tenant_id bigint NOT NULL,
  tipo      text   NOT NULL,
  anio      int    NOT NULL,
  ultimo    int    NOT NULL DEFAULT 0,
  PRIMARY KEY (tenant_id, tipo, anio)
);

-- Dentro de la misma transacción que crea el documento:
INSERT INTO secuencias_documento (tenant_id, tipo, anio, ultimo)
VALUES ($1, $2, $3, 1)
ON CONFLICT (tenant_id, tipo, anio)
DO UPDATE SET ultimo = secuencias_documento.ultimo + 1
RETURNING ultimo;
-- Formato: `CERT-${anio}-${String(ultimo).padStart(6, '0')}`
```

Si la numeración es fiscal (comprobantes), valida los requisitos exactos con tu contador antes de implementar.

### 6. Detección de intentos de recorrido

- Cada `acceso_denegado` del paso 2 queda en el log de auditoría con actor, recurso e IP.
- Alerta cuando un mismo actor o IP acumule más de 10 denegaciones o 404 en 5 minutos.
- Con IDs aleatorios, un recorrido produce ráfagas de 404; esa es la señal.
- Opcional: un registro "trampa" (*honeytoken*) con un `public_id` conocido que nadie debería pedir; cualquier acceso dispara alerta.

## Checklist de verificación

- [ ] Todas las consultas por ID incluyen el filtro de alcance del usuario; no existe `WHERE id = $1` suelto sobre datos de pacientes.
- [ ] Los listados, búsquedas, autocompletar y exportaciones usan el **mismo** filtro de alcance que el detalle.
- [ ] Lectura, edición, eliminación y descarga (PDF, ZIP, imágenes) aplican la política.
- [ ] Los IDs relacionados del body (paciente, médico, sede) se validan contra el alcance del usuario.
- [ ] Campos como `rol`, `tenantId`, `sedeId`, `medicoId`, `usuarioId` nunca se toman del body.
- [ ] Un rol sin política definida no obtiene acceso (denegar por defecto).
- [ ] Las tablas con rutas de detalle tienen `public_id` UUID v4 con índice UNIQUE; URLs, API y PDFs usan solo ese.
- [ ] Ninguna respuesta de la API devuelve el `id` interno.
- [ ] Mismo 404 y mismo mensaje para "no existe" y "no autorizado".
- [ ] QR y enlaces públicos usan token aleatorio de 256 bits, hasheado en BD, con expiración, revocación y registro de acceso.
- [ ] El endpoint público de verificación devuelve datos mínimos y tiene rate limit.
- [ ] Los correlativos se generan con `INSERT … ON CONFLICT … RETURNING` y no sirven como llave de acceso.
- [ ] Los accesos denegados se registran y hay alerta por ráfagas.
- [ ] Existen pruebas automáticas de acceso cruzado para **cada** módulo.

## Cómo probarlo

Pruebas automáticas (ejemplo con Vitest y una utilidad de peticiones autenticadas). Se escribe una por módulo.

```ts
import { describe, it, expect, beforeAll } from 'vitest';

describe('certificados · acceso por objeto', () => {
  let medicoA: Actor, medicoB: Actor, recepcionSedeX: Actor, cert: { publicId: string; id: number };

  beforeAll(async () => {
    medicoA = await crearUsuarioPrueba({ rol: 'medico' });
    medicoB = await crearUsuarioPrueba({ rol: 'medico' });
    recepcionSedeX = await crearUsuarioPrueba({ rol: 'recepcion', sedeId: 2 });
    cert = await crearCertificadoPrueba({ medicoId: medicoA.medicoId, sedeId: 1 });
  });

  it('el dueño lo ve', async () => {
    expect((await api.get(`/api/certificados/${cert.publicId}`).como(medicoA)).status).toBe(200);
  });
  it('otro médico recibe 404', async () => {
    expect((await api.get(`/api/certificados/${cert.publicId}`).como(medicoB)).status).toBe(404);
  });
  it('recepción de otra sede recibe 404', async () => {
    expect((await api.get(`/api/certificados/${cert.publicId}`).como(recepcionSedeX)).status).toBe(404);
  });
  it('sin sesión recibe 401', async () => {
    expect((await api.get(`/api/certificados/${cert.publicId}`)).status).toBe(401);
  });
  it('el ID numérico ya no funciona', async () => {
    expect((await api.get(`/api/certificados/${cert.id}`).como(medicoA)).status).toBe(404);
  });
  it('otro médico no puede editar, eliminar ni descargar', async () => {
    expect((await api.put(`/api/certificados/${cert.publicId}`, { aptitud: 'No apto' }).como(medicoB)).status).toBe(404);
    expect((await api.delete(`/api/certificados/${cert.publicId}`).como(medicoB)).status).toBe(404);
    expect((await api.get(`/api/certificados/${cert.publicId}/pdf`).como(medicoB)).status).toBe(404);
  });
  it('no se puede crear un certificado para un paciente fuera del alcance', async () => {
    const res = await api.post('/api/certificados', { pacienteId: pacienteDeOtraSede.publicId, tipo: 'viaje' }).como(medicoA);
    expect(res.status).toBe(404);
  });
  it('la respuesta nunca contiene el id interno', async () => {
    const res = await api.get(`/api/certificados/${cert.publicId}`).como(medicoA);
    expect(JSON.stringify(await res.json())).not.toContain(`"id":${cert.id}`);
  });
});
```

**Prueba de inventario en CI:** un test que recorra los archivos de rutas (`app/api/**/route.ts`) y falle si encuentra una ruta con parámetro dinámico (`[id]`, `[publicId]`) que no esté registrada con su política de acceso. Así una ruta nueva no puede llegar a producción sin filtro de alcance.

**Prueba manual en staging:** con 3 usuarios de roles o sedes distintos, copia la URL de un registro del usuario A y ábrela con el usuario B, y luego sin sesión. Repite con las rutas de PDF, ZIP, imágenes de PACS y exportaciones. Anota el resultado en una matriz endpoint × rol × resultado.

## Errores comunes

- Comprobar el permiso en el frontend (ocultar el botón) y no en la API.
- Filtrar el detalle pero olvidar el listado, la búsqueda, el autocompletar o la exportación, que devuelven los mismos datos.
- Proteger `GET` y olvidar `PUT`, `DELETE`, la descarga del PDF o el ZIP masivo.
- Cambiar a UUID y considerar el tema cerrado sin añadir el filtro por alcance.
- Devolver 403 para "sin permiso" y 404 para "no existe", lo que permite descubrir qué registros existen.
- Usar el correlativo `CERT-2026-000066` o el ID interno como llave de verificación del QR.
- Dejar el ID numérico funcionando en una ruta antigua o en el sistema PHP heredado.
- Aceptar `medicoId`, `sedeId` o `tenantId` del body (asignación masiva).
- Olvidar el `tenant_id` en una tabla nueva cuando el CRM se venda a otros centros.

## Referencias

- OWASP API Security Top 10: API1 (Broken Object Level Authorization).
- OWASP ASVS: requisitos de control de acceso a nivel de objeto.
- OWASP Cheat Sheet "Insecure Direct Object Reference Prevention".
- Ley 172-13 (República Dominicana): medidas de seguridad sobre datos personales, incluidos los de salud. Validar los alcances con un abogado.
