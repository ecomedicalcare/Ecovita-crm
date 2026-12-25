import { useEffect, useState } from 'react';
import type { CandidatoMemoriaIa, GuiaIa, ListaMemoriaIa, TextosInforme, UsoIaPacs } from '@ecovita/shared';
import { Alternar, Boton, Modal, toast } from '@/kit';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { ListaMemoria } from './ListaMemoria';
import { BibliotecaIa } from './BibliotecaIa';

/**
 * ia-inf-3 (plan-informe-pacs §C2): lo que la IA sabe antes de responder. «Lo que recuerdo» (preferencias tuyas y de la
 * clínica, editables) y «Biblioteca» (guías curadas, plantillas y frases). «Aprender de este informe» gasta una consulta.
 */
interface P { abierto: boolean; onCerrar: () => void; estudioId: number; textos: () => TextosInforme; ponerUso: (u: UsoIaPacs) => void; listo: boolean }
type Bib = { guias: GuiaIa[]; plantillas: number; frases: number };

export function MemoriaIa({ abierto, onCerrar, estudioId, textos, ponerUso, listo }: P) {
  const [vista, setVista] = useState('memoria'), [m, setM] = useState<ListaMemoriaIa | null>(null), [bib, setBib] = useState<Bib | null>(null);
  const [candidatos, setCandidatos] = useState<CandidatoMemoriaIa[] | null>(null), [aprendiendo, setAprendiendo] = useState(false);
  useEffect(() => {
    if (!abierto) return;
    void api<ListaMemoriaIa>('/api/pacs/ia_memoria', { cache: 'no-store' }).then(setM).catch((e: Error) => toast('error', e.message));
    void api<Bib>('/api/pacs/ia_biblioteca').then(setBib).catch(() => null);
  }, [abierto]);
  const aprender = async () => {
    setAprendiendo(true); setVista('memoria');
    try { const r = await api<{ candidatos: CandidatoMemoriaIa[]; uso: UsoIaPacs }>('/api/pacs/ia_aprender', { method: 'POST', body: JSON.stringify({ estudio_id: estudioId, contexto: textos() }) }); ponerUso(r.uso); setCandidatos(r.candidatos); }
    catch (e) { toast('error', (e as Error).message); } finally { setAprendiendo(false); }
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Lo que sabe la IA" subtitulo="Lo que usa en cada pedido, antes de responder" icono="brain" tamano="lg"
      pie={<><Boton variante="ghost" icono="lightbulb" ocupado={aprendiendo} disabled={!listo} onClick={() => void aprender()} title="La IA propone preferencias que ve en este informe; tú eliges cuáles recordar">Aprender de este informe</Boton>
        <Boton variante="primary" onClick={onCerrar}>Listo</Boton></>}>
      <div className="grid gap-6">
        <Alternar etiqueta="Qué ver" valor={vista} onCambiar={setVista} className="justify-self-start" opciones={[{ valor: 'memoria', etiqueta: 'Lo que recuerdo', icono: 'brain' }, { valor: 'biblioteca', etiqueta: 'Biblioteca', icono: 'library' }]} />
        {vista === 'memoria'
          ? (m ? <ListaMemoria m={m} setM={setM} candidatos={candidatos} setCandidatos={setCandidatos} /> : <Skeleton className="h-40 w-full" />)
          : (bib ? <BibliotecaIa {...bib} /> : <Skeleton className="h-40 w-full" />)}
      </div>
    </Modal>
  );
}
