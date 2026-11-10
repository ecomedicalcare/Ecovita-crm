import { useAuth } from '@/auth/AuthContext';

export function PaginaInicio() {
  const { usuario } = useAuth();
  return (
    <section>
      <h1 className="text-2xl font-bold">Hola, {usuario?.nombreCompleto}</h1>
      <p className="mt-2 text-texto-suave">
        Esta es la plataforma nueva. Los módulos aparecen en el menú a medida que se migran desde el CRM PHP.
      </p>
    </section>
  );
}
