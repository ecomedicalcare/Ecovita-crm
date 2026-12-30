import { useEffect, useState } from 'react';
import { TEMAS_AVISO, type FrecuenciaAviso, type PerfilAviso } from '@ecovita/shared';
import { Campo } from '@/components/ecognia/Campos';
import { Boton, Modal, toast } from '@/kit';
import { ErrorApi } from '@/lib/api';
import { guardarPerfil } from '@/modulos/avisos/api';
import { FilaTema } from '@/modulos/avisos/FilaTema';

/**
 * Crear o editar un perfil de aviso (av-1; como los perfiles de HubSpot): nombre y qué temas trae, con su frecuencia.
 * Al asignarlo, cada persona recibe solo los temas que su permiso le da.
 */
type Estado = Record<string, { activo: boolean; frecuencia: FrecuenciaAviso }>;
const inicial = (p: PerfilAviso | null): Estado => Object.fromEntries(TEMAS_AVISO.map((t) => {
  const s = p?.suscripciones.find((x) => x.tema === t.clave && x.canal === 'correo');
  return [t.clave, { activo: !!s?.activo, frecuencia: s?.frecuencia ?? t.frecuencia }];
}));

export function ModalPerfilAviso({ abierto, perfil, onCerrar }: { abierto: boolean; perfil: PerfilAviso | null; onCerrar: () => void }) {
  const [nombre, setNombre] = useState(''), [e, setE] = useState<Estado>(inicial(null)), [ocupado, setOcupado] = useState(false), [error, setError] = useState('');
  useEffect(() => { if (abierto) { setNombre(perfil?.nombre ?? ''); setE(inicial(perfil)); setError(''); } }, [abierto, perfil]);
  const poner = (t: string, x: Partial<Estado[string]>) => setE((v) => ({ ...v, [t]: { ...v[t]!, ...x } }));

  const guardar = async () => {
    if (nombre.trim().length < 2) { setError('Ponle un nombre de al menos 2 letras.'); return; }
    setOcupado(true);
    try {
      await guardarPerfil({ id: perfil?.id, nombre: nombre.trim(),
        suscripciones: Object.entries(e).filter(([, x]) => x.activo).map(([tema, x]) => ({ tema, canal: 'correo' as const, frecuencia: x.frecuencia, activo: true })) });
      toast('ok', `Perfil «${nombre.trim()}» guardado.`);
      onCerrar();
    } catch (x) { toast('error', x instanceof ErrorApi ? x.message : 'No se pudo guardar el perfil.'); }
    setOcupado(false);
  };

  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo={perfil ? 'Editar perfil de aviso' : 'Nuevo perfil de aviso'} icono="bell-ring" tamano="lg"
      subtitulo="Una combinación lista que asignas a una persona de un toque"
      pie={<><Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="check" ocupado={ocupado} onClick={() => void guardar()}>Guardar perfil</Boton></>}>
      <div className="grid gap-6">
      <Campo etiqueta="Nombre del perfil" obligatorio value={nombre} onChange={(ev) => { setNombre(ev.target.value); setError(''); }} error={error} placeholder="Ej.: Dueño, Recursos Humanos" maxLength={60} />
      <ul className="m-0 grid list-none p-0">
        {TEMAS_AVISO.map((t) => <FilaTema key={t.clave} tema={t} activo={e[t.clave]!.activo} frecuencia={e[t.clave]!.frecuencia}
          onActivo={(v) => poner(t.clave, { activo: v })} onFrecuencia={(f) => poner(t.clave, { frecuencia: f })} />)}
      </ul>
      </div>
    </Modal>
  );
}
