# Anexo de lim-0: menciones del CRM viejo en el código

> Generado por `node tools/inventario-crm-viejo.mjs` (no editar a mano). 865 archivos · 1218 líneas de comentario · 115 de código · 75 textos a la vista (37 usan «CRM» como nombre de Ecognia) · 14 archivos de /migracion o generados.
> Busca: `.php`, `PHP`, `CRM`, `ecomedicc.do`, `MYSQL_`, `mysql2`, `CRM_PUBLICO_URL`, `crm-pendiente` y `legacy_id`.

## 1. Textos que ve el usuario

«Nombre» = usa «CRM» para nombrar a Ecognia (D7). «Viejo» = habla del CRM PHP o de convivir con él (se quita en lim-1).
La clasificación es automática: en lim-1 se revisa cada fila antes de cambiarla.

| Archivo:línea | Tipo | Texto |
|---|---|---|
| `apps/api/src/lib/env.ts:19` | Viejo | CRM_PUBLICO_URL: z.string().default('https://ecomedicc.do'), |
| `apps/api/src/modulos/acceso/correo.ts:40` | Viejo | '<tr><td style="padding:22px 28px;background:linear-gradient(135deg,#0e7490,#155e75);color:#ffffff;"><div style="font-size:12px;letter-spaci |
| `apps/api/src/modulos/acceso/solicitud.ts:69` | Nombre | 'Alguien intentó solicitar acceso al CRM usando tu correo, pero ya tienes una cuenta con él.', |
| `apps/api/src/modulos/acceso/solicitud.ts:91` | Nombre | 'Recibimos tu solicitud de acceso al CRM con el usuario «${user}».', |
| `apps/api/src/modulos/acceso/verificacionCorreo.ts:27` | Nombre | await enviarCorreo(a.email, a.nombre ?? '', 'Nueva solicitud de acceso al CRM', 'Nueva solicitud de acceso', [ |
| `apps/api/src/modulos/acceso/verificacionCorreo.ts:28` | Nombre | '${(tok.nombre_completo ?? '').trim() \|\| tok.username} (${tok.email}) pidió acceso al CRM y ya confirmó su correo.', |
| `apps/api/src/modulos/agenda/avisos/programados.ts:34` | Viejo | if (!(await cfgBool('ecognia_envios_automaticos', false))) return { ok: true, enviados: 0, errores: 0, msg: 'Envíos automáticos de Ecognia a |
| `apps/api/src/modulos/agenda/avisos/resumenDiario.ts:19` | Viejo | if (!(await cfgBool('ecognia_envios_automaticos', false))) return nada('Envíos automáticos de Ecognia apagados (los hace el CRM hasta el cor |
| `apps/api/src/modulos/configuracion/clinica.ts:17` | Viejo | clinic_nombre_com: 'Ecognia', clinic_especialidad: 'Medicina General', clinic_website: 'https://ecomedicc.do', clinic_director_cargo: 'Direc |
| `apps/api/src/modulos/evaluaciones/archivos.ts:54` | Viejo | if (a.legacy_id != null && !copia) throw err('Este estudio todavía no se copió del CRM (Migración › Archivos del CRM).', 409, 'archivo_crm') |
| `apps/api/src/modulos/gastoexpress/acciones.ts:82` | Viejo | return respuesta(leerTexto(txt), txt, 'local', '${e instanceof FallaIa ? e.message : 'La IA no respondió bien.'} Se usó el lector del CRM.', |
| `apps/api/src/modulos/gastoexpress/comprobante.ts:77` | Viejo | if (!/^gastos\/\d{4}\/\d{2}\/[\w.-]+\.(jpg\|png\|webp\|pdf)$/.test(r)) throw err(r ? 'Ese comprobante se subió en el CRM anterior: estará aquí  |
| `apps/api/src/modulos/pacs/imagenes/ver.ts:20` | Viejo | if (a.legacy_id != null && !copia) throw err('Esta imagen todavía no se copió del CRM (Migración › Archivos del CRM).', 409, 'archivo_crm'); |
| `apps/api/src/modulos/pacs/retencion/recordatorio.ts:18` | Viejo | if (!(await cfgBool('ecognia_envios_automaticos', false))) return { ok: true, cantidad: 0, msg: 'Envíos automáticos de Ecognia apagados (los |
| `apps/api/src/modulos/perfil/admin.ts:53` | Nombre | 'Un administrador cambió el correo de tu cuenta del CRM a ${d.email}. Desde ahora los avisos y enlaces llegarán allí.', |
| `apps/api/src/modulos/perfil/cuenta.ts:42` | Nombre | 'Se cambió el correo de tu cuenta del CRM a ${d.email}. Desde ahora los avisos y enlaces llegarán allí.', |
| `apps/api/src/modulos/usuarios/alta.ts:51` | Nombre | return enviarCorreo(d.email, d.nombre, 'Te invitaron al CRM', 'Activa tu cuenta', [ |
| `apps/api/src/modulos/usuarios/alta.ts:52` | Nombre | 'Se creó tu cuenta de acceso al CRM. Tu usuario es: ${d.username} · Rol: ${rol}.', |
| `apps/api/src/modulos/usuarios/edicion.ts:25` | Viejo | return { success: true, mensaje: c.length ? 'Permisos guardados (${c.length} cambio(s)). Si está conectado, se aplican en menos de 2 minutos |
| `apps/api/src/modulos/usuarios/solicitudes.ts:37` | Nombre | await enviarCorreo(u.email, u.nombre ?? '', 'Tu acceso fue aprobado', '¡Bienvenido al CRM!', [ |
| `apps/api/src/modulos/usuarios/solicitudes.ts:53` | Nombre | 'Revisamos tu solicitud de acceso al CRM y en este momento no fue aprobada.', |
| `apps/web/src/lib/crm-pendiente.ts:10` | Viejo | const CRM = ((import.meta.env.VITE_CRM_PUBLICO_URL as string \| undefined) \|\| 'https://ecomedicc.do').replace(/\/$/, ''); |
| `apps/web/src/lib/crm-pendiente.ts:15` | Viejo | return '${CRM}/${ruta.replace(/^\/+/, '')}'; |
| `apps/web/src/marco/PaginaPendiente.tsx:23` | Viejo | titulo={'${m.l} todavía está en el CRM actual'} |
| `apps/web/src/marco/PaginaPendiente.tsx:24` | Viejo | detalle="Este módulo se está migrando a la plataforma nueva. Mientras tanto, ábrelo en el CRM: usa la misma información." |
| `apps/web/src/marco/barra/VistaPrevia.tsx:117` | Nombre | : (info?.desc ?? 'Este módulo está en el plan de desarrollo del CRM.')} |
| `apps/web/src/marco/encabezado/Personalizar.tsx:19` | Viejo | <button className={cn(BOTON_CAB, 'crm-header-notif-btn crm-prefs-btn animable:transition animable:duration-300 animable:ease-rebote animable |
| `apps/web/src/marco/personalizar/Graficos.tsx:35` | Nombre | <Nota>Se aplica a todas las gráficas del CRM (Pulso, análisis, reportes) la próxima vez que se dibujan.</Nota> |
| `apps/web/src/marco/personalizar/TemaEfectos.tsx:34` | Viejo | <span className="size-10 flex-none rounded-md bg-linear-to-b from-marino-1 to-marino-2" /><span><b className="text-sm">Clásico marino</b><sm |
| `apps/web/src/modulos/agenda/Cabecera.tsx:83` | Nombre | <option value="">Web y Admin</option><option value="web">Web (página)</option><option value="admin">Admin (CRM)</option> |
| `apps/web/src/modulos/agenda/Origen.tsx:8` | Nombre | <span className={origen(esWeb(c))} title={esWeb(c) ? 'Agendada desde la página web' : 'Creada por el personal (CRM)'}> |
| `apps/web/src/modulos/configuracion/Paneles.tsx:37` | Viejo | <BotonEnlace key={s.clave} variante="ghost" tamano="sm" icono="external-link" href={paginaCrmPendiente('configuracion?tab=${s.tab}') ?? unde |
| `apps/web/src/modulos/configuracion/Paneles.tsx:51` | Viejo | : <><h2>Esta sección se migra en una próxima ronda</h2><p>{s.desc}. Por ahora se configura en el CRM, con la misma vista de siempre.</p> |
| `apps/web/src/modulos/configuracion/Paneles.tsx:52` | Viejo | <div className="cfg-espera__btns"><BotonEnlace variante="primary" tamano="sm" icono="external-link" href={paginaCrmPendiente('configuracion? |
| `apps/web/src/modulos/configuracion/finanzas/ecf/FacturacionElectronica.tsx:62` | Nombre | <p className="ck-hint">{directo ? 'El CRM firma cada e-CF con tu certificado y lo envía a la DGII. Sin pago mensual.' : 'Un proveedor certif |
| `apps/web/src/modulos/configuracion/finanzas/sucursales/Formularios.tsx:58` | Nombre | <Marco titulo={f.id ? 'Editar ${f.nombre}' : 'Nuevo vendedor'} icono="user-check" sub="Elige el usuario del CRM, o escribe el nombre si no t |
| `apps/web/src/modulos/configuracion/finanzas/sucursales/Formularios.tsx:60` | Nombre | <Campo l="Usuario del CRM"><select className="ck-select" value={f.usuario_id ?? 0} |
| `apps/web/src/modulos/configuracion/finanzas/sucursales/Formularios.tsx:62` | Nombre | <option value={0}>Sin acceso al CRM</option>{d.usuarios.filter((u) => !usados.has(u.id)).map((u) => <option key={u.id} value={u.id}>{u.nombr |
| `apps/web/src/modulos/configuracion/finanzas/sucursales/Listas.tsx:53` | Nombre | <div className="ck-rec__t"><b className="ck-rec__name">{x.nombre}</b><span className="ck-rec__sub">{x.usuario_id ? 'Usuario: ${x.usuario}' : |
| `apps/web/src/modulos/configuracion/finanzas/sucursales/Sucursales.tsx:40` | Nombre | <Tarjeta id="cfgVen" icono="user-check" tinte="blue" titulo="Vendedores" desc="Quién vende: un usuario del CRM o una persona sin acceso (pro |
| `apps/web/src/modulos/configuracion/hub/Viaje.tsx:21` | Viejo | <small className="cfg-hint"><Icono n="info" /> Los envíos automáticos los hace el CRM actual hasta el corte; los momentos nuevos empiezan a  |
| `apps/web/src/modulos/configuracion/secciones/NotaEvolucion.tsx:56` | Viejo | <b> Evaluación médica</b> (los adjuntos viejos del CRM se ven de solo lectura). Por eso «Reabrir solo el superadministrador» y los límites d |
| `apps/web/src/modulos/configuracion/secciones/Seguridad.tsx:38` | Nombre | <Num s={s} k="session_lifetime" l="Cerrar por inactividad" min={5} max={1440} div={60} suf="minutos" h="Sin usar el CRM durante este tiempo, |
| `apps/web/src/modulos/configuracion/turnos/TicketConexion.tsx:39` | Nombre | <li>Para que salga <b>sin preguntar</b>: deja la térmica como predeterminada y abre el CRM con un acceso directo de Chrome que termine en <c |
| `apps/web/src/modulos/contabilidad/Periodos.tsx:100` | Viejo | <div className="ctb-anio__t"><h2>Períodos sin año fiscal</h2><small>Del CRM anterior o de un año borrado: edítalos para asignarles su año.</ |
| `apps/web/src/modulos/evaluaciones/ModalAgenda.tsx:25` | Viejo | : !d.lista.length ? <Vacio icono="list-tree" titulo="El catálogo no tiene subcategorías" detalle="Se cargan con la copia del CRM (Finanzas › |
| `apps/web/src/modulos/evaluaciones/form/Adjuntos.tsx:58` | Viejo | <span className="ev-adj__t"><b>{a.nombre}</b><small>{a.ext.toUpperCase()}{a.kb ? ' · ${kb(a.kb)}' : ''}{a.origen === 'crm' ? ' · por copiar  |
| `apps/web/src/modulos/evaluaciones/form/Adjuntos.tsx:59` | Viejo | {a.origen === 'crm' ? <span className="ck-tag" title="Se podrá abrir cuando se copie en Migración › Archivos del CRM">Por copiar</span> : <> |
| `apps/web/src/modulos/evaluaciones/form/secciones/Conclusion.tsx:69` | Viejo | {firmaSrc ? <div className="ev-firma__img"><img src={firmaSrc} alt="Firma del paciente" /></div> : <p className="ev-help">Firma guardada en  |
| `apps/web/src/modulos/items/ModalPapelera.tsx:27` | Nombre | <p className="it-pap-aviso"><Icono n="info" /><span>Papelera temporal de Ítems: cuando llegue la <b>Papelera general</b> del CRM, lo de aquí |
| `apps/web/src/modulos/kit/MuestraCapas.tsx:77` | Nombre | subtitulo="Así se ve un modal con formulario del CRM." |
| `apps/web/src/modulos/kit/comparar/Datos.tsx:114` | Nombre | nota="Dónde estás dentro de un módulo profundo (Pacientes › María Pérez › Historia). El CRM hoy no las usa: la cabecera muestra solo el área |
| `apps/web/src/modulos/kit/comparar/Fechas.tsx:29` | Nombre | nota="Mes en español, con teclado. Sirve para elegir fecha o rango (citas, reportes). Hoy el CRM usa el selector de fecha del navegador." |
| `apps/web/src/modulos/kit/comparar/Fechas.tsx:40` | Viejo | nota="La de shadcn usa Recharts y toma los colores de los tokens. Las del kit (pestaña «Gráficas 2D · 3D») usan Chart.js y además tienen la  |
| `apps/web/src/modulos/kit/primitivas/Datos.tsx:32` | Nombre | nota="Cifras a la derecha y con números tabulares. En tw-6 se arma la lista del CRM (.ck-lista) sobre esta tabla." |
| `apps/web/src/modulos/login/Marca.tsx:42` | Nombre | <small className="mt-1 block text-xs font-bold tracking-widest text-menta-suave uppercase">CRM clínico</small> |
| `apps/web/src/modulos/medicos/FormMedico.tsx:78` | Nombre | subtitulo={pedido?.propio ? 'Quedará vinculado a tu usuario del CRM.' : pedido?.id ? undefined : 'Registra un médico del centro y, si tiene  |
| `apps/web/src/modulos/medicos/FormMedico.tsx:116` | Nombre | <fieldset className="ck-fieldset"><legend>Usuario del CRM</legend> |
| `apps/web/src/modulos/medicos/Tarjeta.tsx:31` | Nombre | <span className={'md-doc ${m.usuario ? 'is-ok' : 'is-no'}'} title={m.usuario ?? 'Sin usuario del CRM'}> |
| `apps/web/src/modulos/medicos/api.ts:65` | Viejo | firma: (id: number) => paginaCrmPendiente('medicos.php?id=${id}&tab=firma')!, |
| `apps/web/src/modulos/medicos/ficha/Hero.tsx:49` | Nombre | : <span><Icono n="user-round" /> {m.usuario ? 'Usuario: ${m.usuario}' : 'Sin usuario del CRM'}</span>} |
| `apps/web/src/modulos/medicos/ficha/Perfil.tsx:25` | Nombre | <Caja ico="user-round-check" titulo="Cuenta del CRM"> |
| `apps/web/src/modulos/notas/episodio/Estudios.tsx:30` | Viejo | <li key={a.id}><button type="button" className="nt-estudio" disabled={a.origen === 'crm'} title={a.origen === 'crm' ? 'Se podrá abrir cuando |
| `apps/web/src/modulos/notas/episodio/Estudios.tsx:31` | Viejo | <Icono n={nom(a.categoria)?.[2] ?? (a.ext === 'pdf' ? 'file-text' : 'image')} /><span><b>{a.nombre}</b><small>{nom(a.categoria)?.[1] ?? 'Est |
| `apps/web/src/modulos/pacientes/PaginaPacientes.tsx:98` | Nombre | <p className="ck-sub">El corazón del CRM: cada expediente, su historia y lo que necesita atención hoy.</p> |
| `apps/web/src/modulos/pacientes/form/Pasos.tsx:133` | Viejo | <p className="pf-hint"><Icono n="image" /> La foto del paciente se cambia desde su expediente en el CRM mientras convivan los dos sistemas.< |
| `apps/web/src/modulos/pacs/estudio/Control.tsx:22` | Viejo | : e.imagenes ? ['warn', 'Imágenes cargadas', '${pl(e.imagenes, 'imagen', 'imágenes')} siguen en el CRM'] : ['pend', 'Imágenes cargadas', 'To |
| `apps/web/src/modulos/pacs/estudio/visor/Comparar.tsx:42` | Viejo | : <div className="px-stage__doc"><b>{u === 'error' ? 'La imagen sigue en el CRM' : 'Cargando…'}</b></div>} |
| `apps/web/src/modulos/pacs/estudio/visor/Escenario.tsx:74` | Viejo | <b>{a.es_imagen ? 'Esta imagen sigue en el CRM' : a.nombre}</b> |
| `apps/web/src/modulos/pacs/historia/Actual.tsx:20` | Viejo | <div className="px-hi__thumbs">{e.thumb ? <ImagenPrivada id={e.thumb} respaldo={<span className="px-hi__noimg"><Icono n="image" /> {e.imagen |
| `apps/web/src/modulos/reportes/PanelCitas.tsx:9` | Nombre | const ORIGEN: Record<string, string> = { admin: 'Agendada en el CRM', agenda: 'Agenda', web: 'Página web', whatsapp: 'WhatsApp', telefono: ' |
| `apps/web/src/modulos/usuarios/PaginaUsuarios.tsx:92` | Nombre | <p className="ck-sub">Quién tiene acceso al CRM, con qué rol y qué tan protegida está cada cuenta. Solo el superadministrador ve esta pantal |
| `packages/shared/src/configuracion-hub.ts:47` | Viejo | preparacion: '• Ayuno de 8 horas.\n• Tomar 4 vasos de agua 1 hora antes y no orinar.\n• Traer estudios anteriores.', enlace: 'https://ecomed |
| `packages/shared/src/configuracion.ts:64` | Nombre | S('bitacora', 'bitacora', 'Bitácora', 'history', '#0f766e', 'Quién hizo qué y cuándo en todo el CRM: filtros, antes y después, exportar', {  |
| `packages/shared/src/permisos.generado.ts:4` | Viejo | export const CATALOGO_PERMISOS = {"citas":["Agenda y citas","calendar-days","#2563eb",{"puede_ver_citas":["Ver la agenda","Entrar a Agenda y |

## 2. Por carpeta (comentarios y código)

| Carpeta | Archivos | Líneas de comentario | Líneas de código |
|---|---:|---:|---:|
| `apps/api/src/app/api` | 21 | 25 | 0 |
| `apps/api/src/lib/auth` | 3 | 5 | 0 |
| `apps/api/src/lib/env.ts` | 1 | 6 | 1 |
| `apps/api/src/lib/http.ts` | 1 | 1 | 0 |
| `apps/api/src/lib/imagenes.ts` | 1 | 7 | 1 |
| `apps/api/src/lib/pg.ts` | 1 | 1 | 0 |
| `apps/api/src/modulos/acceso` | 20 | 31 | 5 |
| `apps/api/src/modulos/agenda` | 21 | 35 | 2 |
| `apps/api/src/modulos/certificados` | 2 | 2 | 0 |
| `apps/api/src/modulos/compras` | 2 | 2 | 0 |
| `apps/api/src/modulos/comunicacion` | 1 | 1 | 0 |
| `apps/api/src/modulos/configuracion` | 10 | 23 | 1 |
| `apps/api/src/modulos/contabilidad` | 11 | 14 | 0 |
| `apps/api/src/modulos/docmed` | 6 | 12 | 0 |
| `apps/api/src/modulos/empresas` | 4 | 9 | 0 |
| `apps/api/src/modulos/evaluaciones` | 9 | 15 | 5 |
| `apps/api/src/modulos/fiscal` | 3 | 5 | 0 |
| `apps/api/src/modulos/gastoexpress` | 6 | 8 | 2 |
| `apps/api/src/modulos/historia` | 4 | 2 | 2 |
| `apps/api/src/modulos/inventario` | 8 | 13 | 0 |
| `apps/api/src/modulos/items` | 6 | 13 | 0 |
| `apps/api/src/modulos/maestros` | 2 | 2 | 0 |
| `apps/api/src/modulos/marco` | 5 | 13 | 0 |
| `apps/api/src/modulos/medicolegal` | 7 | 6 | 6 |
| `apps/api/src/modulos/medicos` | 2 | 2 | 0 |
| `apps/api/src/modulos/notas` | 8 | 11 | 6 |
| `apps/api/src/modulos/pacientes` | 10 | 12 | 0 |
| `apps/api/src/modulos/pacs` | 35 | 43 | 9 |
| `apps/api/src/modulos/perfil` | 8 | 11 | 2 |
| `apps/api/src/modulos/plantillas` | 3 | 12 | 0 |
| `apps/api/src/modulos/preferencias` | 1 | 1 | 0 |
| `apps/api/src/modulos/reporte-salud` | 3 | 4 | 0 |
| `apps/api/src/modulos/reportes` | 5 | 11 | 0 |
| `apps/api/src/modulos/seguros` | 1 | 1 | 0 |
| `apps/api/src/modulos/tablero` | 7 | 13 | 0 |
| `apps/api/src/modulos/tareas` | 3 | 3 | 0 |
| `apps/api/src/modulos/tesoreria` | 9 | 13 | 0 |
| `apps/api/src/modulos/usuarios` | 6 | 7 | 5 |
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
| `apps/web/src/lib/crm-pendiente.ts` | 1 | 4 | 4 |
| `apps/web/src/lib/quill.ts` | 1 | 2 | 0 |
| `apps/web/src/lib/xlsx-hoja.ts` | 1 | 1 | 0 |
| `apps/web/src/main.tsx` | 1 | 3 | 0 |
| `apps/web/src/marco/barra` | 7 | 10 | 1 |
| `apps/web/src/marco/catalogo.ts` | 1 | 8 | 0 |
| `apps/web/src/marco/encabezado` | 6 | 10 | 1 |
| `apps/web/src/marco/entrada.ts` | 1 | 1 | 0 |
| `apps/web/src/marco/estado.tsx` | 1 | 1 | 0 |
| `apps/web/src/marco/hojaPublica.ts` | 1 | 1 | 0 |
| `apps/web/src/marco/insignias.ts` | 1 | 1 | 0 |
| `apps/web/src/marco/marca.ts` | 1 | 2 | 0 |
| `apps/web/src/marco/Marco.tsx` | 1 | 5 | 0 |
| `apps/web/src/marco/nuevaCita.ts` | 1 | 1 | 0 |
| `apps/web/src/marco/PaginaPendiente.tsx` | 1 | 2 | 5 |
| `apps/web/src/marco/personalizar` | 3 | 1 | 2 |
| `apps/web/src/marco/prepintado.ts` | 1 | 1 | 0 |
| `apps/web/src/marco/progreso.ts` | 1 | 3 | 0 |
| `apps/web/src/marco/Redirecciones.tsx` | 1 | 1 | 0 |
| `apps/web/src/marco/useDatosMarco.ts` | 1 | 1 | 0 |
| `apps/web/src/modulos/agenda` | 40 | 50 | 2 |
| `apps/web/src/modulos/ayuda` | 2 | 2 | 0 |
| `apps/web/src/modulos/certificados` | 15 | 20 | 0 |
| `apps/web/src/modulos/configuracion` | 65 | 69 | 18 |
| `apps/web/src/modulos/contabilidad` | 6 | 7 | 1 |
| `apps/web/src/modulos/docmed` | 12 | 15 | 0 |
| `apps/web/src/modulos/empresas` | 5 | 5 | 0 |
| `apps/web/src/modulos/evaluaciones` | 22 | 24 | 4 |
| `apps/web/src/modulos/gastoexpress` | 5 | 5 | 0 |
| `apps/web/src/modulos/historia` | 12 | 14 | 0 |
| `apps/web/src/modulos/inicio` | 8 | 13 | 0 |
| `apps/web/src/modulos/inventario` | 7 | 9 | 0 |
| `apps/web/src/modulos/items` | 19 | 23 | 1 |
| `apps/web/src/modulos/kit` | 9 | 5 | 6 |
| `apps/web/src/modulos/legal` | 1 | 1 | 0 |
| `apps/web/src/modulos/login` | 12 | 14 | 1 |
| `apps/web/src/modulos/medicolegal` | 11 | 16 | 0 |
| `apps/web/src/modulos/medicos` | 12 | 12 | 7 |
| `apps/web/src/modulos/nomina` | 1 | 1 | 0 |
| `apps/web/src/modulos/notas` | 20 | 24 | 2 |
| `apps/web/src/modulos/pacientes` | 20 | 22 | 2 |
| `apps/web/src/modulos/pacs` | 54 | 58 | 4 |
| `apps/web/src/modulos/perfil` | 10 | 12 | 0 |
| `apps/web/src/modulos/plantillas` | 13 | 17 | 0 |
| `apps/web/src/modulos/pos` | 1 | 1 | 0 |
| `apps/web/src/modulos/registro.ts` | 1 | 7 | 0 |
| `apps/web/src/modulos/reporte-salud` | 7 | 7 | 0 |
| `apps/web/src/modulos/reportes` | 2 | 2 | 1 |
| `apps/web/src/modulos/seguros` | 1 | 1 | 0 |
| `apps/web/src/modulos/tareas` | 14 | 19 | 0 |
| `apps/web/src/modulos/tesoreria` | 5 | 5 | 0 |
| `apps/web/src/modulos/usuarios` | 3 | 6 | 1 |
| `apps/web/src/modulos/vademecum` | 5 | 6 | 0 |
| `apps/web/src/modulos/ventas` | 1 | 1 | 0 |
| `packages/shared/src` | 60 | 136 | 5 |

## 3. Se van enteros en lim-1 o son generados

- `apps/api/src/app/api/migracion/archivos/route.ts`
- `apps/api/src/app/api/migracion/copiar/route.ts`
- `apps/api/src/modulos/migracion/archivos/copiar.ts`
- `apps/api/src/modulos/migracion/archivos/fuentes.ts`
- `apps/api/src/modulos/migracion/mapas/clinico.ts`
- `apps/api/src/modulos/migracion/mapas/seguridad.ts`
- `apps/api/src/modulos/migracion/motor.ts`
- `apps/api/src/modulos/migracion/mysql.ts`
- `apps/api/src/modulos/migracion/sql.generado.ts`
- `apps/api/src/modulos/migracion/tipos.ts`
- `apps/web/src/modulos/migracion/ArchivosCrm.tsx`
- `apps/web/src/modulos/migracion/Area.tsx`
- `apps/web/src/modulos/migracion/PaginaMigracion.tsx`
- `packages/shared/src/menu.generado.ts`
