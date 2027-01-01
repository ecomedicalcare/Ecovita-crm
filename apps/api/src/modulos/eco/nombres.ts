/**
 * eco-1 · Nombres y apellidos comunes en el país, sin tildes. Sirven para quitarlos de lo que se guarda aunque se escriban
 * en minúscula. Además se comparan las palabras con los pacientes registrados (registro.ts).
 */
export const NOMBRES_COMUNES: ReadonlySet<string> = new Set((
  'juan juana jose josefa josefina maria mary pedro pablo paola luis luisa luz carlos carla carmen ana anna anny miguel miguelina rafael rafaela francisco francisca antonio antonia manuel manuela '
  + 'ramon ramona julio julia juliana julian jesus rosa rosanna rosario altagracia mercedes milagros martha marta margarita marisol yolanda yesenia yahaira wanda wilson william victor victoria '
  + 'santiago santo santos sandra samuel ruben roberto roberta ricardo rosalia raul raquel patricia pamela oscar olga nelson nancy natalia nicole miriam mario marcos marcelo leonardo laura karina '
  + 'kelvin jorge jonathan joel jennifer javier isabel ingrid hector gustavo gregorio gloria gabriel gabriela franklin fernando felix felipe fatima esther ernesto enrique emilio emilia elizabeth '
  + 'elena eduardo edward domingo diego diana dario daniel daniela cristina cristian cristobal claudia cesar catalina brenda bienvenido beatriz angel angela andres andrea ambar alfredo alexandra '
  + 'alexander alejandro alejandra alberto adriana starlin yokasta yudelka amparo '
  + 'federico veronica monica marcia marcelino benito basilio belkis bernarda bernardo betania carolina cecilia cesarina cornelio damaris deyanira digna dionisio dominga eddy efrain elias eladio eleuterio elvira elpidio '
  + 'ercilia esteban estela eugenio eugenia eulalia evelyn fabio faustino fausto fermin fidel fiordaliza flavia florentino francheska geraldo german gilberto gisela griselda guillermo hilario hipolito humberto ignacio ines irma isidro ivelisse jacinto '
  + 'jacqueline jaime joaquin johanna josue judith katherine kenia leandro leonel leonor leticia lidia lorenzo lourdes lucia luciano lucrecia magaly maribel maritza mateo mauricio mayra melissa narciso nestor nidia noemi octavio odalis '
  + 'osvaldo pascual paulino petronila porfirio ramiro rebeca reinaldo rene rigoberto rocio rodolfo rogelio romulo rosmery ruth sabrina saul sebastian silvia silvio sofia soraya susana teodoro teofilo teresa tomas ulises valentin valeria vanessa vicente virgilio virginia viviana wendy wilfredo wilkin xiomara yadira yaniris yissel '
  + 'perez rodriguez martinez garcia gonzalez hernandez lopez sanchez ramirez rosario diaz reyes jimenez gomez fernandez de_la_cruz cruz cabrera castillo nunez pena guzman polanco peralta polanco '
  + 'vasquez vargas valdez ventura torres tejada tavarez suarez soto soriano silverio santana santos rojas rivera ortiz ortega nova mota moreno morales montero minaya mejia medina mendez mateo '
  + 'marte manzueta luna lora leon jorge heredia guerrero frias ferreras feliz familia espinal encarnacion duran disla de_jesus cuevas contreras colon collado castro carrasco burgos brito '
  + 'batista bautista baez aquino almonte alcantara acosta abreu adames').split(/\s+/));
