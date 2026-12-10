import { useState } from 'react';
import { CalendarIcon, UserIcon, ReceiptIcon } from 'lucide-react';
import { Paginacion } from '@/kit';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from '@/components/ui/command';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Bloque } from './Bloque';

const FILAS = [
  { n: 'B0100000123', cliente: 'Cliente de prueba 1', total: 'RD$ 4,500.00', estado: 'Pagada' },
  { n: 'B0100000124', cliente: 'Cliente de prueba 2', total: 'RD$ 12,300.00', estado: 'Pendiente' },
  { n: 'B0100000125', cliente: 'Cliente de prueba 3', total: 'RD$ 980.00', estado: 'Anulada' },
];

/** Datos: tabla, pestañas, carga (Skeleton) y buscador (Command, base del Ctrl+K). Datos ficticios. */
export function Datos() {
  const [pag, setPag] = useState(1);
  return (
    <>
      <Bloque
        titulo="Tabla"
        nota="Cifras a la derecha y con números tabulares. En tw-6 se arma la lista del kit (.ck-lista) sobre esta tabla."
        nueva={
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>NCF</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {FILAS.map((f) => (
                <TableRow key={f.n}>
                  <TableCell className="font-mono">{f.n}</TableCell>
                  <TableCell>{f.cliente}</TableCell>
                  <TableCell className="text-right tabular-nums">{f.total}</TableCell>
                  <TableCell className="text-right">
                    <Button size="xs" variant="ghost">
                      Ver
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        }
        vieja={
          <Paginacion pagina={pag} paginas={3} total={30} desde={(pag - 1) * 10 + 1} hasta={pag * 10} onIr={setPag} />
        }
      />
      <Bloque
        titulo="Pestañas (Tabs de Radix)"
        nota="Base de la nueva PestanasGoo en tw-3: teclado con flechas y ARIA ya resueltos; el efecto liquid va encima."
        nueva={
          <Tabs defaultValue="hoy">
            <TabsList>
              <TabsTrigger value="hoy">Hoy</TabsTrigger>
              <TabsTrigger value="semana">Semana</TabsTrigger>
              <TabsTrigger value="mes">Mes</TabsTrigger>
            </TabsList>
            <TabsContent value="hoy" className="text-sm text-muted-foreground">
              Citas de hoy.
            </TabsContent>
            <TabsContent value="semana" className="text-sm text-muted-foreground">
              Citas de la semana.
            </TabsContent>
            <TabsContent value="mes" className="text-sm text-muted-foreground">
              Citas del mes.
            </TabsContent>
          </Tabs>
        }
      />
      <Bloque
        titulo="Cargando (Skeleton) y buscador (Command)"
        nueva={
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex items-center gap-3" aria-busy aria-label="Cargando">
              <Skeleton className="size-10 rounded-full" />
              <div className="grid flex-1 gap-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </div>
            <Command className="rounded-md border border-border">
              <CommandInput placeholder="Buscar paciente, factura, cita…" />
              <CommandList>
                <CommandEmpty>Sin resultados.</CommandEmpty>
                <CommandGroup heading="Ir a">
                  <CommandItem>
                    <UserIcon /> Pacientes <CommandShortcut>P</CommandShortcut>
                  </CommandItem>
                  <CommandItem>
                    <CalendarIcon /> Agenda <CommandShortcut>A</CommandShortcut>
                  </CommandItem>
                  <CommandItem>
                    <ReceiptIcon /> Ventas <CommandShortcut>V</CommandShortcut>
                  </CommandItem>
                </CommandGroup>
              </CommandList>
            </Command>
          </div>
        }
      />
    </>
  );
}
