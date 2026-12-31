import type { LineaTicket } from './ticket';

/** Página de códigos 850 (ESC t 2): la tienen casi todas las ticketeras y cubre el español. */
const CP850: Record<string, number> = {
  á: 0xa0, é: 0x82, í: 0xa1, ó: 0xa2, ú: 0xa3, ü: 0x81, ñ: 0xa4,
  Á: 0xb5, É: 0x90, Í: 0xd6, Ó: 0xe0, Ú: 0xe9, Ü: 0x9a, Ñ: 0xa5,
  '¿': 0xa8, '¡': 0xad, '°': 0xf8, º: 0xa7, ª: 0xa6,
};

export function codificar(texto: string): number[] {
  const bytes: number[] = [];
  for (const c of texto.normalize('NFC')) {
    const directo = c.charCodeAt(0);
    if (directo >= 0x20 && directo < 0x7f) bytes.push(directo);
    else if (CP850[c] !== undefined) bytes.push(CP850[c]);
    else {
      // Un carácter raro pierde el adorno antes que romper la línea.
      const simple = c.normalize('NFD').charCodeAt(0);
      bytes.push(simple >= 0x20 && simple < 0x7f ? simple : 0x3f);
    }
  }
  return bytes;
}

const ESC = 0x1b;
const GS = 0x1d;

function qr(contenido: string): number[] {
  const datos = codificar(contenido);
  const n = datos.length + 3;
  return [
    ESC, 0x61, 1,
    GS, 0x28, 0x6b, 4, 0, 0x31, 0x41, 0x32, 0, // modelo 2
    GS, 0x28, 0x6b, 3, 0, 0x31, 0x43, 5, // tamaño del módulo
    GS, 0x28, 0x6b, 3, 0, 0x31, 0x45, 0x31, // corrección M
    GS, 0x28, 0x6b, n & 0xff, n >> 8, 0x31, 0x50, 0x30, ...datos,
    GS, 0x28, 0x6b, 3, 0, 0x31, 0x51, 0x30, // imprimir
    0x0a,
  ];
}

export function aEscPos(ticket: readonly LineaTicket[]): number[] {
  const b: number[] = [ESC, 0x40, ESC, 0x74, 2]; // iniciar y elegir CP850
  for (const l of ticket) {
    if (l.tipo === 'qr') {
      b.push(...qr(l.contenido));
      continue;
    }
    const e = l.escala - 1;
    b.push(ESC, 0x61, l.centro ? 1 : 0, ESC, 0x45, l.negrita ? 1 : 0, GS, 0x21, (e << 4) | e, ...codificar(l.texto), 0x0a);
  }
  b.push(GS, 0x21, 0, ESC, 0x64, 4, GS, 0x56, 1); // avanzar y corte parcial
  return b;
}
