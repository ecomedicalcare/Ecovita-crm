import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Icono } from '@/kit';

/** eco-17 · El buscador de las listas de Eco (preguntas y recorridos): sobre la noche de Eco siempre se ve oscuro, también con el CRM en claro. */
export function BuscarEn({ valor, onCambiar, etiqueta }: { valor: string; onCambiar: (v: string) => void; etiqueta: string }) {
  return (
    <InputGroup className="h-12 flex-none rounded-lg border-border">
      <InputGroupAddon><Icono n="search" className="size-4" /></InputGroupAddon>
      <InputGroupInput type="search" value={valor} onChange={(e) => onCambiar(e.target.value)} placeholder={etiqueta} aria-label={etiqueta} autoComplete="off" />
    </InputGroup>
  );
}
