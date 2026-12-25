import { Loader2Icon, PlusIcon, Trash2Icon, PencilIcon, DownloadIcon } from 'lucide-react';
import { Boton, BotonIcono } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { Button } from '@/components/ui/button';
import { Bloque, Fila } from './Bloque';

/** Botones y etiquetas: todas las variantes, tamaños y estados. */
export function Acciones() {
  return (
    <>
      <Bloque
        titulo="Botón"
        nota="Variantes × tamaños × estados (normal, foco con teclado, deshabilitado, ocupado). El texto sobre el acento se calcula para que siempre se lea."
        nueva={
          <>
            <Fila>
              <Button>
                <PlusIcon /> Nuevo
              </Button>
              <Button variant="secondary">Secundario</Button>
              <Button variant="outline">
                <DownloadIcon /> Exportar
              </Button>
              <Button variant="ghost">Fantasma</Button>
              <Button variant="destructive">
                <Trash2Icon /> Eliminar
              </Button>
              <Button variant="link">Enlace</Button>
            </Fila>
            <Fila>
              <Button size="xs">Mini</Button>
              <Button size="sm">Pequeño</Button>
              <Button>Normal</Button>
              <Button size="lg">Grande</Button>
              <Button size="icon" aria-label="Editar">
                <PencilIcon />
              </Button>
              <Button size="icon-sm" variant="outline" aria-label="Editar">
                <PencilIcon />
              </Button>
            </Fila>
            <Fila>
              <Button disabled>Deshabilitado</Button>
              <Button disabled aria-busy>
                <Loader2Icon className="animate-spin" /> Guardando…
              </Button>
            </Fila>
          </>
        }
        vieja={
          <>
            <Fila>
              <Boton variante="primary" icono="plus">
                Nuevo
              </Boton>
              <Boton variante="soft">Suave</Boton>
              <Boton variante="ghost" icono="download">
                Exportar
              </Boton>
              <Boton variante="danger" icono="trash-2">
                Eliminar
              </Boton>
            </Fila>
            <Fila>
              <Boton variante="primary" tamano="sm">
                Pequeño
              </Boton>
              <Boton variante="primary">Normal</Boton>
              <Boton variante="primary" tamano="lg">
                Grande
              </Boton>
              <BotonIcono icono="pencil" etiqueta="Editar" />
            </Fila>
            <Fila>
              <Boton variante="ghost" disabled>
                Deshabilitado
              </Boton>
              <Boton variante="primary" ocupado>
                Guardando…
              </Boton>
            </Fila>
          </>
        }
      />
      <Bloque
        titulo="Insignia"
        nueva={
          <Fila>
            <Insignia tono="ok">Activa</Insignia>
            <Insignia>Borrador</Insignia>
            <Insignia tono="aviso">Sin enviar</Insignia>
            <Insignia tono="peligro">Anulada</Insignia>
          </Fila>
        }
        vieja={
          <Fila>
            <span className="ck-tag is-ok">Activa</span>
            <span className="ck-tag">Borrador</span>
            <span className="ck-tag is-danger">Anulada</span>
          </Fila>
        }
      />
    </>
  );
}
