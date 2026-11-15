/** Sugerencias de los campos (datalists de historia-clinica.php). Se ponen una vez en la página. */
export const LISTAS: Record<string, string[]> = {
  hcArsList: ['ARS Humano', 'ARS Universal', 'ARS Palic', 'ARS Mapfre Salud', 'ARS Monumental', 'ARS Renacer', 'ARS Futuro', 'ARS Reservas', 'ARS Semma', 'SENASA', 'Privado (sin seguro)'],
  hcParList: ['Madre', 'Padre', 'Esposo(a)', 'Hijo(a)', 'Hermano(a)', 'Abuelo(a)', 'Tío(a)', 'Amigo(a)', 'Tutor legal'],
  hcTeList: ['Horas', '1 día', '3 días', '1 semana', '2 semanas', '1 mes', '3 meses', '6 meses', '1 año', 'Años'],
  hcFrecList: ['cada 4 horas', 'cada 6 horas', 'cada 8 horas', 'cada 12 horas', 'cada 24 horas', 'en ayunas', 'cada noche', 'con las comidas', 'según necesidad', 'dosis única'],
  hcDurList: ['3 días', '5 días', '7 días', '10 días', '14 días', '1 mes', '3 meses', 'Indefinido'],
  hcVacList: ['Influenza estacional', 'COVID-19', 'Tétanos (Td)', 'Tdap', 'Hepatitis B', 'Hepatitis A', 'Neumococo 13', 'Neumococo 23', 'VPH', 'Fiebre amarilla',
    'Sarampión-Rubéola-Paperas (SRP)', 'Varicela', 'BCG', 'Rotavirus', 'Pentavalente', 'Polio (IPV/OPV)'],
};
export function Datalists() {
  return <>{Object.entries(LISTAS).map(([id, ls]) => <datalist key={id} id={id}>{ls.map((o) => <option key={o} value={o} />)}</datalist>)}</>;
}
