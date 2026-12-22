import { useState } from 'react';
import { TIPOS_MEMORIA_IA, type AmbitoMemoriaIa, type CandidatoMemoriaIa, type ListaMemoriaIa, type MemoriaIaPacs, type TipoMemoriaIa } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, Campo, Icono, Seleccion, confirmar, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { api } from '@/lib/api';

/**
 * ia-inf-3 · «Lo que recuerdo»: las preferencias que la IA usa en cada pedido, tuyas y de la clínica (estas solo las
 * cambia quien configura PACS). Se agregan, editan y borran aquí. «Aprender de este informe» propone hasta 4 y cada una
 * se guarda solo si el médico la confirma (decisión E7).
 */
const OPC = Object.entries(TIPOS_MEMORIA_IA).map(([valor, etiqueta]) => ({ valor, etiqueta }));
interface P { m: ListaMemoriaIa; setM: (m: ListaMemoriaIa) => void; candidatos: CandidatoMemoriaIa[] | null; setCandidatos: (c: CandidatoMemoriaIa[] | null) => void }
type Resp = { memoria: ListaMemoriaIa; msg: string };

export function ListaMemoria({ m, setM, candidatos, setCandidatos }: P) {
  const [tipo, setTipo] = useState<TipoMemoriaIa>('estilo'), [texto, setTexto] = useState(''), [ambito, setAmbito] = useState<AmbitoMemoriaIa>('medico');
  const [editando, setEditando] = useState<number | null>(null), [ocupado, setOcupado] = useState(false);
  const guardar = async (d: Record<string, unknown>) => {
    setOcupado(true);
    try { const r = await api<Resp>('/api/pacs/ia_memoria_guardar', { method: 'POST', body: JSON.stringify(d) }); setM(r.memoria); toast('ok', r.msg); return true; }
    catch (e) { toast('error', (e as Error).message); return false; } finally { setOcupado(false); }
  };
  const agregar = async () => { if (await guardar({ id: editando, tipo, texto, ambito })) { setTexto(''); setEditando(null); } };
  const editar = (x: MemoriaIaPacs) => { setEditando(x.id); setTipo(x.tipo); setTexto(x.texto); setAmbito(x.ambito); };
  const borrar = async (x: MemoriaIaPacs) => {
    if (!(await confirmar({ title: '¿Olvidar este recuerdo?', text: x.texto, confirmButtonText: 'Olvidar' })).isConfirmed) return;
    try { const r = await api<Resp>('/api/pacs/ia_memoria_borrar', { method: 'POST', body: JSON.stringify({ id: x.id }) }); setM(r.memoria); } catch (e) { toast('error', (e as Error).message); }
  };
  const aceptar = async (c: CandidatoMemoriaIa) => { if (await guardar({ tipo: c.tipo, texto: c.texto, ambito: 'medico', origen: 'aprendido' })) setCandidatos(candidatos?.filter((x) => x !== c) ?? null); };
  const fila = (x: MemoriaIaPacs, puede: boolean) => (
    <li key={x.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted p-2 pl-4">
      <Insignia tono="neutro">{TIPOS_MEMORIA_IA[x.tipo]}</Insignia>
      <span className="min-w-40 flex-1 basis-64 text-sm">{x.texto}</span>
      {x.origen === 'aprendido' && <small className="text-xs text-muted-foreground">Aprendido</small>}
      {puede && <span className="flex gap-2"><BotonIcono icono="pencil" etiqueta="Editar" onClick={() => editar(x)} /><BotonIcono icono="trash-2" tono="danger" etiqueta="Olvidar" onClick={() => void borrar(x)} /></span>}
    </li>
  );
  const grupo = (t: string, l: MemoriaIaPacs[], puede: boolean, vacio: string) => (
    <section className="grid gap-2"><h3 className="m-0 text-sm font-bold">{t} <span className="font-normal text-muted-foreground">· {l.length}</span></h3>
      {l.length ? <ul className="m-0 grid list-none gap-2 p-0">{l.map((x) => fila(x, puede))}</ul> : <p className="m-0 text-sm text-muted-foreground">{vacio}</p>}</section>
  );
  return (
    <div className="grid gap-6">
      {candidatos && (
        <section className="grid gap-2 rounded-lg border border-info/25 bg-info/10 p-4" aria-label="Propuestas para recordar">
          <h3 className="m-0 flex items-center gap-2 text-sm font-bold [&>svg]:size-4"><Icono n="lightbulb" />{candidatos.length ? 'La IA propone recordar' : 'La IA no encontró preferencias nuevas en este informe'}</h3>
          {candidatos.map((c, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 rounded-lg bg-card p-2 pl-4">
              <Insignia tono="info">{TIPOS_MEMORIA_IA[c.tipo]}</Insignia><span className="min-w-40 flex-1 basis-64 text-sm">{c.texto}</span>
              <span className="flex gap-2"><Boton variante="ghost" onClick={() => setCandidatos(candidatos.filter((x) => x !== c))}>Descartar</Boton><Boton variante="soft" icono="check" disabled={ocupado} onClick={() => void aceptar(c)}>Recordar</Boton></span>
            </div>
          ))}
        </section>
      )}
      {grupo('Tuyas', m.mias, true, 'Todavía no hay preferencias tuyas. Agrégalas abajo o usa «Aprender de este informe».')}
      {grupo('De la clínica', m.clinica, m.puedeClinica, 'La clínica no tiene preferencias guardadas.')}
      <section className="grid gap-4 rounded-lg border border-border p-4" aria-label={editando ? 'Editar recuerdo' : 'Agregar recuerdo'}>
        <h3 className="m-0 text-sm font-bold">{editando ? 'Editar recuerdo' : 'Agregar recuerdo'}</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <Seleccion etiqueta="Tipo" opciones={OPC} valor={tipo} onCambiar={(v) => setTipo(v as TipoMemoriaIa)} />
          <Campo className="sm:col-span-2" etiqueta="Qué debe recordar" value={texto} maxLength={300} placeholder="Ej.: Usa cm para los órganos y mm para los nódulos" onChange={(e) => setTexto(e.target.value)} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {m.puedeClinica && !editando && <Alternar etiqueta="De quién" valor={ambito} onCambiar={(v) => setAmbito(v as AmbitoMemoriaIa)} opciones={[{ valor: 'medico', etiqueta: 'Mía' }, { valor: 'clinica', etiqueta: 'De la clínica' }]} />}
          <span className="ml-auto flex gap-2">{editando && <Boton variante="ghost" onClick={() => { setEditando(null); setTexto(''); }}>Cancelar</Boton>}
            <Boton variante="soft" icono={editando ? 'check' : 'plus'} ocupado={ocupado} disabled={texto.trim().length < 3} onClick={() => void agregar()}>{editando ? 'Guardar cambios' : 'Agregar'}</Boton></span>
        </div>
      </section>
    </div>
  );
}
