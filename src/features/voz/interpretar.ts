import type { Carta, TipoAtencion } from '@/api/esquemas';
import { gruposDe, tarjetasDe, type Tarjeta } from '@/features/carta/carta';
import type { Linea } from '@/features/carrito/carrito';
import { normalizar } from '@/lib/texto';

export type LineaPropuesta = {
  productoId: string;
  varianteId: string;
  cantidad: number;
  opciones: string[];
  nota?: string;
  confianza: 'alta' | 'media';
};

export type NoEntendido = {
  texto: string;
  /** Claves de tarjeta («producto/variante»), hasta 5. */
  sugerencias: string[];
  cantidad: number;
};

export type ResultadoVoz = {
  accion: 'agregar' | 'quitar' | 'cambiar_cantidad';
  lineas: LineaPropuesta[];
  noEntendido: NoEntendido[];
  tipoAtencion: TipoAtencion | null;
};

/** Permite cambiar este intérprete por otro (por ejemplo, con IA) sin tocar las pantallas. */
export type Interprete = (texto: string, carta: Carta, carrito: readonly Linea[]) => ResultadoVoz;

const UMBRAL = 0.8;
/** Cada palabra debe parecerse por sí sola: «inca» nunca puede pasar por «coca». */
const UMBRAL_PALABRA = 0.7;
const UMBRAL_SUGERENCIA = 0.55;
const MAX_SUGERENCIAS = 5;

const NUMEROS: Record<string, number> = {
  un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
  once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, veinte: 20, docena: 12,
};
const RELLENO = new Set(
  ('de del la las el los lo le les me con a al por favor porfa quiero quisiera queremos deme dame denme da ponme ponga pon ' +
    'agrega agregar agregame agregue anade tambien ademas mas parte pieza que sea sean eso esto para mi ahi va cambia cambiar mejor').split(' '),
);

/** Raíz para que singular y plural coincidan: «porciones» y «porción», «grandes» y «grande». */
const raiz = (p: string) => (p.length > 3 && NUMEROS[p] === undefined ? p.replace(/(es|s|e)$/, '') : p);

/** Texto comparable: sin tildes, fracciones en palabras, sin artículos y en singular. */
function limpiar(texto: string): string {
  return normalizar(
    texto
      .replace(/\b1[.,]5\s*(?:litros?|lts?|l)\b|\b(?:un |1 )?litro y medio\b/gi, ' litroymedio ')
      .replace(/¼/g, ' 1/4 ')
      .replace(/½/g, ' 1/2 ')
      .replace(/⅛/g, ' 1/8 ')
      .replace(/¾/g, ' 3/4 '),
  )
    .replace(/(\d+)\s*\/\s*4/g, '$1 cuarto')
    .replace(/(\d+)\s*\/\s*8/g, '$1 octavo')
    .replace(/(\d+)\s*\/\s*2/g, '$1 medio')
    .replace(/[,.;:]+/g, ' y ')
    .replace(/[^a-z0-9ñ ]+/g, ' ')
    .replace(/\b(?:1|un) (?:litro|lt|l)\b/g, 'litro')
    .replace(/\s+/g, ' ')
    .trim();
}

function palabrasClave(texto: string): string[] {
  return limpiar(texto)
    .replace(/^1 (?=cuarto|octavo|medio)/, '')
    .split(' ')
    .filter((p) => p && p !== 'y' && !RELLENO.has(p))
    .map(raiz);
}

function parecido(a: string, b: string): number {
  if (a === b) return 1;
  let previa = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const fila = [i];
    for (let j = 1; j <= b.length; j++) {
      fila.push(Math.min(previa[j]! + 1, fila[j - 1]! + 1, previa[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    }
    previa = fila;
  }
  return 1 - previa[b.length]! / Math.max(a.length, b.length);
}

function parecidoFrase(dicho: string, frase: string): number {
  const a = dicho.split(' ');
  const b = frase.split(' ');
  return a.every((p, i) => parecido(p, b[i] ?? '') >= UMBRAL_PALABRA) ? parecido(dicho, frase) : 0;
}

type Alias = { frase: string; largo: number; tarjetas: Tarjeta[] };

/** Todas las formas de nombrar cada tarjeta, de la más larga a la más corta. */
function crearAlias(tarjetas: readonly Tarjeta[]): Alias[] {
  const mapa = new Map<string, Set<Tarjeta>>();
  const poner = (palabras: string[], t: Tarjeta) => {
    if (palabras.length === 0) return;
    const frase = palabras.join(' ');
    mapa.set(frase, (mapa.get(frase) ?? new Set()).add(t));
  };
  for (const t of tarjetas) {
    const producto = palabrasClave(t.producto.nombre);
    const tamano = palabrasClave(t.variante.nombre).filter((p) => !producto.includes(p));
    for (const nombre of [t.variante.nombre, ...t.variante.sinonimos]) poner(palabrasClave(nombre), t);
    for (const nombre of [t.producto.nombre, ...t.producto.sinonimos]) {
      poner(palabrasClave(nombre), t);
      poner([...palabrasClave(nombre), ...tamano], t);
    }
  }
  return [...mapa]
    .map(([frase, s]) => ({ frase, largo: frase.split(' ').length, tarjetas: [...s] }))
    .sort((a, b) => b.largo - a.largo || b.frase.length - a.frase.length);
}

/** Lo dicho con el nombre propio de una variante gana a lo que solo la incluye por su producto. */
function precisar(tarjetas: Tarjeta[], frase: string): Tarjeta[] {
  if (tarjetas.length < 2) return tarjetas;
  const propias = tarjetas.filter((t) =>
    [t.variante.nombre, ...t.variante.sinonimos].some((n) => palabrasClave(n).join(' ') === frase),
  );
  return propias.length > 0 ? propias : tarjetas;
}

function sugerir(texto: string, alias: readonly Alias[]): string[] {
  const puntos = new Map<string, number>();
  for (const a of alias) {
    const p = parecido(texto, a.frase);
    if (p < UMBRAL_SUGERENCIA) continue;
    for (const t of a.tarjetas) if (t.disponible) puntos.set(t.clave, Math.max(puntos.get(t.clave) ?? 0, p));
  }
  return [...puntos].sort((a, b) => b[1] - a[1]).slice(0, MAX_SUGERENCIAS).map(([clave]) => clave);
}

const claveDe = (l: { productoId: string; varianteId: string }) => `${l.productoId}/${l.varianteId}`;

export const interpretar: Interprete = (texto, carta, carrito) => {
  let frase = limpiar(texto);

  let tipoAtencion: TipoAtencion | null = null;
  if (/\bpara llevar(lo|la|selo)?\b/.test(frase)) tipoAtencion = 'llevar';
  else if (/\b(para )?(comer |consumir )?(aqui|aca)\b/.test(frase)) tipoAtencion = 'aqui';
  frase = frase.replace(/\bpara llevar(lo|la|selo)?\b|\b(para )?(comer |consumir )?(aqui|aca)\b/g, ' ');

  let accion: ResultadoVoz['accion'] = 'agregar';
  const quitar = /\b(quita|quitar|quitame|quite|saca|sacar|saque|elimina|eliminar|borra|borrar)\b/g;
  if (quitar.test(frase)) accion = 'quitar';
  else if (/\b(que sean?|cambia(r|le)? a)\b/.test(frase)) accion = 'cambiar_cantidad';
  frase = frase.replace(quitar, ' ');

  const tarjetas = tarjetasDe(carta);
  // Quitar o cambiar solo tiene sentido con lo que ya está en el pedido.
  const enCarrito = new Set(carrito.map(claveDe));
  const alias = crearAlias(accion === 'agregar' ? tarjetas : tarjetas.filter((t) => enCarrito.has(t.clave)));
  const opciones = new Map<string, string[]>();
  for (const o of carta.productos.flatMap((p) => p.grupos.flatMap((g) => g.opciones))) {
    const k = palabrasClave(o.nombre).join(' ');
    opciones.set(k, [...(opciones.get(k) ?? []), o.id]);
  }

  const palabras = frase.split(' ').filter(Boolean);
  const lineas: LineaPropuesta[] = [];
  const noEntendido: NoEntendido[] = [];
  let numero: number | null = null;
  let suelto: string[] = [];

  const cerrarSuelto = () => {
    if (suelto.length === 0) return;
    const t = suelto.join(' ');
    noEntendido.push({ texto: t, sugerencias: sugerir(suelto.map(raiz).join(' '), alias), cantidad: numero ?? 1 });
    suelto = [];
    numero = null;
  };

  const aplicarOpcion = (ids: string[]): boolean => {
    const ultima = lineas.at(-1);
    const producto = carta.productos.find((p) => p.id === ultima?.productoId);
    if (!ultima || !producto) return false;
    const grupo = gruposDe(producto, ultima.varianteId).find((g) => g.opciones.some((o) => ids.includes(o.id)));
    const id = grupo?.opciones.find((o) => ids.includes(o.id))?.id;
    if (!grupo || !id) return false;
    const yaElegida = ultima.opciones.some((x) => grupo.opciones.some((o) => o.id === x));
    if (numero !== null && accion === 'agregar') {
      const n = numero;
      numero = null;
      if (!yaElegida && n < ultima.cantidad) {
        // Queda una línea por el resto, que la siguiente parte de la frase completará.
        const resto = ultima.cantidad - n;
        lineas.splice(-1, 1, { ...ultima, cantidad: n, opciones: [...ultima.opciones, id] }, { ...ultima, cantidad: resto });
        return true;
      }
    }
    if (yaElegida) return false;
    ultima.opciones = [...ultima.opciones, id];
    return true;
  };

  let i = 0;
  while (i < palabras.length) {
    const p = palabras[i]!;

    if (p === 'y') {
      cerrarSuelto();
      i++;
      continue;
    }

    // Notas: «sin ensalada», «bien dorado», «helada».
    const nota = (() => {
      if (p === 'sin') {
        const partes = ['sin'];
        let j = i + 1;
        while (j < palabras.length && (partes.length === 1 || partes.at(-1) === 'ni' || palabras[j] === 'ni')) partes.push(palabras[j++]!);
        return partes.length > 1 ? { texto: partes.join(' '), fin: j } : null;
      }
      if ((p === 'bien' || p === 'poco' || p === 'poca') && palabras[i + 1]) return { texto: `${p} ${palabras[i + 1]}`, fin: i + 2 };
      if (/^helad[oa]s?$/.test(p)) return { texto: p, fin: i + 1 };
      return null;
    })();
    const anterior = lineas.at(-1);
    if (nota && anterior) {
      cerrarSuelto();
      anterior.nota = anterior.nota ? `${anterior.nota}, ${nota.texto}` : nota.texto;
      i = nota.fin;
      continue;
    }

    // Se compara lo que sigue, sin palabras de relleno y sin pasar de una «y».
    const ventana: { palabra: string; fin: number }[] = [];
    for (let j = i; j < palabras.length && palabras[j] !== 'y' && palabras[j] !== 'sin'; j++) {
      if (!RELLENO.has(palabras[j]!)) ventana.push({ palabra: raiz(palabras[j]!), fin: j + 1 });
    }
    const primera = ventana[0];
    if (!primera) {
      i++;
      continue;
    }

    const valor = NUMEROS[primera.palabra] ?? (/^\d{1,2}$/.test(primera.palabra) ? Number(primera.palabra) : undefined);
    if (valor !== undefined) {
      cerrarSuelto();
      numero = numero === null ? valor : numero * valor;
      i = primera.fin;
      continue;
    }

    const tramo = (n: number) => (n <= ventana.length ? ventana.slice(0, n).map((v) => v.palabra).join(' ') : null);

    let hallado: { alias: Alias; confianza: 'alta' | 'media'; fin: number } | null = null;
    const exacto = alias.find((a) => tramo(a.largo) === a.frase);
    if (exacto) hallado = { alias: exacto, confianza: 'alta', fin: ventana[exacto.largo - 1]!.fin };

    if (!hallado) {
      const ids = opciones.get(primera.palabra);
      if (ids && suelto.length === 0 && aplicarOpcion(ids)) {
        i = primera.fin;
        continue;
      }
    }

    // Una frase más larga con un error de escucha («inca cola de litro») gana a una corta exacta («inca»).
    let mejor = 0;
    for (const a of alias) {
      if (a.largo <= (exacto?.largo ?? 0)) break;
      if (mejor > 0 && hallado && a.largo < hallado.alias.largo) break;
      const t = tramo(a.largo);
      if (!t || t.length < 4) continue;
      const parecida = parecidoFrase(t, a.frase);
      if (parecida >= UMBRAL && parecida > mejor) {
        mejor = parecida;
        hallado = { alias: a, confianza: 'media', fin: ventana[a.largo - 1]!.fin };
      }
    }

    if (!hallado) {
      suelto.push(palabras[primera.fin - 1]!);
      i = primera.fin;
      continue;
    }

    cerrarSuelto();
    const candidatas = precisar(hallado.alias.tarjetas, hallado.alias.frase);
    const unica = candidatas.length === 1 ? candidatas[0]! : null;
    if (unica && (unica.disponible || accion !== 'agregar')) {
      const todas = carrito.filter((l) => claveDe(l) === unica.clave).reduce((s, l) => s + l.cantidad, 0);
      lineas.push({
        productoId: unica.producto.id,
        varianteId: unica.variante.id,
        cantidad: numero ?? (accion === 'quitar' ? todas : 1),
        opciones: [],
        confianza: hallado.confianza,
      });
    } else {
      noEntendido.push({
        texto: palabras.slice(i, hallado.fin).join(' '),
        sugerencias: candidatas.filter((t) => t.disponible).slice(0, MAX_SUGERENCIAS).map((t) => t.clave),
        cantidad: numero ?? 1,
      });
    }
    numero = null;
    i = hallado.fin;
  }
  cerrarSuelto();

  // «que sean tres», sin decir de qué: se refiere a lo último que se agregó.
  const ultima = carrito.at(-1);
  if (accion === 'cambiar_cantidad' && numero !== null && lineas.length === 0 && ultima) {
    lineas.push({
      productoId: ultima.productoId,
      varianteId: ultima.varianteId,
      cantidad: numero,
      opciones: ultima.opciones,
      confianza: 'media',
    });
  }
  return { accion, lineas, noEntendido, tipoAtencion };
};
