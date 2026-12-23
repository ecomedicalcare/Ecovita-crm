/**
 * Carlos (23-dic-2026): cada vaso con su sigla en el dibujo del mapa y en la tabla. Son las siglas en español de los
 * informes de eco-Doppler vascular (A = arteria, V = vena; VSM safena mayor, VSMe safena menor, USF/USP uniones
 * safenofemoral y safenopoplítea). Los tramos de un mismo vaso comparten sigla: el dibujo ya dice dónde está.
 */
export const SIGLA_MAPA: Readonly<Record<string, string>> = {
  // miembros inferiores · venoso
  'mi-vfc': 'VFC', 'mi-vfp': 'VFP', 'mi-vf': 'VF', 'mi-vpop': 'VPOP', 'mi-vtp': 'VTP', 'mi-vper': 'VPER', 'mi-vgem': 'VGEM', 'mi-vsol': 'VSOL',
  'mi-usf': 'USF', 'mi-vsm1': 'VSM', 'mi-vsm2': 'VSM', 'mi-vsm3': 'VSM', 'mi-vsm4': 'VSM', 'mi-vsaa': 'VSAA', 'mi-usp': 'USP', 'mi-vsme': 'VSMe', 'mi-perf': 'PERF',
  // miembros inferiores · arterial
  'mi-aie': 'AIE', 'mi-afc': 'AFC', 'mi-afp': 'AFP', 'mi-afs1': 'AFS', 'mi-afs2': 'AFS', 'mi-afs3': 'AFS', 'mi-apop': 'APOP', 'mi-ttp': 'TTP',
  'mi-ata': 'ATA', 'mi-atp': 'ATP', 'mi-aper': 'APER', 'mi-aped': 'APED',
  // cuello
  'cu-acc': 'ACC', 'cu-bul': 'BC', 'cu-aci': 'ACI', 'cu-ace': 'ACE', 'cu-ver': 'AV', 'cu-asub': 'ASC', 'cu-vyi': 'VYI', 'cu-vsub': 'VSC',
  // miembros superiores
  'ms-vsub': 'VSC', 'ms-vax': 'VAX', 'ms-vbr': 'VBR', 'ms-vra': 'VRAD', 'ms-vcu': 'VCUB', 'ms-vce1': 'VCEF', 'ms-vce2': 'VCEF', 'ms-vba1': 'VBAS',
  'ms-vba2': 'VBAS', 'ms-vmc': 'VMC', 'ms-asub': 'ASC', 'ms-aax': 'AAX', 'ms-abr': 'ABR', 'ms-ara': 'ARAD', 'ms-acu': 'ACUB',
  // abdomen
  'ab-ao1': 'AO', 'ab-ao2': 'AO', 'ab-ao3': 'AO', 'ab-tc': 'TC', 'ab-ams': 'AMS', 'ab-are': 'AR', 'ab-aic': 'AIC', 'ab-aii': 'AII', 'ab-aie': 'AIE',
  'ab-vp': 'VP', 'ab-ves': 'VE', 'ab-vhd': 'VHD', 'ab-vhm': 'VHM', 'ab-vhi': 'VHI', 'ab-vci': 'VCI', 'ab-vre': 'VR', 'ab-vgo': 'VG', 'ab-vii': 'VII',
};

export const siglaMapa = (k: string): string => SIGLA_MAPA[k] ?? '';

/** Venas superficiales, las únicas que pueden marcarse con trayecto tortuoso (várices). */
export const esSuperficial = (etapa: string) => etapa.endsWith('-vs');
