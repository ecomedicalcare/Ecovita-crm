# Anexo de lim-0: menciones del CRM viejo en el código

> Generado por `node tools/inventario-crm-viejo.mjs` (no editar a mano). 839 archivos · 1193 líneas de comentario · 26 de código · 4 textos a la vista (2 usan «CRM» como nombre de Ecognia) · 10 archivos de /migracion o generados.
> Busca: `.php`, `PHP`, `CRM`, `ecomedicc.do`, `MYSQL_`, `mysql2`, `CRM_PUBLICO_URL`, `crm-pendiente` y `legacy_id`.

## 1. Textos que ve el usuario

«Nombre» = usa «CRM» para nombrar a Ecognia (D7). «Viejo» = habla del CRM PHP o de convivir con él (se quita en lim-1).
La clasificación es automática: en lim-1 se revisa cada fila antes de cambiarla.

| Archivo:línea | Tipo | Texto |
|---|---|---|
| `apps/web/src/modulos/configuracion/finanzas/sucursales/Listas.tsx:53` | Nombre | <div className="ck-rec__t"><b className="ck-rec__name">{x.nombre}</b><span className="ck-rec__sub">{x.usuario_id ? 'Usuario: ${x.usuario}' : |
| `apps/web/src/modulos/kit/comparar/Fechas.tsx:40` | Viejo | nota="La de shadcn usa Recharts y toma los colores de los tokens. Las del kit (pestaña «Gráficas 2D · 3D») usan Chart.js y además tienen la  |
| `apps/web/src/modulos/login/Marca.tsx:42` | Nombre | <small className="mt-1 block text-xs font-bold tracking-widest text-menta-suave uppercase">CRM clínico</small> |
| `packages/shared/src/permisos.generado.ts:4` | Viejo | export const CATALOGO_PERMISOS = {"citas":["Agenda y citas","calendar-days","#2563eb",{"puede_ver_citas":["Ver la agenda","Entrar a Agenda y |

## 2. Por carpeta (comentarios y código)

| Carpeta | Archivos | Líneas de comentario | Líneas de código |
|---|---:|---:|---:|
| `apps/api/src/app/api` | 21 | 25 | 0 |
| `apps/api/src/lib/auth` | 3 | 5 | 0 |
| `apps/api/src/lib/env.ts` | 1 | 4 | 0 |
| `apps/api/src/lib/http.ts` | 1 | 1 | 0 |
| `apps/api/src/lib/pg.ts` | 1 | 1 | 0 |
| `apps/api/src/modulos/acceso` | 20 | 31 | 0 |
| `apps/api/src/modulos/agenda` | 21 | 35 | 0 |
| `apps/api/src/modulos/certificados` | 2 | 2 | 0 |
| `apps/api/src/modulos/compras` | 2 | 2 | 0 |
| `apps/api/src/modulos/comunicacion` | 1 | 1 | 0 |
| `apps/api/src/modulos/configuracion` | 10 | 23 | 0 |
| `apps/api/src/modulos/contabilidad` | 11 | 14 | 0 |
| `apps/api/src/modulos/docmed` | 6 | 12 | 0 |
| `apps/api/src/modulos/empresas` | 4 | 9 | 0 |
| `apps/api/src/modulos/evaluaciones` | 9 | 15 | 0 |
| `apps/api/src/modulos/fiscal` | 3 | 5 | 0 |
| `apps/api/src/modulos/gastoexpress` | 6 | 8 | 0 |
| `apps/api/src/modulos/historia` | 4 | 2 | 2 |
| `apps/api/src/modulos/inventario` | 8 | 13 | 0 |
| `apps/api/src/modulos/items` | 6 | 13 | 0 |
| `apps/api/src/modulos/maestros` | 2 | 2 | 0 |
| `apps/api/src/modulos/marco` | 5 | 13 | 0 |
| `apps/api/src/modulos/medicolegal` | 7 | 6 | 6 |
| `apps/api/src/modulos/medicos` | 2 | 2 | 0 |
| `apps/api/src/modulos/notas` | 8 | 11 | 6 |
| `apps/api/src/modulos/pacientes` | 10 | 12 | 0 |
| `apps/api/src/modulos/pacs` | 34 | 42 | 3 |
| `apps/api/src/modulos/perfil` | 8 | 11 | 0 |
| `apps/api/src/modulos/plantillas` | 3 | 12 | 0 |
| `apps/api/src/modulos/preferencias` | 1 | 1 | 0 |
| `apps/api/src/modulos/reporte-salud` | 3 | 4 | 0 |
| `apps/api/src/modulos/reportes` | 5 | 11 | 0 |
| `apps/api/src/modulos/seguros` | 1 | 1 | 0 |
| `apps/api/src/modulos/tablero` | 7 | 13 | 0 |
| `apps/api/src/modulos/tareas` | 3 | 3 | 0 |
| `apps/api/src/modulos/tesoreria` | 9 | 13 | 0 |
| `apps/api/src/modulos/usuarios` | 6 | 7 | 0 |
| `apps/api/src/modulos/ventas` | 4 | 5 | 0 |
| `apps/web/src/auth/RequireAuth.tsx` | 1 | 1 | 0 |
| `apps/web/src/components/ecognia` | 4 | 5 | 0 |
| `apps/web/src/components/ui` | 2 | 2 | 0 |
| `apps/web/src/estilos/referencia.css` | 1 | 1 | 0 |
| `apps/web/src/estilos/tokens-linea.css` | 1 | 1 | 0 |
| `apps/web/src/estilos/tokens.css` | 1 | 3 | 0 |
| `apps/web/src/index.css` | 1 | 5 | 0 |
| `apps/web/src/kit/Autocompletar.tsx` | 1 | 1 | 0 |
| `apps/web/src/kit/avisos.tsx` | 1 | 1 | 0 |
| `apps/web/src/kit/Boton.tsx` | 1 | 1 | 0 |
| `apps/web/src/kit/campos.tsx` | 1 | 3 | 0 |
| `apps/web/src/kit/capas.ts` | 1 | 1 | 0 |
| `apps/web/src/kit/confirmar` | 2 | 2 | 0 |
| `apps/web/src/kit/estilos` | 49 | 66 | 0 |
| `apps/web/src/kit/formato.ts` | 1 | 1 | 0 |
| `apps/web/src/kit/goo` | 2 | 4 | 0 |
| `apps/web/src/kit/graficas` | 5 | 5 | 0 |
| `apps/web/src/kit/Icono.tsx` | 1 | 6 | 0 |
| `apps/web/src/kit/iconos` | 1 | 1 | 0 |
| `apps/web/src/kit/index.ts` | 1 | 1 | 0 |
| `apps/web/src/kit/Menu.tsx` | 1 | 1 | 0 |
| `apps/web/src/kit/Modal.tsx` | 1 | 2 | 0 |
| `apps/web/src/kit/modernos.tsx` | 1 | 2 | 0 |
| `apps/web/src/kit/Paginacion.tsx` | 1 | 2 | 0 |
| `apps/web/src/kit/Panel.tsx` | 1 | 1 | 0 |
| `apps/web/src/kit/PulsoDinero.tsx` | 1 | 1 | 0 |
| `apps/web/src/kit/tema.ts` | 1 | 3 | 0 |
| `apps/web/src/kit/temaChart.ts` | 1 | 1 | 0 |
| `apps/web/src/kit/temaGota.ts` | 1 | 1 | 0 |
| `apps/web/src/kit/usePaleta.ts` | 1 | 1 | 0 |
| `apps/web/src/kit/useScrollHint.ts` | 1 | 2 | 0 |
| `apps/web/src/lib/archivos.ts` | 1 | 1 | 0 |
| `apps/web/src/lib/consulta.ts` | 1 | 1 | 0 |
| `apps/web/src/lib/quill.ts` | 1 | 2 | 0 |
| `apps/web/src/lib/xlsx-hoja.ts` | 1 | 1 | 0 |
| `apps/web/src/main.tsx` | 1 | 3 | 0 |
| `apps/web/src/marco/barra` | 6 | 10 | 0 |
| `apps/web/src/marco/catalogo.ts` | 1 | 7 | 0 |
| `apps/web/src/marco/encabezado` | 6 | 10 | 0 |
| `apps/web/src/marco/entrada.ts` | 1 | 1 | 0 |
| `apps/web/src/marco/estado.tsx` | 1 | 1 | 0 |
| `apps/web/src/marco/hojaPublica.ts` | 1 | 1 | 0 |
| `apps/web/src/marco/insignias.ts` | 1 | 1 | 0 |
| `apps/web/src/marco/marca.ts` | 1 | 2 | 0 |
| `apps/web/src/marco/Marco.tsx` | 1 | 5 | 0 |
| `apps/web/src/marco/nuevaCita.ts` | 1 | 1 | 0 |
| `apps/web/src/marco/personalizar` | 1 | 1 | 0 |
| `apps/web/src/marco/prepintado.ts` | 1 | 1 | 0 |
| `apps/web/src/marco/progreso.ts` | 1 | 3 | 0 |
| `apps/web/src/marco/Redirecciones.tsx` | 1 | 1 | 0 |
| `apps/web/src/marco/useDatosMarco.ts` | 1 | 1 | 0 |
| `apps/web/src/modulos/agenda` | 40 | 50 | 0 |
| `apps/web/src/modulos/ayuda` | 2 | 2 | 0 |
| `apps/web/src/modulos/certificados` | 15 | 20 | 0 |
| `apps/web/src/modulos/configuracion` | 61 | 69 | 3 |
| `apps/web/src/modulos/contabilidad` | 6 | 7 | 0 |
| `apps/web/src/modulos/docmed` | 12 | 15 | 0 |
| `apps/web/src/modulos/empresas` | 5 | 5 | 0 |
| `apps/web/src/modulos/evaluaciones` | 20 | 24 | 0 |
| `apps/web/src/modulos/gastoexpress` | 5 | 5 | 0 |
| `apps/web/src/modulos/historia` | 12 | 14 | 0 |
| `apps/web/src/modulos/inicio` | 8 | 13 | 0 |
| `apps/web/src/modulos/inventario` | 7 | 9 | 0 |
| `apps/web/src/modulos/items` | 19 | 23 | 0 |
| `apps/web/src/modulos/kit` | 6 | 5 | 2 |
| `apps/web/src/modulos/legal` | 1 | 1 | 0 |
| `apps/web/src/modulos/login` | 12 | 14 | 1 |
| `apps/web/src/modulos/medicolegal` | 11 | 16 | 0 |
| `apps/web/src/modulos/medicos` | 8 | 8 | 0 |
| `apps/web/src/modulos/nomina` | 1 | 1 | 0 |
| `apps/web/src/modulos/notas` | 20 | 24 | 0 |
| `apps/web/src/modulos/pacientes` | 19 | 22 | 0 |
| `apps/web/src/modulos/pacs` | 50 | 58 | 0 |
| `apps/web/src/modulos/perfil` | 10 | 12 | 0 |
| `apps/web/src/modulos/plantillas` | 13 | 17 | 0 |
| `apps/web/src/modulos/pos` | 1 | 1 | 0 |
| `apps/web/src/modulos/registro.ts` | 1 | 7 | 0 |
| `apps/web/src/modulos/reporte-salud` | 7 | 7 | 0 |
| `apps/web/src/modulos/reportes` | 1 | 2 | 0 |
| `apps/web/src/modulos/seguros` | 1 | 1 | 0 |
| `apps/web/src/modulos/tareas` | 14 | 19 | 0 |
| `apps/web/src/modulos/tesoreria` | 5 | 5 | 0 |
| `apps/web/src/modulos/usuarios` | 3 | 6 | 0 |
| `apps/web/src/modulos/vademecum` | 5 | 6 | 0 |
| `apps/web/src/modulos/ventas` | 1 | 1 | 0 |
| `packages/shared/src` | 60 | 132 | 3 |

## 3. Se van enteros en lim-1 o son generados

- `apps/api/src/app/api/migracion/copiar/route.ts`
- `apps/api/src/modulos/basedatos/sql.generado.ts`
- `apps/api/src/modulos/migracion/areas.ts`
- `apps/api/src/modulos/migracion/mapas/pacientes.ts`
- `apps/api/src/modulos/migracion/motor.ts`
- `apps/api/src/modulos/migracion/mysql.ts`
- `apps/api/src/modulos/migracion/tipos.ts`
- `apps/web/src/modulos/migracion/Area.tsx`
- `apps/web/src/modulos/migracion/PaginaMigracion.tsx`
- `packages/shared/src/menu.generado.ts`
