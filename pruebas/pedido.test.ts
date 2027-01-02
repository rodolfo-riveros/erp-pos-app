import { CONFIGURACION_DEMO, crearCartaDemo } from '@/api/simulado/datos';
import {
  agregarLinea,
  aItems,
  aplicarDiferencias,
  cambiarCantidad,
  cambiarNota,
  compararCotizacion,
  contarUnidades,
  crearLinea,
  totalProvisional,
  type Linea,
} from '@/features/carrito/carrito';
import { PEDIDO_VACIO, atencionDe, type Pedido } from '@/features/carrito/usePedido';
import { buscarTarjeta, filtrarTarjetas, gruposPorPreguntar, tarjetasDe } from '@/features/carta/carta';
import { siguientePregunta } from '@/features/preguntas/preguntas';

const carta = crearCartaDemo();
const opciones = { ...CONFIGURACION_DEMO.opciones, pedir_nombre: true, sugerir_bebidas: true };
const tarjeta = (p: string, v: string) => buscarTarjeta(carta, p, v)!;
const cuarto = (opcion = 'opc_pierna') => crearLinea(tarjeta('prd_pollo', 'var_cuarto'), [opcion]);
const papas = () => crearLinea(tarjeta('prd_papas', 'var_papas'), []);
const inca = () => crearLinea(tarjeta('prd_inca', 'var_inca_litro'), []);
const armar = (...l: Linea[]) => l.reduce<Linea[]>(agregarLinea, []);

describe('carrito', () => {
  test('junta lo igual y separa por opción', () => {
    const l = armar(cuarto(), cuarto(), cuarto('opc_pecho'));
    expect(l.map((x) => [x.detalle, x.cantidad])).toEqual([['Parte pierna', 2], ['Parte pecho', 1]]);
    expect(totalProvisional(l)).toBe(7500);
    expect(contarUnidades(l)).toBe(3);
  });

  test('la nota separa la línea y, al borrarla, vuelve a juntarse', () => {
    let l = armar(cuarto());
    l = cambiarNota(l, l[0]!.clave, '  sin ensalada ');
    l = agregarLinea(l, cuarto());
    expect(l.map((x) => x.nota)).toEqual(['sin ensalada', null]);
    l = cambiarNota(l, l[0]!.clave, '');
    expect(l).toHaveLength(1);
    expect(l[0]!.cantidad).toBe(2);
  });

  test('bajar a cero quita la línea y hay un tope de 99', () => {
    const l = armar(papas());
    expect(cambiarCantidad(l, l[0]!.clave, 0)).toEqual([]);
    expect(cambiarCantidad(l, l[0]!.clave, 500)[0]!.cantidad).toBe(99);
  });

  test('avisa si cambió el precio o se agotó, y aplica lo aceptado', () => {
    const l = armar(cuarto(), papas(), inca());
    const item = (i: number, precio: number, disponible = true) => ({
      ...aItems(l)[i]!,
      disponible,
      precio_unitario_centimos: precio,
      importe_centimos: precio,
    });
    const d = compararCotizacion(l, {
      items: [item(0, 2700), item(1, 1000, false), item(2, 900)],
      total_centimos: 3600,
      base_centimos: 0,
      impuesto_centimos: 0,
      tasa_pb: 1050,
    });
    expect(d.cambios.map((c) => c.precioNuevo)).toEqual([2700]);
    expect(d.agotados.map((x) => x.nombre)).toEqual(['Porción de papas']);
    expect(totalProvisional(aplicarDiferencias(l, d))).toBe(3600);
  });
});

describe('buscador', () => {
  const nombres = (texto: string) => filtrarTarjetas(tarjetasDe(carta), texto, 'cat_pollo').map((t) => t.variante.nombre);
  test('ignora tildes y mayúsculas, y busca en toda la carta', () => {
    expect(nombres('PORCION')).toEqual(['Porción de papas']);
  });
  test('usa los sinónimos del ERP y varias palabras', () => {
    expect(nombres('gaseosa litro')).toEqual(['Inca Kola 1 litro', 'Inca Kola 1.5 litros', 'Coca-Cola 1 litro']);
    expect(nombres('lomo saltado')).toEqual([]);
  });
  test('sin texto filtra por categoría', () => expect(nombres('  ')).toHaveLength(4));
});

describe('preguntas', () => {
  const pedido = (p: Partial<Pedido>): Pedido => ({ ...PEDIDO_VACIO, ...p });

  test('orden: opción obligatoria, sugerencia, nombre y resumen', () => {
    const exige = crearCartaDemo();
    exige.productos[0]!.grupos[0]!.minimo = 1;
    const sinPresa = crearLinea(tarjeta('prd_pollo', 'var_cuarto'), []);
    expect(siguientePregunta(pedido({ lineas: [sinPresa] }), exige, opciones)?.tipo).toBe('opcion');
    const base = { lineas: [cuarto()] };
    expect(siguientePregunta(pedido(base), carta, opciones)?.tipo).toBe('sugerencia');
    const conBebidaVista = { ...base, sugerenciaVista: true };
    expect(siguientePregunta(pedido(conBebidaVista), carta, opciones)?.tipo).toBe('nombre');
    expect(siguientePregunta(pedido({ ...conBebidaVista, nombreCliente: '' }), carta, opciones)).toBeNull();
  });

  test('no sugiere bebida si ya hay una, ni bebidas agotadas', () => {
    expect(siguientePregunta(pedido({ lineas: [cuarto(), inca()] }), carta, opciones)?.tipo).toBe('nombre');
    const agotada = crearCartaDemo();
    agotada.productos.filter((p) => p.es_bebida).forEach((p) => (p.disponible = false));
    expect(siguientePregunta(pedido({ lineas: [cuarto()] }), agotada, opciones)?.tipo).toBe('nombre');
  });

  test('de inicio no pregunta nada, tampoco la presa; lo que cambia el precio sí', () => {
    const sinPresa = crearLinea(tarjeta('prd_pollo', 'var_cuarto'), []);
    expect(siguientePregunta(pedido({ lineas: [sinPresa] }), carta, CONFIGURACION_DEMO.opciones)).toBeNull();
    const pollo = crearCartaDemo().productos[0]!;
    expect(gruposPorPreguntar(pollo, 'var_cuarto')).toEqual([]);
    pollo.grupos[0]!.opciones[0]!.recargo_centimos = 200;
    expect(gruposPorPreguntar(pollo, 'var_cuarto')).toHaveLength(1);
  });

  test('la atención parte de la primera del negocio y respeta la elegida si aún se ofrece', () => {
    expect(atencionDe({ tipoAtencion: null }, opciones)).toBe('aqui');
    expect(atencionDe({ tipoAtencion: 'llevar' }, opciones)).toBe('llevar');
    expect(atencionDe({ tipoAtencion: 'aqui' }, { ...opciones, atenciones: ['llevar'] })).toBe('llevar');
  });
});
