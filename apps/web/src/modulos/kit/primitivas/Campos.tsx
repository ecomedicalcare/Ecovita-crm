import { useState } from 'react';
import { Interruptor } from '@/kit';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Bloque, Fila } from './Bloque';

const etiqueta = 'text-sm font-medium text-foreground';

/** Campos de formulario: normal, con error (aria-invalid) y deshabilitado. */
export function Campos() {
  const [on, setOn] = useState(true);
  return (
    <>
      <Bloque
        titulo="Texto, área y lista"
        nota="Con error se marca con aria-invalid (borde y anillo rojos). El foco usa el acento."
        nueva={
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5">
              <span className={etiqueta}>Nombre</span>
              <Input placeholder="Ej. María Pérez" />
            </label>
            <label className="grid gap-1.5">
              <span className={etiqueta}>Cédula</span>
              <Input aria-invalid defaultValue="001-00" />
              <span className="text-xs text-destructive">Faltan dígitos (11).</span>
            </label>
            <label className="grid gap-1.5">
              <span className={etiqueta}>Deshabilitado</span>
              <Input disabled defaultValue="No se puede editar" />
            </label>
            <div className="grid gap-1.5">
              <span className={etiqueta}>Sexo</span>
              <Select defaultValue="f">
                <SelectTrigger className="w-full" aria-label="Sexo">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="f">Femenino</SelectItem>
                  <SelectItem value="m">Masculino</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <label className="grid gap-1.5 sm:col-span-2">
              <span className={etiqueta}>Observaciones</span>
              <Textarea placeholder="Escribe aquí…" />
            </label>
          </div>
        }
        vieja={
          <div className="grid gap-3">
            <label className="ck-field">
              <span className="ck-label">Nombre</span>
              <input className="ck-input" placeholder="Ej. María Pérez" />
            </label>
            <label className="ck-field">
              <span className="ck-label">Sexo</span>
              <select className="ck-select" defaultValue="f">
                <option value="f">Femenino</option>
                <option value="m">Masculino</option>
              </select>
            </label>
          </div>
        }
      />
      <Bloque
        titulo="Casilla, opciones e interruptor"
        nueva={
          <>
            <Fila>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox defaultChecked /> Enviar por correo
              </label>
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <Checkbox disabled /> Deshabilitada
              </label>
            </Fila>
            <RadioGroup defaultValue="carta" className="flex flex-wrap gap-4" aria-label="Papel">
              {['carta', 'media carta', 'A5'].map((v) => (
                <label key={v} className="flex items-center gap-2 text-sm">
                  <RadioGroupItem value={v} /> {v}
                </label>
              ))}
            </RadioGroup>
            <Fila>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={on} onCheckedChange={setOn} /> Recordatorios {on ? 'activos' : 'apagados'}
              </label>
              <Switch size="sm" disabled aria-label="Deshabilitado" />
            </Fila>
          </>
        }
        vieja={<Interruptor checked={on} onChange={(e) => setOn(e.target.checked)} etiqueta="Recordatorios" />}
      />
    </>
  );
}
