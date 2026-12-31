/** "https://MiPolleria.dominio.pe/algo" → "https://mipolleria.dominio.pe/api/v1". Null si no es válida. */
export function baseDesdeDireccion(direccion: string): string | null {
  const texto = direccion.trim().toLowerCase();
  if (texto.startsWith('http://')) return null; // La API solo se usa cifrada.
  const host = texto.replace(/^https:\/\//, '').split('/')[0] ?? '';
  const valido = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(host);
  return valido ? `https://${host}/api/v1` : null;
}
