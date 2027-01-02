import type { Carta, Cliente, Configuracion, GrupoOpciones, Persona, Producto, Variante } from '../esquemas';

import { fotoDemo, type FotoDemo } from './fotos';

/** Datos de prueba. No son credenciales reales: solo existen dentro del servidor simulado. */
export const ACCESO_DEMO = { direccion: 'demo.erp-pos.pe', usuario: 'demo', clave: 'demo1234' };

export const PERSONAS_DEMO: { pin: string; persona: Persona }[] = [
  { pin: '1234', persona: { id: 'per_rosa', nombre: 'Rosa', rol: 'cajero', puede_cobrar: true } },
  { pin: '2468', persona: { id: 'per_luis', nombre: 'Luis', rol: 'tomador', puede_cobrar: false } },
  { pin: '9876', persona: { id: 'per_carmen', nombre: 'Carmen', rol: 'administrador', puede_cobrar: true } },
];

export const CONFIGURACION_DEMO: Configuracion = {
  negocio: {
    id: 'neg_demo',
    nombre: 'Su marca',
    lema: 'Recién salido de la brasa',
    logo_url: null,
    portada_url: fotoDemo('portada'),
    color_marca: '#A01822',
    color_acento: '#D9A441',
  },
  opciones: { atenciones: ['aqui', 'llevar'], dictado: true, pedir_nombre: false, sugerir_bebidas: false, pedir_operacion: false },
  tasas: [
    { tasa_pb: 1050, desde: '2022-09-01', hasta: '2026-12-31' },
    { tasa_pb: 1500, desde: '2027-01-01', hasta: null },
  ],
  medios_pago: [
    { medio: 'efectivo', qr: null, qr_url: null },
    { medio: 'tarjeta', qr: null, qr_url: null },
    { medio: 'yape', qr: 'SIMULADO-YAPE-NO-PAGAR', qr_url: null },
    { medio: 'plin', qr: 'SIMULADO-PLIN-NO-PAGAR', qr_url: null },
  ],
  comprobantes: ['boleta', 'factura', 'nota_venta'],
};

type Extra = Partial<Pick<Variante, 'descripcion' | 'destacado' | 'sinonimos' | 'ilustracion'>>;

function variante(id: string, nombre: string, precio: number, foto: FotoDemo, extra: Extra = {}): Variante {
  return {
    id,
    nombre,
    precio_centimos: precio,
    disponible: true,
    destacado: false,
    descripcion: null,
    foto_url: fotoDemo(foto),
    ilustracion: null,
    sinonimos: [],
    ...extra,
  };
}

function producto(id: string, nombre: string, categoria: string, variantes: Variante[], extra: Partial<Producto> = {}): Producto {
  return {
    id,
    nombre,
    categoria_id: categoria,
    es_bebida: categoria === 'cat_bebidas',
    disponible: true,
    sinonimos: [],
    variantes,
    grupos: [],
    ...extra,
  };
}

function opcion(id: string, nombre: string, foto: FotoDemo, descripcion: string | null = null) {
  return { id, nombre, descripcion, recargo_centimos: 0, foto_url: fotoDemo(foto), ilustracion: null };
}

/** El 1/4 se corta en dos partes. Con mínimo 0, como en el ERP: no se pregunta, pero se puede dictar. */
const parte = (variantes: string[]): GrupoOpciones => ({
  id: 'grp_parte',
  pregunta: '¿Qué parte?',
  minimo: 0,
  maximo: 1,
  variante_ids: variantes,
  opciones: [
    opcion('opc_pierna', 'Parte pierna', 'parte_pierna', 'Pierna y encuentro'),
    opcion('opc_pecho', 'Parte pecho', 'parte_pecho', 'Pecho y ala'),
  ],
});

/** El 1/8 es una sola presa. */
const presa = (variantes: string[]): GrupoOpciones => ({
  id: 'grp_presa',
  pregunta: '¿Qué presa?',
  minimo: 0,
  maximo: 1,
  variante_ids: variantes,
  opciones: [
    opcion('opc_presa_pierna', 'Pierna', 'pierna'),
    opcion('opc_presa_encuentro', 'Encuentro', 'encuentro'),
    opcion('opc_presa_pecho', 'Pecho', 'pecho'),
    opcion('opc_presa_ala', 'Ala', 'ala'),
  ],
});

const GUARNICION = 'Papas, ensalada y cremas';

/**
 * Carta de muestra de una pollería peruana. Los precios son de prueba.
 * Se crea de nuevo en cada reinicio, para que las pruebas puedan cambiar precios sin afectarse entre sí.
 */
export function crearCartaDemo(): Carta {
  return {
    categorias: [
      { id: 'cat_pollo', nombre: 'Pollo a la brasa' },
      { id: 'cat_combos', nombre: 'Combos' },
      { id: 'cat_chaufa', nombre: 'Mostritos y chaufa' },
      { id: 'cat_parrilla', nombre: 'Parrilla y alitas' },
      { id: 'cat_extras', nombre: 'Guarniciones' },
      { id: 'cat_bebidas', nombre: 'Bebidas' },
    ],
    productos: [
      producto(
        'prd_pollo',
        'Pollo a la brasa',
        'cat_pollo',
        [
          variante('var_entero', 'Pollo entero con papas', 7800, 'entero', {
            destacado: true,
            descripcion: 'Papas familiares, ensalada y cremas. Para 4',
            sinonimos: ['pollo entero', 'entero'],
          }),
          variante('var_cuarto', '1/4 de pollo con papas', 2500, 'parte_pecho', {
            descripcion: GUARNICION,
            sinonimos: ['cuarto de pollo', 'cuarto'],
          }),
          variante('var_medio', '1/2 pollo con papas', 4200, 'medio', {
            descripcion: GUARNICION,
            sinonimos: ['medio pollo', 'medio'],
          }),
          variante('var_octavo', '1/8 de pollo con papas', 1500, 'encuentro', {
            descripcion: GUARNICION,
            sinonimos: ['octavo de pollo', 'octavo'],
          }),
        ],
        { sinonimos: ['pollo', 'brasa'], grupos: [parte(['var_cuarto']), presa(['var_octavo'])] },
      ),
      // Los combos ya traen bebida: marcarlos así evita ofrecer otra.
      producto(
        'prd_combo',
        'Combo',
        'cat_combos',
        [
          variante('var_combo_familiar', 'Combo familiar', 9200, 'combo_familiar', {
            descripcion: 'Pollo entero, papas, ensalada y gaseosa 1.5 L',
          }),
          variante('var_combo_duo', 'Combo dúo', 5200, 'brasa_papas', {
            descripcion: '1/2 pollo, papas, ensalada y 2 gaseosas personales',
          }),
          variante('var_combo_personal', 'Combo personal', 2900, 'cuarto', {
            descripcion: '1/4 de pollo, papas y chicha personal',
          }),
        ],
        { es_bebida: true, grupos: [parte(['var_combo_personal'])] },
      ),
      producto(
        'prd_mostrito',
        'Mostrito',
        'cat_chaufa',
        [
          variante('var_mostrito', 'Mostrito', 2000, 'chaufa_especial', {
            descripcion: '1/8 de pollo, arroz chaufa y papas',
            sinonimos: ['mostrito'],
          }),
          variante('var_mostro', 'Mostro', 3000, 'chaufa_especial', {
            descripcion: '1/4 de pollo, arroz chaufa y papas',
            sinonimos: ['mostro'],
          }),
        ],
        { grupos: [presa(['var_mostrito']), parte(['var_mostro'])] },
      ),
      producto('prd_chaufa', 'Arroz chaufa', 'cat_chaufa', [
        variante('var_chaufa', 'Arroz chaufa de pollo', 1800, 'chaufa', { sinonimos: ['chaufa', 'chaufa de pollo'] }),
      ]),
      producto('prd_anticuchos', 'Anticuchos', 'cat_parrilla', [
        variante('var_anticuchos', 'Anticuchos', 2200, 'anticuchos', {
          descripcion: '2 palitos de corazón, choclo y ají',
          sinonimos: ['anticucho', 'porción de anticuchos'],
        }),
      ]),
      producto('prd_alitas', 'Alitas', 'cat_parrilla', [
        variante('var_alitas', 'Alitas BBQ', 2400, 'alitas', {
          descripcion: '6 unidades con papas',
          sinonimos: ['alitas', 'porción de alitas'],
        }),
      ]),
      producto('prd_salchipapa', 'Salchipapa', 'cat_extras', [
        variante('var_salchipapa', 'Salchipapa', 1400, 'salchipapa', { descripcion: 'Papas, salchicha y cremas' }),
      ]),
      producto('prd_papas', 'Papas fritas', 'cat_extras', [
        variante('var_papas', 'Porción de papas', 1000, 'papas', {
          sinonimos: ['papas', 'papas fritas', 'papitas', 'porción'],
        }),
        variante('var_papas_familiar', 'Papas familiares', 1800, 'papas_familiar', { descripcion: 'Para 4 personas' }),
      ]),
      producto(
        'prd_ensalada',
        'Ensalada fresca',
        'cat_extras',
        [variante('var_ensalada', 'Ensalada fresca', 800, 'ensalada', { descripcion: 'Lechuga, tomate y pepino' })],
        { disponible: false, sinonimos: ['ensaladita'] },
      ),
      producto(
        'prd_inca',
        'Inca Kola',
        'cat_bebidas',
        [
          variante('var_inca_personal', 'Inca Kola personal', 400, 'inca_personal'),
          variante('var_inca_litro', 'Inca Kola 1 litro', 900, 'inca_litro'),
          variante('var_inca_familiar', 'Inca Kola 1.5 litros', 1200, 'inca_grande'),
        ],
        { sinonimos: ['inca', 'gaseosa', 'gaseosa amarilla'] },
      ),
      producto(
        'prd_coca',
        'Coca-Cola',
        'cat_bebidas',
        [
          variante('var_coca_personal', 'Coca-Cola personal', 400, 'coca_personal'),
          variante('var_coca_litro', 'Coca-Cola 1 litro', 900, 'coca_litro'),
        ],
        { sinonimos: ['coca', 'gaseosa', 'gaseosa negra'] },
      ),
      producto(
        'prd_chicha',
        'Chicha morada',
        'cat_bebidas',
        [
          variante('var_chicha_personal', 'Chicha morada personal', 500, 'chicha'),
          variante('var_chicha_litro', 'Chicha morada 1 litro', 1200, 'chicha_jarra'),
        ],
        { sinonimos: ['chicha'] },
      ),
      producto(
        'prd_maracuya',
        'Maracuyá',
        'cat_bebidas',
        [variante('var_maracuya', 'Maracuyá personal', 600, 'maracuya')],
        { sinonimos: ['jugo de maracuyá', 'refresco de maracuyá'] },
      ),
      producto(
        'prd_cusquena',
        'Cerveza Cusqueña',
        'cat_bebidas',
        [variante('var_cusquena', 'Cerveza Cusqueña', 1000, 'cusquena', { descripcion: 'Solo mayores de 18 años' })],
        { sinonimos: ['cerveza', 'cusqueña', 'chela'] },
      ),
    ],
    sugerencia_bebidas: [
      { producto_id: 'prd_inca', variante_id: 'var_inca_litro' },
      { producto_id: 'prd_chicha', variante_id: 'var_chicha_litro' },
      { producto_id: 'prd_coca', variante_id: 'var_coca_litro' },
    ],
  };
}

export const EMPRESA_DEMO = {
  nombre_comercial: 'Su marca',
  razon_social: 'Empresa de Prueba S.A.C.',
  ruc: '20123456786',
  direccion: 'Av. de Prueba 123, Cusco',
};

export const CLIENTES_DEMO: Cliente[] = [
  { numero: '20600000005', nombre: 'Cliente Simulado S.A.C.', direccion: 'Calle Simulada 456, Cusco' },
  { numero: '12345678', nombre: 'Prueba Simulada Ana', direccion: null },
];
