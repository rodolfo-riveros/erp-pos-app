/**
 * Fotos de muestra de la carta simulada (licencias en assets/fotos/CREDITOS.md).
 * Con el ERP real, `foto_url` es la dirección web de la foto del negocio y esto no se usa.
 */
const FOTOS_DEMO = {
  ala: require('../../../assets/fotos/ala.jpg') as number,
  alitas: require('../../../assets/fotos/alitas.jpg') as number,
  anticuchos: require('../../../assets/fotos/anticuchos.jpg') as number,
  brasa_papas: require('../../../assets/fotos/brasa_papas.jpg') as number,
  chaufa: require('../../../assets/fotos/chaufa.jpg') as number,
  chaufa_especial: require('../../../assets/fotos/chaufa_especial.jpg') as number,
  chicha: require('../../../assets/fotos/chicha.jpg') as number,
  chicha_jarra: require('../../../assets/fotos/chicha_jarra.jpg') as number,
  coca_litro: require('../../../assets/fotos/coca_litro.jpg') as number,
  coca_personal: require('../../../assets/fotos/coca_personal.jpg') as number,
  combo_familiar: require('../../../assets/fotos/combo_familiar.jpg') as number,
  cuarto: require('../../../assets/fotos/cuarto.jpg') as number,
  cusquena: require('../../../assets/fotos/cusquena.jpg') as number,
  encuentro: require('../../../assets/fotos/encuentro.jpg') as number,
  ensalada: require('../../../assets/fotos/ensalada.jpg') as number,
  entero: require('../../../assets/fotos/entero.jpg') as number,
  inca_grande: require('../../../assets/fotos/inca_grande.jpg') as number,
  inca_litro: require('../../../assets/fotos/inca_litro.jpg') as number,
  inca_personal: require('../../../assets/fotos/inca_personal.jpg') as number,
  maracuya: require('../../../assets/fotos/maracuya.jpg') as number,
  medio: require('../../../assets/fotos/medio.jpg') as number,
  papas: require('../../../assets/fotos/papas.jpg') as number,
  papas_familiar: require('../../../assets/fotos/papas_familiar.jpg') as number,
  parte_pecho: require('../../../assets/fotos/parte_pecho.jpg') as number,
  parte_pierna: require('../../../assets/fotos/parte_pierna.jpg') as number,
  pecho: require('../../../assets/fotos/pecho.jpg') as number,
  pierna: require('../../../assets/fotos/pierna.jpg') as number,
  portada: require('../../../assets/fotos/portada.jpg') as number,
  salchipapa: require('../../../assets/fotos/salchipapa.jpg') as number,
} as const;

export type FotoDemo = keyof typeof FOTOS_DEMO;
const PREFIJO = 'demo:';

export const fotoDemo = (nombre: FotoDemo): string => PREFIJO + nombre;

/** Lo que entiende expo-image: la foto incluida en la app o la dirección web del ERP. */
export function origenFoto(url: string): number | string {
  return url.startsWith(PREFIJO) ? FOTOS_DEMO[url.slice(PREFIJO.length) as FotoDemo] : url;
}
