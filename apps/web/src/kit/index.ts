/**
 * Kit visual del CRM (equivale a window.CK de crm-kit.js + los estilos de crm-kit.css y variables.css).
 * Importar siempre desde '@/kit'. Ficha y lista de paridad: docs/modulos/kit.md.
 */
export * from './formato';
export * from './tema';
export { CATALOGO_MOVIMIENTO, type EfectoMovimiento } from './movimiento';
export { Icono } from './Icono';
export { Boton, BotonEnlace, BotonIcono, clasesBoton, type VarianteBoton } from './Boton';
export { Modal, hayCapaAbierta } from './Modal';
export { Panel } from './Panel';
export { MiniSerie, MiniBarras, MiniMedidor } from './MiniSerie';
export { TarjetaCifra, TarjetasCifra, cambioCifra } from '@/components/ecognia/TarjetaCifra';
export { Cifras, CifrasGrandes, PASTILLA, PASTILLA_CIFRA, FRANJA_CIFRAS, type Cifra } from './Cifras';
export { FranjaResumen } from './FranjaResumen';
export { ListaBarras, Leyenda, type FilaBarra } from './ListaBarras';
export { Avisos, toast, confirmar, type TipoAviso } from './avisos';
export { PestanasGoo, type PestanaGoo } from './goo/PestanasGoo';
export { Paginacion } from './Paginacion';
export { Tabla, Celda, Marca, type Cabecera, type SeleccionFilas } from './Tabla';
export { Autocompletar } from './Autocompletar';
export { Bandera, CODIGOS_BANDERA, nombrePais, urlBandera } from './Bandera';
export { MenuContextual, abrirMenu, type ItemMenu } from './Menu';
export { AccionesCabecera } from './AccionesCabecera';
export {
  Contador,
  Interruptor,
  Segmentado,
  FilasCargando,
  FilaVacia,
  FilaError,
  Vacio,
  type OpcionSeg,
} from './piezas';
export { useScrollHint } from './useScrollHint';
export { Deslizable, useDesvanecer } from './Deslizable';
export { useCapa } from './capas';
// Ronda kit-2: crm-modern, validaciones y utilidades de admin.js
export { IconoEmoji, IconoLucide, emojiANombre, existeIcono, htmlIcono } from './Icono';
export { Ilustracion, GrupoGlow, hidratarIconos, useHidratarIconos } from './modernos';
export { aplicarTemaChart, colores as coloresChart, conAlfa } from './temaChart';
// Piezas sobre shadcn con el aspecto del kit (Carlos, 1-dic-2026). El calendario va aparte: @/components/ecognia/Calendario
export { Campo, CampoArea, Seleccion, type OpcionSeleccion } from '@/components/ecognia/Campos';
export { CampoBuscar } from '@/components/ecognia/CampoBuscar';
export { CampoNumero } from '@/components/ecognia/CampoNumero';
export { Estados, type OpcionEstado } from '@/components/ecognia/Estados';
export { Fecha, Hora } from '@/components/ecognia/CamposTiempo';
export { TarjetaFlotante, Deslizador } from '@/components/ecognia/Flotantes';
export { Alternar, type OpcionAlt } from './Alternar';
export { usePaleta, type Paleta } from './usePaleta';
export { alternarTemaGota } from './temaGota';
export { haciaCentro, usePopCentro } from './popCentro';
export { usePad } from './usePad';
export { Acordeon, BordeVivo, LineaTiempo, type EventoTiempo, type SeccionAcordeon } from './piezas-datos';
export {
  Dock,
  PadFirma,
  SelectorColumnas,
  useColumnas,
  type AccesoDock,
  type ColumnaElegible,
} from './piezas-interaccion';
export {
  BotonEnviar,
  GrupoAvatares,
  Relleno,
  TextoEscribe,
  confeti,
  useFlip,
  useMecer,
  volarA,
  type PersonaAvatar,
} from './piezas-movimiento';
export {
  BarraViva,
  BotonAvance,
  BotonMantener,
  CampoValidado,
  FlujoPaciente,
  FuerzaClave,
  IndicadorVivo,
  InsigniaVerificado,
  SelloValidado,
  validar,
  type ResultadoValidacion,
} from './piezas-accion';
export { PulsoDinero } from './PulsoDinero';
export { EstadoCarga, FalloLinea, Reintentar, type EstadoConsulta } from './EstadoCarga';
export { useAngosto, useMedia } from './useMedia';
export { CampoControl, Filtro, TITULO_SECCION, ZonaArchivo } from './Formulario';
export { useErrores } from './useErrores';
export { useCambios } from './useCambios';
export { preguntarDescartar, TEXTO_DESCARTE } from './descartar';
// Parte B (M1 de Nómina, 23-dic-2026): página, cabecera y lista sin clases ck-* en los módulos
export { Pagina, CabeceraPagina, Apilado, BarraFija } from './Pagina';
export { Lista, BarraLista, Buscador, CajaBusqueda, Fila, CeldaPrincipal, CeldaAcciones, BarraHerramientas, CeldaTitulo } from './Lista';
export { Tarjeta, Codigo, BotonNombre, ConteoElegidos, CajaGrafica, Resumen, CeldaResumen, Rotulo, Cargando, Anillo } from './Marcas';
export { useYaAbierto } from './useYaAbierto';
export { Seccion, EnVivo, EnVivoFijo } from './Seccion';
export { SignosVitales } from './SignosVitales';
export { BarraApilada, type TramoBarra } from './BarraApilada';
