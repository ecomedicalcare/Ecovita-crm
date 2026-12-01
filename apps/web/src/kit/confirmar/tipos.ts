/**
 * Opciones de confirmar(): el mismo subconjunto de SweetAlert2 que usan los módulos, para que ninguna llamada cambie
 * (plan CSS propio §11, fase A5). Lo que no está aquí no se usa en el CRM.
 */
export type IconoConfirmar = 'warning' | 'error' | 'success' | 'info' | 'question';
export type TipoCampo = 'text' | 'textarea' | 'number' | 'email' | 'tel' | 'date' | 'datetime-local' | 'select' | 'checkbox';
type Valor = string | number | boolean | null | undefined;

export interface OpcionesConfirmar {
  title?: string;
  text?: string;
  /** HTML armado por el propio código del módulo (nunca texto del usuario sin escapar), igual que en SweetAlert. */
  html?: string;
  icon?: IconoConfirmar;
  confirmButtonText?: string;
  /** Color del botón de confirmar: el rojo y el rosa pasan a «Eliminar», el verde a «Aprobar»; el resto, al principal. */
  confirmButtonColor?: string;
  cancelButtonText?: string;
  showCancelButton?: boolean;
  showConfirmButton?: boolean;
  showDenyButton?: boolean;
  denyButtonText?: string;
  /** Igual que confirmButtonColor, para el botón de rechazar. */
  denyButtonColor?: string;
  focusCancel?: boolean;
  reverseButtons?: boolean;
  input?: TipoCampo;
  inputLabel?: string;
  inputPlaceholder?: string;
  inputValue?: string | number;
  inputOptions?: Record<string, string>;
  inputAttributes?: Record<string, string>;
  inputValidator?: (valor: string) => string | null | undefined | void | Promise<string | null | undefined | void>;
  /** Se llama al confirmar con el valor del campo; false deja la ventana abierta y otro valor reemplaza al del campo. */
  preConfirm?: (valor: string) => unknown;
  returnInputValueOnDeny?: boolean;
  /** Recibe la ventana ya abierta (p. ej. para seleccionar el texto del campo). */
  didOpen?: (ventana: HTMLElement) => void;
  /** Se cierra sola a los N ms. */
  timer?: number;
  timerProgressBar?: boolean;
}

/** Mismo resultado que SweetAlert2. */
export interface ResultadoConfirmar<T = Valor | unknown> {
  isConfirmed: boolean;
  isDenied: boolean;
  isDismissed: boolean;
  value?: T;
  dismiss?: 'cancel' | 'backdrop' | 'esc' | 'timer' | 'close';
}
