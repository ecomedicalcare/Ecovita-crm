import { useState } from 'react';
import { CalendarDaysIcon, LayoutGridIcon, ListIcon, SearchIcon } from 'lucide-react';
import { Alternar, Entrada, Icono, Paginacion } from '@/kit';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Input } from '@/components/ui/input';
import { Kbd, KbdGroup } from '@/components/ui/kbd';
import { Slider } from '@/components/ui/slider';
import { Bloque, Fila } from '../primitivas/Bloque';

/** Controles: grupo de opciones, paginación, campos con ayuda y error, buscador con ícono, deslizador y teclas. */
export function Controles() {
  const [vista, setVista] = useState('lista');
  const [pag, setPag] = useState(2);
  const [nivel, setNivel] = useState([40]);
  return (
    <>
      <Bloque
        titulo="Grupo de opciones (toggle-group)"
        nota="Para 2 o 3 opciones dentro de una tarjeta. El Alternar del kit tiene el indicador que se desliza y el degradado del botón principal."
        nueva={
          <Fila>
            <ToggleGroup type="single" variant="outline" value={vista} onValueChange={(v) => v && setVista(v)} aria-label="Vista">
              <ToggleGroupItem value="lista">
                <ListIcon /> Lista
              </ToggleGroupItem>
              <ToggleGroupItem value="tarjetas">
                <LayoutGridIcon /> Tarjetas
              </ToggleGroupItem>
              <ToggleGroupItem value="calendario">
                <CalendarDaysIcon /> Calendario
              </ToggleGroupItem>
            </ToggleGroup>
          </Fila>
        }
        vieja={
          <Alternar
            etiqueta="Vista"
            valor={vista}
            onCambiar={setVista}
            opciones={[
              { valor: 'lista', etiqueta: 'Lista', icono: 'list' },
              { valor: 'tarjetas', etiqueta: 'Tarjetas', icono: 'layout-grid' },
              { valor: 'calendario', etiqueta: 'Calendario', icono: 'calendar-days' },
            ]}
          />
        }
      />
      <Bloque
        titulo="Paginación"
        nota="La del kit trae «Mostrando 11–20 de 48» y «Ir a» con más de 7 páginas; la de shadcn solo los números."
        nueva={
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious href="#" onClick={(e) => (e.preventDefault(), setPag(Math.max(1, pag - 1)))} />
              </PaginationItem>
              {[1, 2, 3].map((n) => (
                <PaginationItem key={n}>
                  <PaginationLink href="#" isActive={pag === n} onClick={(e) => (e.preventDefault(), setPag(n))}>
                    {n}
                  </PaginationLink>
                </PaginationItem>
              ))}
              <PaginationItem>
                <PaginationEllipsis />
              </PaginationItem>
              <PaginationItem>
                <PaginationNext href="#" onClick={(e) => (e.preventDefault(), setPag(Math.min(5, pag + 1)))} />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        }
        vieja={<Paginacion pagina={pag} paginas={5} total={48} desde={(pag - 1) * 10 + 1} hasta={Math.min(48, pag * 10)} onIr={setPag} />}
      />
      <Bloque
        titulo="Campo con ayuda y error (field)"
        nota="Etiqueta, ayuda y mensaje de error en una sola pieza, con aria-invalid. El kit lo arma con ck-field, ck-label y la validación de Entrada."
        nueva={
          <Field data-invalid="true">
            <FieldLabel htmlFor="cmp-cedula">Cédula</FieldLabel>
            <Input id="cmp-cedula" defaultValue="001-00" aria-invalid="true" />
            <FieldDescription>11 dígitos, con o sin guiones.</FieldDescription>
            <FieldError>La cédula está incompleta.</FieldError>
          </Field>
        }
        vieja={
          <label className="ck-field">
            <span className="ck-label">Cédula</span>
            <Entrada defaultValue="001-00" error="La cédula está incompleta." />
          </label>
        }
      />
      <Bloque
        titulo="Buscador con ícono y tecla (input-group, kbd)"
        nota="Ícono, campo y atajo en un solo contenedor. En el kit es ck-search con ck-kbd."
        nueva={
          <InputGroup>
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput placeholder="Buscar paciente…" />
            <InputGroupAddon align="inline-end">
              <KbdGroup>
                <Kbd>Ctrl</Kbd>
                <Kbd>K</Kbd>
              </KbdGroup>
            </InputGroupAddon>
          </InputGroup>
        }
        vieja={
          <div className="flex">
          <div className="ck-search">
            <Icono n="search" />
            <input type="search" className="ck-input" placeholder="Buscar paciente…" aria-label="Buscar paciente" />
            <span className="ck-kbd">/</span>
          </div>
          </div>
        }
      />
      <Bloque
        titulo="Deslizador (slider)"
        nota="Para valores en un rango (dolor de 0 a 10, descuento, zoom). El kit no tiene uno: se usa el input range del navegador."
        nueva={
          <div className="grid gap-2">
            <Slider value={nivel} onValueChange={setNivel} max={100} step={5} aria-label="Nivel" />
            <p className="m-0 text-sm text-muted-foreground">Valor: {nivel[0]}</p>
          </div>
        }
        vieja={<input type="range" min={0} max={100} step={5} value={nivel[0]} onChange={(e) => setNivel([Number(e.target.value)])} aria-label="Nivel" />}
      />
    </>
  );
}
