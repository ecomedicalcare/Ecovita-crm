import type { OpcionesMedicos } from '@ecovita/shared';
import { Boton, Icono, Pagina, Tarjeta } from '@/kit';
import { CajaIcono } from '@/components/ecognia/Insignias';

/** «Crea tu perfil de médico»: para quien no tiene perfil ni puede ver el directorio. */
const LISTA: [string, string][] = [['calendar-heart', 'Tus citas de hoy, listas para atender'], ['git-commit-vertical', 'La línea de tiempo de cada paciente'], ['signature', 'Firma y sello en certificados y recetas']];

export function SinPerfil({ op, crear }: { op: OpcionesMedicos; crear: () => void }) {
  return (
    <Pagina>
      <Tarjeta clase="mx-auto my-8 w-full max-w-xl items-center text-center">
        <CajaIcono icono="stethoscope" tamano="lg" />
        <h1 className="m-0 text-2xl font-semibold">Crea tu perfil de médico</h1>
        <p className="m-0 text-muted-foreground">Con tu perfil verás tus citas del día, los pacientes que has atendido con la evolución de cada consulta, tus borradores y controles pendientes, y podrás registrar tu firma y sello para los documentos.</p>
        <ul className="m-0 grid list-none gap-2 p-0 text-left">
          {LISTA.map(([i, t]) => <li key={i} className="flex items-center gap-2 [&>svg]:text-muted-foreground"><Icono n={i} /> {t}</li>)}
        </ul>
        {op.autoperfil ? (
          <>
            <Boton variante="primary" tamano="lg" icono="user-round-plus" onClick={crear}>Crear mi perfil</Boton>
            <p className="m-0 text-xs text-muted-foreground">Queda vinculado a tu usuario. Podrás atender y firmar cuando alguien del centro lo active.</p>
          </>
        ) : (
          <p className="m-0 flex items-center gap-2 text-xs text-muted-foreground"><Icono n="shield-check" /> En este centro los perfiles de médico los crea el superadministrador. Pídele que vincule tu perfil a tu usuario.</p>
        )}
      </Tarjeta>
    </Pagina>
  );
}
