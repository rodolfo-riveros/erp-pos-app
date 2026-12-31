import { trazoQr } from '@/lib/qr';

import { COLUMNAS, type LineaTicket } from './ticket';

/** Ancho del papel de 80 mm, en puntos de 1/72 de pulgada. */
const ANCHO = 227;
/** Letra monoespaciada: cada carácter mide 0.6 de alto. Así las 48 columnas ocupan el 90% del ancho. */
const LETRA = 90 / (COLUMNAS[80] * 0.602);
const INTERLINEA = 1.35;
const QR = 46;
const MARGEN = 6;

const escapar = (texto: string) => texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * El ticket como una sola página del ancho del papel y del largo justo, para guardarlo en PDF.
 * Las medidas van en vw porque Android y iPhone no usan el mismo tamaño de píxel al crear el PDF.
 */
export function paginaTicket(ticket: LineaTicket[], anulada: boolean): { html: string; width: number; height: number } {
  const lineas: LineaTicket[] = anulada
    ? [{ tipo: 'texto', texto: 'VENTA ANULADA', centro: true, negrita: true, escala: 2 }, ...ticket]
    : ticket;
  let alto = MARGEN * 2;
  const cuerpo = lineas
    .map((l) => {
      if (l.tipo === 'qr') {
        alto += QR;
        const { lado, trazo } = trazoQr(l.contenido);
        return `<svg viewBox="0 0 ${lado} ${lado}"><path d="${trazo}"/></svg>`;
      }
      alto += LETRA * l.escala * INTERLINEA;
      const estilo = `font-size:${(LETRA * l.escala).toFixed(3)}vw;text-align:${l.centro ? 'center' : 'left'};font-weight:${l.negrita ? 700 : 400}`;
      return `<p style="${estilo}">${escapar(l.texto) || '&nbsp;'}</p>`;
    })
    .join('');
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>
@page{margin:0}
*{margin:0;padding:0;box-sizing:border-box}
body{padding:${MARGEN}vw 5vw 0;background:#fff;color:#000;font-family:Menlo,"Droid Sans Mono","Courier New",monospace}
p{white-space:pre;line-height:${INTERLINEA}}
svg{display:block;width:${QR}vw;height:${QR}vw;margin:0 auto}
</style></head><body>${cuerpo}</body></html>`;
  // Un poco de más: si faltara un punto, saldría una segunda hoja en blanco.
  return { html, width: ANCHO, height: Math.ceil((alto * ANCHO) / 100) + 6 };
}
