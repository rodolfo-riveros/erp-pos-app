import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';

import { desglosarIgv } from '@/lib/dinero';
import { dniValido, rucValido } from '@/lib/documentos';
import { fechaEnLima, tasaEnFecha } from '@/lib/fechas';

import {
  esquemaItemPedido,
  esquemaPagoNuevo,
  esquemaVentaNueva,
  type Caja,
  type Carta,
  type Cotizacion,
  type DocumentoImpresion,
  type ItemPedido,
  type Medio,
  type Negocio,
  type Opciones,
  type PagoNuevo,
  type Persona,
  type TipoAtencion,
  type TipoComprobante,
  type Venta,
  type VentaNueva,
} from '../esquemas';
import type { Peticion, Respuesta, Transporte } from '../transporte';
import { ACCESO_DEMO, CLIENTES_DEMO, CONFIGURACION_DEMO, EMPRESA_DEMO, PERSONAS_DEMO, crearCartaDemo } from './datos';
import { montoEnLetras } from './letras';

const INTENTOS_MAXIMOS = 5;
const TOKEN_EQUIPO = 'simulado-equipo';
const PREFIJO_PERSONA = 'simulado-persona:';

const CLAVE_GUARDADO = 'erp-pos/simulado';
const LIMITE_BOLETA_SIN_DOCUMENTO = 70_000;
/** Lo que tarda en «responder SUNAT» el simulado. */
const DEMORA_SUNAT_MS = 6_000;

type VentaGuardada = {
  venta: Venta;
  pedido: VentaNueva;
  pagos: PagoNuevo[];
  impresion: DocumentoImpresion | null;
  pagadaEn: string | null;
  turno: string;
};
type Turno = { id: string; abierta_en: string; monto_inicial_centimos: number };

/** Lo que un servidor real tendría en su base de datos: sobrevive a cerrar la app. */
type Guardado = {
  ventas: Record<string, VentaGuardada>;
  turno: Turno | null;
  numeros: Record<string, number>;
  respuestas: Record<string, Respuesta>;
};
const guardadoInicial = (): Guardado => ({ ventas: {}, turno: null, numeros: {}, respuestas: {} });

let bd: Guardado = guardadoInicial();
let lectura: Promise<void> | null = null;

function estadoInicial() {
  return {
    carta: crearCartaDemo(),
    intentosFallidos: 0,
    // Controles para pruebas y demostraciones:
    sinRed: false,
    /** El servidor procesa, pero la respuesta se pierde: el caso peligroso al cobrar. */
    perderRespuestas: 0,
    respuestaSunat: 'aceptado' as 'aceptado' | 'observado' | 'rechazado',
    frasesNoEntendidas: [] as string[],
    /** Lo que cuesta de más cada producto para llevar. */
    recargoLlevar: 0,
    locales: [] as { id: string; nombre: string }[],
    comprobantes: CONFIGURACION_DEMO.comprobantes,
    /** Lo que otro negocio pondría en App móvil. */
    negocio: {} as Partial<Negocio>,
    opciones: {} as Partial<Opciones>,
    demoraMs: 200,
    ahora: () => new Date(),
  };
}

/** Estado del servidor. Las pruebas lo modifican para simular cortes, precios nuevos, etc. */
export const simulado = estadoInicial();
export function reiniciarSimulado(): void {
  Object.assign(simulado, estadoInicial());
  bd = guardadoInicial();
  lectura = Promise.resolve();
}

const ok = (cuerpo: unknown, etag: string | null = null): Respuesta => ({ estado: 200, etag, cuerpo });
const fallo = (estado: number, codigo: string, mensaje: string, extra: object = {}): Respuesta => ({
  estado,
  etag: null,
  cuerpo: { codigo, mensaje, ...extra },
});

function etagDe(carta: Carta): string {
  let h = 0;
  for (const c of JSON.stringify(carta)) h = (h * 31 + c.charCodeAt(0)) | 0;
  return `"${h >>> 0}"`;
}

function calcular(items: ItemPedido[], atencion: TipoAtencion): Cotizacion | Respuesta {
  const lineas: Cotizacion['items'] = [];
  for (const item of items) {
    const producto = simulado.carta.productos.find((p) => p.id === item.producto_id);
    const variante = producto?.variantes.find((v) => v.id === item.variante_id);
    let unitario = (variante?.precio_centimos ?? 0) + (atencion === 'llevar' ? simulado.recargoLlevar : 0);
    if (producto && variante) {
      const grupos = producto.grupos.filter((g) => !g.variante_ids || g.variante_ids.includes(variante.id));
      const elegibles = grupos.flatMap((g) => g.opciones);
      for (const id of item.opciones) {
        const opcion = elegibles.find((o) => o.id === id);
        if (!opcion) return fallo(422, 'opcion_invalida', `Una opción de ${variante.nombre} ya no existe.`);
        unitario += opcion.recargo_centimos;
      }
      const falta = grupos.find((g) => {
        const elegidas = g.opciones.filter((o) => item.opciones.includes(o.id)).length;
        return elegidas < g.minimo || elegidas > g.maximo;
      });
      if (falta) return fallo(422, 'falta_opcion', `Falta elegir en ${variante.nombre}: ${falta.pregunta}`);
    }
    lineas.push({
      producto_id: item.producto_id,
      variante_id: item.variante_id,
      disponible: !!producto?.disponible && !!variante?.disponible,
      precio_unitario_centimos: unitario,
      importe_centimos: unitario * item.cantidad,
    });
  }
  const total = lineas.reduce((suma, l) => suma + (l.disponible ? l.importe_centimos : 0), 0);
  const tasa = tasaEnFecha(CONFIGURACION_DEMO.tasas, simulado.ahora());
  if (!tasa) return fallo(500, 'sin_tasa', 'El negocio no tiene una tasa de IGV vigente.');
  const { base, impuesto } = desglosarIgv(total, tasa.tasa_pb);
  const cotizacion: Cotizacion = {
    items: lineas,
    total_centimos: total,
    base_centimos: base,
    impuesto_centimos: impuesto,
    tasa_pb: tasa.tasa_pb,
  };
  return cotizacion;
}

const siguiente = (serie: string) => (bd.numeros[serie] = (bd.numeros[serie] ?? 0) + 1);
const SERIES: Record<TipoComprobante, string> = { boleta: 'B001', factura: 'F001', nota_venta: 'NV01' };
const TITULOS: Record<TipoComprobante, string> = {
  boleta: 'Boleta de venta electrónica',
  factura: 'Factura electrónica',
  nota_venta: 'Nota de venta',
};

function cajaActual(): Caja {
  const turno = bd.turno;
  if (!turno) return { abierta: false, turno: null };
  const pagadas = Object.values(bd.ventas).filter((v) => v.turno === turno.id && v.venta.estado === 'pagada');
  const medios = new Map<Medio, number>();
  const tipos = new Map<TipoComprobante, { cantidad: number; total_centimos: number }>();
  for (const v of pagadas) {
    for (const p of v.pagos) medios.set(p.medio, (medios.get(p.medio) ?? 0) + p.monto_centimos);
    const t = tipos.get(v.venta.comprobante.tipo) ?? { cantidad: 0, total_centimos: 0 };
    tipos.set(v.venta.comprobante.tipo, {
      cantidad: t.cantidad + 1,
      total_centimos: t.total_centimos + v.venta.total_centimos,
    });
  }
  return {
    abierta: true,
    turno: {
      ...turno,
      ventas_por_medio: [...medios].map(([medio, total_centimos]) => ({ medio, total_centimos })),
      ventas_por_comprobante: [...tipos].map(([tipo, t]) => ({ tipo, ...t })),
      efectivo_esperado_centimos: turno.monto_inicial_centimos + (medios.get('efectivo') ?? 0),
    },
  };
}

function crearVenta(d: VentaNueva): Respuesta {
  if (!bd.turno) return fallo(409, 'caja_cerrada', 'La caja está cerrada. Ábrala para cobrar.');
  const c = d.comprobante;
  if (c.tipo === 'factura' && !(c.documento_tipo === 'ruc' && rucValido(c.documento_numero ?? '') && c.nombre))
    return fallo(422, 'ruc_invalido', 'La factura necesita un RUC válido y la razón social.');
  const cotizacion = calcular(d.items, d.tipo_atencion);
  if ('estado' in cotizacion) return cotizacion;
  if (cotizacion.items.some((i) => !i.disponible))
    return fallo(409, 'no_disponible', 'Un producto del pedido ya no está disponible.');
  if (cotizacion.total_centimos !== d.total_esperado_centimos)
    return fallo(409, 'total_cambio', 'El total cambió. Revise el pedido.');
  if (c.tipo === 'boleta' && cotizacion.total_centimos > LIMITE_BOLETA_SIN_DOCUMENTO && !dniValido(c.documento_numero ?? ''))
    return fallo(422, 'falta_documento', 'Sobre S/ 700.00 la boleta necesita documento de identidad.');
  const venta: Venta = {
    id: `ven_${siguiente('venta')}`,
    estado: 'esperando_pago',
    numero_pedido: null,
    total_centimos: cotizacion.total_centimos,
    pagado_centimos: 0,
    comprobante: { tipo: c.tipo, serie_numero: null, estado: c.tipo === 'nota_venta' ? 'no_aplica' : 'pendiente' },
  };
  bd.ventas[venta.id] = { venta, pedido: d, pagos: [], impresion: null, pagadaEn: null, turno: bd.turno.id };
  return ok(venta);
}

/** Pagada, numerada y con comprobante: todo o nada, como la transacción del ERP. */
function completar(g: VentaGuardada): void {
  const { pedido, venta, pagos } = g;
  const cotizacion = calcular(pedido.items, pedido.tipo_atencion);
  if ('estado' in cotizacion) throw new Error('La venta dejó de ser válida');
  const ahora = simulado.ahora();
  const { tipo } = venta.comprobante;
  const numero = siguiente(`pedido:${fechaEnLima(ahora)}`);
  const serie = `${SERIES[tipo]}-${String(siguiente(SERIES[tipo])).padStart(8, '0')}`;
  venta.estado = 'pagada';
  venta.numero_pedido = numero;
  venta.comprobante.serie_numero = serie;
  g.pagadaEn = ahora.toISOString();
  const c = pedido.comprobante;
  const esNota = tipo === 'nota_venta';
  const carta = simulado.carta.productos;
  g.impresion = {
    venta_id: venta.id,
    numero_pedido: numero,
    negocio: EMPRESA_DEMO,
    comprobante: { tipo, titulo: TITULOS[tipo], serie_numero: serie, emitido_en: g.pagadaEn },
    cliente:
      c.documento_tipo && c.documento_numero && c.nombre
        ? { nombre: c.nombre, documento_tipo: c.documento_tipo, documento_numero: c.documento_numero, direccion: c.direccion }
        : null,
    tipo_atencion: pedido.tipo_atencion,
    nombre_cliente: pedido.nombre_cliente,
    items: pedido.items.map((i, n) => {
      const producto = carta.find((p) => p.id === i.producto_id);
      const opciones = producto?.grupos.flatMap((x) => x.opciones).filter((o) => i.opciones.includes(o.id)) ?? [];
      return {
        cantidad: i.cantidad,
        descripcion: producto?.variantes.find((v) => v.id === i.variante_id)?.nombre ?? i.producto_id,
        detalle: opciones.map((o) => o.nombre).join(', ') || null,
        nota: i.nota,
        importe_centimos: cotizacion.items[n]!.importe_centimos,
      };
    }),
    base_centimos: cotizacion.base_centimos,
    impuesto_centimos: cotizacion.impuesto_centimos,
    tasa_pb: cotizacion.tasa_pb,
    total_centimos: venta.total_centimos,
    total_en_letras: montoEnLetras(venta.total_centimos),
    pagos: pagos.map(({ medio, monto_centimos }) => ({ medio, monto_centimos })),
    vuelto_centimos: pagos.reduce((x, p) => x + (p.recibido_centimos === null ? 0 : p.recibido_centimos - p.monto_centimos), 0),
    // Marcados como simulados: no son una firma ni un QR de SUNAT.
    qr: esNota ? null : `SIMULADO|${EMPRESA_DEMO.ruc}|${serie}|${venta.total_centimos}`,
    resumen_firma: esNota ? null : 'SIMULADO',
    leyenda: esNota ? '' : `Representación impresa de la ${TITULOS[tipo].toLowerCase()}. Simulada, sin valor tributario.`,
    pdf_url: null,
    mensaje: null,
  };
}

function pagar(g: VentaGuardada, pago: PagoNuevo): Respuesta {
  if (g.venta.estado !== 'esperando_pago') return fallo(409, 'venta_cerrada', 'Esta venta ya no recibe pagos.');
  const falta = g.venta.total_centimos - g.venta.pagado_centimos;
  if (pago.monto_centimos > falta) return fallo(422, 'pago_excede', 'El pago es mayor que lo que falta.');
  if (pago.medio === 'efectivo' && (pago.recibido_centimos ?? 0) < pago.monto_centimos)
    return fallo(422, 'pago_incompleto', 'Faltan datos del pago.');
  g.pagos.push(pago);
  g.venta.pagado_centimos += pago.monto_centimos;
  if (g.venta.pagado_centimos === g.venta.total_centimos) completar(g);
  return ok(g.venta);
}

function verVenta(g: VentaGuardada): Respuesta {
  const c = g.venta.comprobante;
  if (c.estado === 'pendiente' && g.pagadaEn && simulado.ahora().getTime() - Date.parse(g.pagadaEn) > DEMORA_SUNAT_MS)
    c.estado = simulado.respuestaSunat;
  return ok(g.venta);
}

/** Valida un PIN con el mismo bloqueo para ingreso y anulaciones. */
function revisarPin(personaId: string, pin: string): Persona | Respuesta {
  const bloqueado = fallo(423, 'pin_bloqueado', 'PIN bloqueado por 5 intentos fallidos. Espere 5 minutos.');
  if (simulado.intentosFallidos >= INTENTOS_MAXIMOS) return bloqueado;
  const hallada = PERSONAS_DEMO.find((x) => x.persona.id === personaId && x.pin === pin);
  if (hallada) {
    simulado.intentosFallidos = 0;
    return hallada.persona;
  }
  simulado.intentosFallidos += 1;
  const restantes = INTENTOS_MAXIMOS - simulado.intentosFallidos;
  // 422 y no 401: el PIN está mal, pero la sesión de quien lo escribe sigue siendo válida.
  return restantes > 0 ? fallo(422, 'pin_incorrecto', 'PIN incorrecto.', { intentos_restantes: restantes }) : bloqueado;
}

const cuerpoVincular = z.object({ usuario: z.string(), clave: z.string(), nombre_equipo: z.string(), local_id: z.string().optional() });
const cuerpoPin = z.object({ persona_id: z.string(), pin: z.string().regex(/^\d{4}$/) });
const cuerpoAnular = z.object({ autoriza_id: z.string(), pin: z.string(), motivo: z.string().min(3) });
const cuerpoAbrir = z.object({ monto_inicial_centimos: z.number().int().nonnegative() });
const cuerpoCerrar = z.object({ contado_centimos: z.number().int().nonnegative() });
const cuerpoFrases = z.object({ frases: z.array(z.string()) });
const cuerpoCotizar = z.object({ tipo_atencion: z.enum(['aqui', 'llevar']), items: z.array(esquemaItemPedido).min(1) });

function atender(p: Peticion): Respuesta {
  const ruta = p.url.replace(/^https:\/\/[^/]+\/api\/v1/, '');
  const clave = `${p.metodo} ${ruta}`;
  const token = (p.cabeceras.Authorization ?? '').replace('Bearer ', '');
  const cuerpo: unknown = p.cuerpo ? JSON.parse(p.cuerpo) : null;
  const invalido = fallo(422, 'datos_invalidos', 'Los datos enviados no son válidos.');

  if (clave === 'POST /equipos/vincular') {
    const d = cuerpoVincular.safeParse(cuerpo);
    if (!d.success) return invalido;
    if (d.data.usuario !== ACCESO_DEMO.usuario || d.data.clave !== ACCESO_DEMO.clave)
      return fallo(401, 'credenciales', 'Usuario o contraseña incorrectos.');
    if (simulado.locales.length > 1 && !d.data.local_id)
      return fallo(409, 'elegir_local', 'Elija el local de este equipo.', { locales: simulado.locales });
    simulado.intentosFallidos = 0;
    const { id, nombre } = CONFIGURACION_DEMO.negocio;
    return ok({ token_equipo: TOKEN_EQUIPO, negocio: { id, nombre } });
  }

  if (clave === 'GET /equipo/personal' || clave === 'POST /sesion/pin') {
    if (token !== TOKEN_EQUIPO) return fallo(401, 'equipo_no_vinculado', 'Este equipo no está vinculado.');
    if (p.metodo === 'GET') return ok({ personas: PERSONAS_DEMO.map((x) => x.persona), negocio: { ...CONFIGURACION_DEMO.negocio, ...simulado.negocio } });
    const d = cuerpoPin.safeParse(cuerpo);
    if (!d.success) return invalido;
    const persona = revisarPin(d.data.persona_id, d.data.pin);
    return 'estado' in persona ? persona : ok({ token: PREFIJO_PERSONA + persona.id, persona });
  }

  if (!token.startsWith(PREFIJO_PERSONA)) return fallo(401, 'sin_sesion', 'Ingrese su PIN para continuar.');

  const persona = PERSONAS_DEMO.find((x) => x.persona.id === token.slice(PREFIJO_PERSONA.length))?.persona;
  if (!persona) return fallo(401, 'sin_sesion', 'Ingrese su PIN para continuar.');
  const sinPermiso = fallo(403, 'sin_permiso', 'Su usuario no puede cobrar.');

  const deVenta = /^\/ventas\/(ven_\d+)(\/[a-z]+)?$/.exec(ruta);
  if (deVenta) {
    const g = bd.ventas[deVenta[1]!];
    if (!g) return fallo(404, 'venta_no_existe', 'No se encontró la venta.');
    switch (`${p.metodo} ${deVenta[2] ?? ''}`) {
      case 'GET ':
        return verVenta(g);
      case 'GET /impresion':
        // Regla principal: sin pago confirmado no hay nada que imprimir.
        return g.impresion ? ok(g.impresion) : fallo(409, 'sin_pago', 'La venta todavía no está pagada.');
      case 'POST /pagos': {
        if (!persona.puede_cobrar) return sinPermiso;
        const d = esquemaPagoNuevo.safeParse(cuerpo);
        return d.success ? pagar(g, d.data) : invalido;
      }
      case 'POST /impresiones':
        return ok({ recibido: true });
      case 'POST /anular': {
        const d = cuerpoAnular.safeParse(cuerpo);
        if (!d.success) return fallo(422, 'falta_motivo', 'Escriba el motivo de la anulación.');
        if (g.venta.estado === 'anulada') return ok(g.venta);
        if (g.venta.estado !== 'pagada') return fallo(409, 'no_anulable', 'Esta venta no se puede anular.');
        const autoriza = revisarPin(d.data.autoriza_id, d.data.pin);
        if ('estado' in autoriza) return autoriza;
        if (autoriza.rol !== 'administrador') return fallo(403, 'sin_permiso', 'El PIN debe ser de un administrador.');
        g.venta.estado = 'anulada';
        return ok(g.venta);
      }
    }
  }

  const consulta = /^\/clientes\/consulta\?tipo=(?:dni|ruc)&numero=(\d+)$/.exec(ruta);
  if (consulta && p.metodo === 'GET') {
    const cliente = CLIENTES_DEMO.find((c) => c.numero === consulta[1]);
    return cliente ? ok(cliente) : fallo(404, 'no_encontrado', 'No se encontró ese documento.');
  }

  switch (clave) {
    case 'GET /configuracion':
      return ok({
        ...CONFIGURACION_DEMO,
        comprobantes: simulado.comprobantes,
        negocio: { ...CONFIGURACION_DEMO.negocio, ...simulado.negocio },
        opciones: { ...CONFIGURACION_DEMO.opciones, ...simulado.opciones },
      });
    case 'GET /autorizadores':
      return ok({
        personas: PERSONAS_DEMO.filter((x) => x.persona.rol === 'administrador').map(({ persona: { id, nombre } }) => ({ id, nombre })),
      });
    case 'GET /caja/actual':
      return ok(cajaActual());
    case 'POST /caja/abrir': {
      if (!persona.puede_cobrar) return sinPermiso;
      const d = cuerpoAbrir.safeParse(cuerpo);
      if (!d.success) return invalido;
      if (bd.turno) return fallo(409, 'caja_abierta', 'La caja ya está abierta.');
      bd.turno = { id: `tur_${siguiente('turno')}`, abierta_en: simulado.ahora().toISOString(), ...d.data };
      return ok(cajaActual());
    }
    case 'POST /caja/cerrar': {
      if (!persona.puede_cobrar) return sinPermiso;
      const d = cuerpoCerrar.safeParse(cuerpo);
      const esperado = cajaActual().turno?.efectivo_esperado_centimos;
      if (!d.success) return invalido;
      if (esperado === undefined) return fallo(409, 'caja_cerrada', 'La caja ya está cerrada.');
      bd.turno = null;
      const contado = d.data.contado_centimos;
      return ok({ esperado_centimos: esperado, contado_centimos: contado, diferencia_centimos: contado - esperado });
    }
    case 'POST /ventas': {
      if (!persona.puede_cobrar) return sinPermiso;
      const d = esquemaVentaNueva.safeParse(cuerpo);
      return d.success ? crearVenta(d.data) : invalido;
    }
    case 'POST /voz/no-entendido': {
      const d = cuerpoFrases.safeParse(cuerpo);
      if (!d.success) return invalido;
      simulado.frasesNoEntendidas.push(...d.data.frases);
      return ok({ recibido: true });
    }
    case 'GET /carta': {
      const etag = etagDe(simulado.carta);
      return p.cabeceras['If-None-Match'] === etag ? { estado: 304, etag, cuerpo: null } : ok(simulado.carta, etag);
    }
    case 'POST /ventas/cotizar': {
      const d = cuerpoCotizar.safeParse(cuerpo);
      if (!d.success) return invalido;
      const r = calcular(d.data.items, d.data.tipo_atencion);
      return 'estado' in r ? r : ok(r);
    }
    default:
      return fallo(404, 'no_existe', 'Esa función todavía no está disponible.');
  }
}

const copiar = <T>(dato: T): T => JSON.parse(JSON.stringify(dato)) as T;

/** Con la misma Idempotency-Key devuelve la respuesta original, sin repetir la operación. */
function atenderUnaVez(p: Peticion): Respuesta {
  const clave = p.cabeceras['Idempotency-Key'];
  if (!clave) return atender(p);
  const previa = bd.respuestas[clave];
  if (previa) return previa;
  const r = copiar(atender(p));
  if (r.estado < 400) bd.respuestas[clave] = r;
  return r;
}

async function cargarGuardado(): Promise<void> {
  try {
    const texto = await AsyncStorage.getItem(CLAVE_GUARDADO);
    if (texto) bd = { ...guardadoInicial(), ...(JSON.parse(texto) as Partial<Guardado>) };
  } catch {
    bd = guardadoInicial();
  }
}

/** Una sola lectura compartida: las consultas simultáneas al arrancar esperan la misma. */
function leerGuardado(): Promise<void> {
  return (lectura ??= cargarGuardado());
}

export const transporteSimulado: Transporte = async (peticion) => {
  if (simulado.demoraMs > 0) await new Promise((listo) => setTimeout(listo, simulado.demoraMs));
  if (simulado.sinRed) throw new TypeError('Network request failed');
  await leerGuardado();
  // Copia por JSON: la app recibe datos propios, igual que con un servidor de verdad.
  const r = copiar(atenderUnaVez(peticion));
  if (peticion.metodo === 'POST') await AsyncStorage.setItem(CLAVE_GUARDADO, JSON.stringify(bd));
  if (peticion.metodo === 'POST' && simulado.perderRespuestas > 0) {
    simulado.perderRespuestas -= 1;
    throw new TypeError('Network request failed');
  }
  return r;
};
