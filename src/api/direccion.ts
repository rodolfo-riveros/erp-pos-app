const DOMINIO = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;
/** Esta computadora vista desde el emulador, o un equipo de la misma red. */
const RED_LOCAL = /^(localhost|127\.0\.0\.1|10(\.\d{1,3}){3}|192\.168(\.\d{1,3}){2}|172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2})(:\d{2,5})?$/;

/**
 * "https://MiPolleria.dominio.pe/algo" → "https://mipolleria.dominio.pe/api/v1". Null si no es válida.
 *
 * La API solo se usa cifrada. La excepción es el ERP en la red local mientras se desarrolla:
 * "10.0.2.2:8000" → "http://10.0.2.2:8000/api/v1". Con el Apache de XAMPP se escribe hasta
 * "public": "10.0.2.2/erp/public". La app publicada no la acepta.
 */
export function baseDesdeDireccion(direccion: string, enDesarrollo: boolean = __DEV__): string | null {
  const texto = direccion.trim().toLowerCase();
  const sinEsquema = texto.replace(/^https?:\/\//, '');
  const host = sinEsquema.split('/')[0] ?? '';
  if (enDesarrollo && RED_LOCAL.test(host)) {
    const carpeta = /^[^/]+((?:\/[\w-]+)*\/public)(?:\/|$)/.exec(sinEsquema)?.[1] ?? '';
    return `http://${host}${carpeta}/api/v1`;
  }
  if (texto.startsWith('http://')) return null;
  return DOMINIO.test(host) ? `https://${host}/api/v1` : null;
}

const PREFIJO_QR = /^erppos:\/\/vincular\?servidor=([^&]+)$/;

/**
 * Dirección que trae el QR del ERP (Equipos). Null si es otro QR: a ese servidor se le manda la contraseña,
 * así que no se acepta cualquier dirección.
 */
export function direccionDeQr(texto: string, enDesarrollo: boolean = __DEV__): string | null {
  const servidor = PREFIJO_QR.exec(texto.trim())?.[1];
  if (!servidor) return null;
  try {
    const direccion = decodeURIComponent(servidor);
    return baseDesdeDireccion(direccion, enDesarrollo) ? direccion : null;
  } catch {
    return null;
  }
}
