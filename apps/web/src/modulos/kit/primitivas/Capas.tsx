import { useState } from 'react';
import { EllipsisIcon, InfoIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import { toast as avisar } from 'sonner';
import { Boton, Modal, toast } from '@/kit';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Toaster } from '@/components/ui/sonner';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Bloque, Fila } from './Bloque';

/** Capas: ventana, panel lateral, menú, globo, ayuda y avisos. Foco atrapado, Escape y teclado los resuelve Radix. */
export function Capas() {
  const [modal, setModal] = useState(false);
  return (
    <TooltipProvider>
      <Toaster position="bottom-right" />
      <Bloque
        titulo="Ventana (Dialog) y panel lateral (Sheet)"
        nota="Atrapan el foco, cierran con Escape y lo devuelven al botón que los abrió."
        nueva={
          <Fila>
            <Dialog>
              <DialogTrigger asChild>
                <Button>Abrir ventana</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Anular factura</DialogTitle>
                  <DialogDescription>Se revierte el cobro y el asiento. No se puede deshacer.</DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="outline">Cancelar</Button>
                  </DialogClose>
                  <Button variant="destructive">Anular</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline">Abrir panel</Button>
              </SheetTrigger>
              <SheetContent>
                <SheetHeader>
                  <SheetTitle>Ficha rápida</SheetTitle>
                  <SheetDescription>Panel lateral para ver un registro sin salir de la lista.</SheetDescription>
                </SheetHeader>
              </SheetContent>
            </Sheet>
          </Fila>
        }
        vieja={
          <>
            <Boton variante="primary" onClick={() => setModal(true)}>
              Abrir modal
            </Boton>
            <Modal
              abierto={modal}
              onCerrar={() => setModal(false)}
              titulo="Anular factura"
              subtitulo="No se puede deshacer."
            >
              <p>Se revierte el cobro y el asiento.</p>
            </Modal>
          </>
        }
      />
      <Bloque
        titulo="Menú, globo y ayuda"
        nueva={
          <Fila>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Acciones">
                  <EllipsisIcon />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuLabel>Acciones</DropdownMenuLabel>
                <DropdownMenuItem>
                  <PencilIcon /> Editar
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive">
                  <Trash2Icon /> Eliminar
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline">Globo</Button>
              </PopoverTrigger>
              <PopoverContent className="text-sm">
                Contenido breve junto al botón: filtros, una fecha, un resumen.
              </PopoverContent>
            </Popover>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Más información">
                  <InfoIcon />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Se abre con el ratón, el teclado o al tocar.</TooltipContent>
            </Tooltip>
          </Fila>
        }
      />
      <Bloque
        titulo="Avisos (Sonner)"
        nueva={
          <Fila>
            <Button variant="outline" onClick={() => avisar.success('Factura guardada')}>
              Éxito
            </Button>
            <Button variant="outline" onClick={() => avisar.error('No se pudo enviar a la DGII')}>
              Error
            </Button>
          </Fila>
        }
        vieja={
          <Fila>
            <Boton variante="ghost" onClick={() => toast('ok', 'Factura guardada')}>
              Éxito
            </Boton>
            <Boton variante="ghost" onClick={() => toast('error', 'No se pudo enviar a la DGII')}>
              Error
            </Boton>
          </Fila>
        }
      />
    </TooltipProvider>
  );
}
