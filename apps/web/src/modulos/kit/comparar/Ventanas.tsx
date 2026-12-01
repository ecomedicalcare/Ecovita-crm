import { Trash2Icon } from 'lucide-react';
import { Boton, confirmar } from '@/kit';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { Bloque, Fila } from '../primitivas/Bloque';

/** Ventanas: confirmación y tarjeta al pasar el mouse. */
export function Ventanas() {
  return (
    <>
      <Bloque
        titulo="Confirmación (alert-dialog)"
        nota="Para «¿Seguro que quieres eliminar?». La del kit (confirmar) ya está sobre el Modal propio y acepta campos, validación y botón de rechazo; la de shadcn solo confirma o cancela."
        nueva={
          <Fila>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive">
                  <Trash2Icon /> Eliminar paciente
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogMedia>
                    <Trash2Icon />
                  </AlertDialogMedia>
                  <AlertDialogTitle>¿Eliminar a María Pérez?</AlertDialogTitle>
                  <AlertDialogDescription>Se mueve a la papelera. Puedes recuperarlo durante 30 días.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction>Eliminar</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </Fila>
        }
        vieja={
          <Fila>
            <Boton
              variante="danger"
              icono="trash-2"
              onClick={() =>
                void confirmar({
                  title: '¿Eliminar a María Pérez?',
                  text: 'Se mueve a la papelera. Puedes recuperarlo durante 30 días.',
                  icon: 'warning',
                  showCancelButton: true,
                  confirmButtonText: 'Eliminar',
                  cancelButtonText: 'Cancelar',
                })
              }
            >
              Eliminar paciente
            </Boton>
          </Fila>
        }
      />
      <Bloque
        titulo="Tarjeta al pasar (hover-card)"
        nota="Muestra un resumen al pasar el mouse o con el foco (por ejemplo, el paciente de una cita). El kit no tiene una pieza así: hoy se usa el tooltip simple."
        nueva={
          <Fila>
            <HoverCard>
              <HoverCardTrigger asChild>
                <Button variant="link">María Pérez</Button>
              </HoverCardTrigger>
              <HoverCardContent className="grid gap-1">
                <p className="m-0 font-semibold">María Pérez · 34 años</p>
                <p className="m-0 text-sm text-muted-foreground">Cédula 001-0000000-1 · Seguro ARS Demo</p>
                <p className="m-0 text-sm text-muted-foreground">Última cita: 12 nov 2026</p>
              </HoverCardContent>
            </HoverCard>
          </Fila>
        }
        vieja={
          <Fila>
            <span className="text-sm text-muted-foreground" title="María Pérez · 34 años · Cédula 001-0000000-1">
              María Pérez (tooltip del navegador)
            </span>
          </Fila>
        }
      />
    </>
  );
}
