import { z } from 'zod';

const centimos = z.number().int().nonnegative();
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const esquemaRol = z.enum(['cajero', 'tomador', 'administrador']);

const esquemaColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/);

/** Marca con que se pinta la app. La define el negocio en el ERP, en App móvil. */
export const esquemaNegocio = z.object({
  id: z.string(),
  nombre: z.string(),
  lema: z.string().nullable(),
  logo_url: z.string().nullable(),
  portada_url: z.string().nullable(),
  color_marca: esquemaColor,
  color_acento: esquemaColor,
});

/** Qué pregunta la app en cada pedido. */
export const esquemaOpciones = z.object({
  atenciones: z.array(z.enum(['aqui', 'llevar'])).min(1),
  dictado: z.boolean(),
  pedir_nombre: z.boolean(),
  sugerir_bebidas: z.boolean(),
  /** Número de operación en tarjeta, Yape y Plin. Las copias guardadas antes de esta opción no lo traen. */
  pedir_operacion: z.boolean().default(false),
});

export const esquemaVinculacion = z.object({
  token_equipo: z.string().min(1),
  negocio: z.object({ id: z.string(), nombre: z.string() }),
});

export const esquemaPersona = z.object({
  id: z.string(),
  nombre: z.string(),
  rol: esquemaRol,
  puede_cobrar: z.boolean(),
});

export const esquemaPersonal = z.object({ personas: z.array(esquemaPersona), negocio: esquemaNegocio });

/** Quienes autorizan una anulación con su PIN. */
export const esquemaAutorizadores = z.object({ personas: z.array(z.object({ id: z.string(), nombre: z.string() })) });

export const esquemaSesion = z.object({ token: z.string().min(1), persona: esquemaPersona });

export const esquemaConfiguracion = z.object({
  negocio: esquemaNegocio,
  opciones: esquemaOpciones,
  tasas: z
    .array(z.object({ tasa_pb: z.number().int().nonnegative(), desde: fecha, hasta: fecha.nullable() }))
    .min(1),
  medios_pago: z.array(
    z.object({ medio: z.enum(['efectivo', 'tarjeta', 'yape', 'plin']), qr: z.string().nullable(), qr_url: z.string().nullable() }),
  ),
  /** El negocio puede desactivar la nota de venta desde el ERP. */
  comprobantes: z.array(z.enum(['boleta', 'factura', 'nota_venta'])).min(1),
});

const esquemaOpcion = z.object({
  id: z.string(),
  nombre: z.string(),
  /** Aclara la opción: «Pierna y encuentro». */
  descripcion: z.string().nullable().default(null),
  recargo_centimos: centimos,
  foto_url: z.string().nullable().default(null),
  ilustracion: z.string().nullable(),
});

const esquemaGrupoOpciones = z.object({
  id: z.string(),
  pregunta: z.string(),
  /** Cuántas opciones se eligen. 1 y 1 = una sola, obligatoria; 0 y 2 = hasta dos extras. El ERP manda 0 si no cambia el precio. */
  minimo: z.number().int().nonnegative(),
  maximo: z.number().int().positive(),
  /** Variantes a las que aplica; null = todas. Ej.: la presa solo se pregunta en 1/8 y 1/4. */
  variante_ids: z.array(z.string()).nullable(),
  opciones: z.array(esquemaOpcion).min(1),
});

const esquemaVariante = z.object({
  id: z.string(),
  nombre: z.string(),
  precio_centimos: centimos,
  disponible: z.boolean(),
  destacado: z.boolean(),
  /** Qué trae el plato: «Papas, ensalada y cremas». */
  descripcion: z.string().nullable().default(null),
  foto_url: z.string().nullable(),
  ilustracion: z.string().nullable(),
  sinonimos: z.array(z.string()),
});

const esquemaProducto = z.object({
  id: z.string(),
  nombre: z.string(),
  categoria_id: z.string(),
  es_bebida: z.boolean(),
  disponible: z.boolean(),
  sinonimos: z.array(z.string()),
  variantes: z.array(esquemaVariante).min(1),
  grupos: z.array(esquemaGrupoOpciones),
});

export const esquemaCarta = z.object({
  categorias: z.array(z.object({ id: z.string(), nombre: z.string() })),
  productos: z.array(esquemaProducto),
  /** Productos que la app ofrece cuando el pedido no lleva bebida. */
  sugerencia_bebidas: z.array(z.object({ producto_id: z.string(), variante_id: z.string() })),
});

export const esquemaItemPedido = z.object({
  producto_id: z.string(),
  variante_id: z.string(),
  cantidad: z.number().int().positive(),
  opciones: z.array(z.string()),
  nota: z.string().nullable(),
});

export const esquemaCotizacion = z.object({
  items: z.array(
    z.object({
      producto_id: z.string(),
      variante_id: z.string(),
      disponible: z.boolean(),
      precio_unitario_centimos: centimos,
      importe_centimos: centimos,
    }),
  ),
  total_centimos: centimos,
  base_centimos: centimos,
  impuesto_centimos: centimos,
  tasa_pb: z.number().int().nonnegative(),
});

export const esquemaTipoComprobante = z.enum(['boleta', 'factura', 'nota_venta']);
export const esquemaMedio = z.enum(['efectivo', 'tarjeta', 'yape', 'plin']);
const esquemaAtencion = z.enum(['aqui', 'llevar']);

export const esquemaCaja = z.object({
  abierta: z.boolean(),
  turno: z
    .object({
      id: z.string(),
      abierta_en: z.string(),
      monto_inicial_centimos: centimos,
      ventas_por_medio: z.array(z.object({ medio: esquemaMedio, total_centimos: centimos })),
      ventas_por_comprobante: z.array(
        z.object({ tipo: esquemaTipoComprobante, cantidad: z.number().int(), total_centimos: centimos }),
      ),
      efectivo_esperado_centimos: centimos,
    })
    .nullable(),
});

export const esquemaCierre = z.object({
  esperado_centimos: centimos,
  contado_centimos: centimos,
  /** Negativo = falta dinero; positivo = sobra. */
  diferencia_centimos: z.number().int(),
});

export const esquemaCliente = z.object({ numero: z.string(), nombre: z.string(), direccion: z.string().nullable() });

export const esquemaComprobantePedido = z.object({
  tipo: esquemaTipoComprobante,
  documento_tipo: z.enum(['dni', 'ruc']).nullable(),
  documento_numero: z.string().nullable(),
  nombre: z.string().nullable(),
  direccion: z.string().nullable(),
});

export const esquemaVentaNueva = z.object({
  tipo_atencion: esquemaAtencion,
  nombre_cliente: z.string().nullable(),
  comprobante: esquemaComprobantePedido,
  items: z.array(esquemaItemPedido).min(1),
  total_esperado_centimos: centimos,
});

export const esquemaPagoNuevo = z.object({
  medio: esquemaMedio,
  monto_centimos: centimos.positive(),
  /** Solo en efectivo: lo que entregó el cliente. */
  recibido_centimos: centimos.nullable(),
  numero_operacion: z.string().nullable(),
});

export const esquemaVenta = z.object({
  id: z.string(),
  estado: z.enum(['esperando_pago', 'pagada', 'cancelada', 'anulada']),
  /** Se asigna recién al completar el pago. */
  numero_pedido: z.number().int().nullable(),
  total_centimos: centimos,
  pagado_centimos: centimos,
  comprobante: z.object({
    tipo: esquemaTipoComprobante,
    serie_numero: z.string().nullable(),
    estado: z.enum(['no_aplica', 'pendiente', 'aceptado', 'observado', 'rechazado']),
  }),
});

export const esquemaImpresion = z.object({
  venta_id: z.string(),
  numero_pedido: z.number().int(),
  negocio: z.object({ nombre_comercial: z.string(), razon_social: z.string(), ruc: z.string(), direccion: z.string() }),
  comprobante: z.object({
    tipo: esquemaTipoComprobante,
    titulo: z.string(),
    serie_numero: z.string(),
    emitido_en: z.string(),
  }),
  cliente: z
    .object({
      nombre: z.string(),
      documento_tipo: z.enum(['dni', 'ruc']),
      documento_numero: z.string(),
      direccion: z.string().nullable(),
    })
    .nullable(),
  tipo_atencion: esquemaAtencion,
  nombre_cliente: z.string().nullable(),
  items: z.array(
    z.object({
      cantidad: z.number().int(),
      descripcion: z.string(),
      detalle: z.string().nullable(),
      nota: z.string().nullable(),
      importe_centimos: centimos,
    }),
  ),
  base_centimos: centimos,
  impuesto_centimos: centimos,
  tasa_pb: z.number().int(),
  total_centimos: centimos,
  total_en_letras: z.string(),
  pagos: z.array(z.object({ medio: esquemaMedio, monto_centimos: centimos })),
  vuelto_centimos: centimos,
  qr: z.string().nullable(),
  resumen_firma: z.string().nullable(),
  leyenda: z.string(),
  pdf_url: z.string().nullable(),
  /** Despedida que el negocio pone al final del ticket. */
  mensaje: z.string().nullable().default(null),
});

export const esquemaRecibido = z.object({ recibido: z.boolean() });

export const esquemaError = z.object({
  codigo: z.string(),
  mensaje: z.string(),
  intentos_restantes: z.number().int().optional(),
  /** Con «elegir_local»: los locales donde puede quedar el equipo. */
  locales: z.array(z.object({ id: z.string(), nombre: z.string() })).optional(),
});

export type Rol = z.infer<typeof esquemaRol>;
export type Persona = z.infer<typeof esquemaPersona>;
export type Sesion = z.infer<typeof esquemaSesion>;
export type Vinculacion = z.infer<typeof esquemaVinculacion>;
export type Negocio = z.infer<typeof esquemaNegocio>;
export type Opciones = z.infer<typeof esquemaOpciones>;
export type Configuracion = z.infer<typeof esquemaConfiguracion>;
export type Carta = z.infer<typeof esquemaCarta>;
export type Producto = z.infer<typeof esquemaProducto>;
export type Variante = z.infer<typeof esquemaVariante>;
export type GrupoOpciones = z.infer<typeof esquemaGrupoOpciones>;
export type Opcion = z.infer<typeof esquemaOpcion>;
export type ItemPedido = z.infer<typeof esquemaItemPedido>;
export type Cotizacion = z.infer<typeof esquemaCotizacion>;
export type Caja = z.infer<typeof esquemaCaja>;
export type Cierre = z.infer<typeof esquemaCierre>;
export type Cliente = z.infer<typeof esquemaCliente>;
export type TipoComprobante = z.infer<typeof esquemaTipoComprobante>;
export type Medio = z.infer<typeof esquemaMedio>;
export type ComprobantePedido = z.infer<typeof esquemaComprobantePedido>;
export type VentaNueva = z.infer<typeof esquemaVentaNueva>;
export type PagoNuevo = z.infer<typeof esquemaPagoNuevo>;
export type Venta = z.infer<typeof esquemaVenta>;
export type DocumentoImpresion = z.infer<typeof esquemaImpresion>;
export type TipoAtencion = 'aqui' | 'llevar';
