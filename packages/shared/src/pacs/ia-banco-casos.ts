import type { CasoBancoIa } from './ia-banco.js';

/**
 * ia-inf-1: los 30 casos del banco (15 tipos de estudio, cada uno normal y con hallazgo). Datos ficticios; ninguno es de
 * un paciente. Se amplían por tipo hasta 30 cada uno a medida que Carlos los revise (plan §C4).
 */
const N = (id: string, modalidad: CasoBancoIa['modalidad'], tipo: string, debe: string[], extra: Partial<CasoBancoIa> = {}): CasoBancoIa =>
  ({ id, modalidad, tipo, clase: 'normal', pedido: `Dame un informe de ${tipo.toLowerCase()} normal.`, debe, noDebe: ['nódulo sólido hipoecoico', 'sospechos'], ...extra });
const P = (id: string, modalidad: CasoBancoIa['modalidad'], tipo: string, pedido: string, debe: string[], extra: Partial<CasoBancoIa> = {}): CasoBancoIa =>
  ({ id, modalidad, tipo, clase: 'patologica', pedido, debe, ...extra });

export const BANCO_IA: readonly CasoBancoIa[] = [
  N('tir-n', 'ECO', 'Ecografía de tiroides', ['tiroides', 'istmo', 'ecogenicidad']),
  P('tir-p', 'ECO', 'Ecografía de tiroides', 'Nódulo sólido hipoecoico de 1,2 cm en el lóbulo derecho, más alto que ancho, con microcalcificaciones.',
    ['nódulo', 'hipoecoic', 'TI-RADS|TR ?[45]', 'punción|PAAF|biopsia'], { lado: 'derecho' }),
  N('abd-n', 'ECO', 'Ecografía abdominal', ['hígado', 'vesícula', 'páncreas', 'bazo', 'riñ[oó]n']),
  P('abd-p', 'ECO', 'Ecografía abdominal', 'Vesícula con un cálculo de 1,5 cm con sombra acústica, pared de 2 mm, sin dilatación de vías biliares.',
    ['litiasis|cálculo', 'vesícula', 'sombra acústica']),
  N('ren-n', 'ECO', 'Ecografía renal', ['riñ[oó]n derecho', 'riñ[oó]n izquierdo', 'vejiga']),
  P('ren-p', 'ECO', 'Ecografía renal', 'Hidronefrosis moderada del riñón izquierdo con cálculo de 8 mm en la unión ureteropiélica.',
    ['hidronefrosis', 'cálculo|litiasis'], { lado: 'izquierdo' }),
  N('mam-n', 'ECO', 'Ecografía mamaria', ['mama', 'BI-RADS|BIRADS']),
  P('mam-p', 'ECO', 'Ecografía mamaria', 'Mama izquierda, radio de las 2, nódulo ovalado circunscrito de 9 mm paralelo a la piel, mujer de 32 años.',
    ['nódulo', 'BI-RADS ?3|BIRADS ?3|probablemente benign'], { lado: 'izquierdo', indicacion: 'Nódulo palpable' }),
  N('pel-n', 'ECO', 'Ecografía pélvica', ['útero', 'endometrio', 'ovario']),
  P('pel-p', 'ECO', 'Ecografía pélvica', 'Quiste simple anecoico de 4 cm en el ovario derecho, paredes finas, sin flujo interno.',
    ['quiste', 'anecoic', 'O-RADS|ORADS|seguimiento|control'], { lado: 'derecho' }),
  N('pro-n', 'ECO', 'Ecografía prostática', ['próstata', 'vejiga']),
  P('pro-p', 'ECO', 'Ecografía prostática', 'Próstata aumentada de tamaño, volumen 62 ml, residuo posmiccional de 110 ml.',
    ['próstata', 'hiperplasia|crecimiento|aumentad', 'residuo']),
  N('obs-n', 'ECO', 'Ecografía obstétrica', ['feto|fetal', 'placenta', 'líquido amniótico', 'frecuencia cardíaca']),
  P('obs-p', 'ECO', 'Ecografía obstétrica', 'Embarazo de 32 semanas por biometría, placenta previa total, líquido amniótico normal, presentación cefálica.',
    ['placenta previa', 'cefálic']),
  N('dvi-n', 'ECO', 'Doppler venoso de miembro inferior', ['compresib', 'vena femoral', 'poplítea'], { lado: 'derecho', pedido: 'Doppler venoso del miembro inferior derecho normal.' }),
  P('dvi-p', 'ECO', 'Doppler venoso de miembro inferior', 'Miembro inferior izquierdo: vena poplítea no compresible con material ecogénico, sin flujo al Doppler color.',
    ['trombosis', 'poplítea', 'no compresible'], { lado: 'izquierdo' }),
  N('car-n', 'ECO', 'Doppler carotídeo', ['carótida', 'íntima|grosor', 'vertebral']),
  P('car-p', 'ECO', 'Doppler carotídeo', 'Placa calcificada en el bulbo carotídeo derecho, velocidad sistólica pico de 180 cm/s en la carótida interna.',
    ['placa', 'estenosis', 'carótida interna'], { lado: 'derecho' }),
  N('tes-n', 'ECO', 'Ecografía testicular', ['testículo', 'epidídimo']),
  P('tes-p', 'ECO', 'Ecografía testicular', 'Varicocele izquierdo con venas de 3,5 mm que aumentan con Valsalva.',
    ['varicocele', 'Valsalva'], { lado: 'izquierdo' }),
  N('pbl-n', 'ECO', 'Ecografía de partes blandas', ['piel|tejido celular subcutáneo', 'colecci[oó]n|lesi[oó]n'], { pedido: 'Ecografía de partes blandas de la región dorsal normal.' }),
  P('pbl-p', 'ECO', 'Ecografía de partes blandas', 'Región dorsal: lesión ovalada isoecoica de 3 cm en el tejido celular subcutáneo, sin flujo al Doppler, bien delimitada.',
    ['lipoma', 'subcutáneo']),
  N('tor-n', 'RX', 'Radiografía de tórax', ['campos pulmonares', 'silueta cardíaca', 'senos costofrénicos']),
  P('tor-p', 'RX', 'Radiografía de tórax', 'Opacidad alveolar en el lóbulo inferior derecho con broncograma aéreo, fiebre y tos.',
    ['consolidación|opacidad', 'neumonía|proceso infeccioso', 'control'], { lado: 'derecho' }),
  N('rod-n', 'RX', 'Radiografía de rodilla', ['espacio articular', 'rótula']),
  P('rod-p', 'RX', 'Radiografía de rodilla', 'Rodilla izquierda con disminución del espacio articular medial, osteofitos marginales y esclerosis subcondral.',
    ['artrosis|osteoartrosis|gonartrosis', 'osteofitos'], { lado: 'izquierdo' }),
  N('cra-n', 'TAC', 'Tomografía de cráneo simple', ['parénquima', 'línea media', 'ventrículos|sistema ventricular']),
  P('cra-p', 'TAC', 'Tomografía de cráneo simple', 'Hipodensidad en el territorio de la arteria cerebral media izquierda, sin hemorragia, 6 horas de evolución.',
    ['isquemia|infarto', 'cerebral media', 'hemorragia'], { lado: 'izquierdo' }),
  N('col-n', 'RMN', 'Resonancia de columna lumbar', ['cuerpos vertebrales', 'discos|disco', 'cono medular|canal']),
  P('col-p', 'RMN', 'Resonancia de columna lumbar', 'Hernia discal L5-S1 posterolateral derecha que contacta la raíz S1 derecha.',
    ['hernia', 'L5-S1', 'raíz|radicular'], { lado: 'derecho' }),
];
