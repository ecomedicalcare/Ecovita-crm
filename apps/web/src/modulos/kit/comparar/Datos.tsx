import { ChevronRightIcon, InboxIcon, UserRoundIcon } from 'lucide-react';
import { Acordeon, BarraViva, Boton, GrupoAvatares, Vacio } from '@/kit';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Spinner } from '@/components/ui/spinner';
import { Progress } from '@/components/ui/progress';
import { Avatar, AvatarFallback, AvatarGroup } from '@/components/ui/avatar';
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@/components/ui/item';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Bloque, Fila } from '../primitivas/Bloque';

const PERSONAS = ['María Pérez', 'Juan Rosario', 'Ana Gómez', 'Luis Díaz', 'Rosa Peña'];
const ini = (n: string) => n.split(' ').map((p) => p[0]).join('');

/** Datos y estados: vacío, cargando, progreso, avatares, filas, acordeón, migas y área con scroll. */
export function Datos() {
  return (
    <>
      <Bloque
        titulo="Vacío (empty)"
        nota="Ícono, título, explicación y la acción para salir del vacío."
        nueva={
          <Empty className="border border-dashed border-border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <InboxIcon />
              </EmptyMedia>
              <EmptyTitle>No hay citas para hoy</EmptyTitle>
              <EmptyDescription>Cuando agendes una, aparece aquí.</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button size="sm">Nueva cita</Button>
            </EmptyContent>
          </Empty>
        }
        vieja={<Vacio icono="inbox" titulo="No hay citas para hoy" detalle="Cuando agendes una, aparece aquí." extra={<Boton variante="primary" tamano="sm">Nueva cita</Boton>} />}
      />
      <Bloque
        titulo="Cargando y progreso (spinner, progress)"
        nota="El kit usa esqueletos con la forma del contenido (mejor para listas) y BarraViva para el avance."
        nueva={
          <div className="grid gap-3">
            <Fila>
              <Spinner /> <span className="text-sm text-muted-foreground">Cargando pacientes…</span>
            </Fila>
            <Progress value={62} aria-label="Avance de la importación" />
          </div>
        }
        vieja={<BarraViva valor={62} texto="Importando pacientes" />}
      />
      <Bloque
        titulo="Avatares (avatar)"
        nota="Foto o iniciales; en grupo con los que sobran contados."
        nueva={
          <AvatarGroup>
            {PERSONAS.slice(0, 4).map((p) => (
              <Avatar key={p}>
                <AvatarFallback>{ini(p)}</AvatarFallback>
              </Avatar>
            ))}
          </AvatarGroup>
        }
        vieja={<GrupoAvatares personas={PERSONAS.map((nombre) => ({ nombre }))} max={4} />}
      />
      <Bloque
        titulo="Fila de lista (item)"
        nota="Ícono, título, detalle y acción. Sirve para listas cortas y menús de ajustes; las tablas siguen con .ck-lista."
        nueva={
          <Item variant="outline">
            <ItemMedia variant="icon">
              <UserRoundIcon />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>María Pérez</ItemTitle>
              <ItemDescription>Cita 10:30 a. m. · Consulta general</ItemDescription>
            </ItemContent>
            <ItemActions>
              <Button size="icon-sm" variant="ghost" aria-label="Abrir">
                <ChevronRightIcon />
              </Button>
            </ItemActions>
          </Item>
        }
      />
      <Bloque
        titulo="Acordeón"
        nota="Secciones que se abren y cierran, con teclado. El kit tiene su Acordeon con íconos."
        nueva={
          <Accordion type="single" collapsible defaultValue="a">
            <AccordionItem value="a">
              <AccordionTrigger>Antecedentes</AccordionTrigger>
              <AccordionContent>Hipertensión controlada. Sin alergias conocidas.</AccordionContent>
            </AccordionItem>
            <AccordionItem value="b">
              <AccordionTrigger>Medicamentos</AccordionTrigger>
              <AccordionContent>Losartán 50 mg cada 24 horas.</AccordionContent>
            </AccordionItem>
          </Accordion>
        }
        vieja={
          <Acordeon
            uno
            secciones={[
              { id: 'a', titulo: 'Antecedentes', icono: 'clipboard-list', contenido: 'Hipertensión controlada. Sin alergias conocidas.', abierta: true },
              { id: 'b', titulo: 'Medicamentos', icono: 'pill', contenido: 'Losartán 50 mg cada 24 horas.' },
            ]}
          />
        }
      />
      <Bloque
        titulo="Migas de pan (breadcrumb)"
        nota="Dónde estás dentro de un módulo profundo (Pacientes › María Pérez › Historia). El CRM hoy no las usa: la cabecera muestra solo el área."
        nueva={
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href="#">Pacientes</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink href="#">María Pérez</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Historia clínica</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        }
      />
      <Bloque
        titulo="Área con scroll (scroll-area)"
        nota="Barra fina propia en cualquier caja. El kit usa el scroll sutil (bordes que se desvanecen y rayita que flota)."
        nueva={
          <ScrollArea className="h-32 rounded-md border border-border">
            <ul className="m-0 list-none p-3 text-sm">
              {Array.from({ length: 14 }, (_, i) => (
                <li key={i} className="py-1">
                  Paciente de prueba {i + 1}
                </li>
              ))}
            </ul>
          </ScrollArea>
        }
      />
    </>
  );
}
