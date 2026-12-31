import { crearCartaDemo } from '@/api/simulado/datos';
import { crearLinea, type Linea } from '@/features/carrito/carrito';
import { buscarTarjeta } from '@/features/carta/carta';
import { aplicarVoz } from '@/features/voz/aplicarVoz';
import { interpretar } from '@/features/voz/interpretar';

const carta = crearCartaDemo();
const linea = (p: string, v: string, o: string[] = [], n = 1) => crearLinea(buscarTarjeta(carta, p, v)!, o, n);
const inca = linea('prd_inca', 'var_inca_litro');
const cuarto = linea('prd_pollo', 'var_cuarto', ['opc_pierna']);
const decir = (texto: string, carrito: Linea[] = []) => interpretar(texto, carta, carrito);
const resumir = (texto: string, carrito: Linea[] = []) =>
  decir(texto, carrito).lineas.map((l) => [l.cantidad, l.varianteId, ...l.opciones, ...(l.nota ? [l.nota] : [])].join(' '));

describe('casos de la sección 6', () => {
  test.each([
    ['un cuarto de pollo', ['1 var_cuarto']],
    ['dos cuartos de pollo parte pierna', ['2 var_cuarto opc_pierna']],
    ['medio pollo sin ensalada', ['1 var_medio sin ensalada']],
    ['tres octavos y una inca kola de litro', ['3 var_octavo', '1 var_inca_litro']],
  ])('«%s»', (frase, esperado) => {
    expect(resumir(frase)).toEqual(esperado);
    expect(decir(frase)).toMatchObject({ accion: 'agregar', noEntendido: [] });
  });

  test('«un pollo entero para llevar» marca para llevar', () => {
    expect(resumir('un pollo entero para llevar')).toEqual(['1 var_entero']);
    expect(decir('un pollo entero para llevar')).toMatchObject({ tipoAtencion: 'llevar', noEntendido: [] });
  });

  test('«una gaseosa» no elige: ofrece las gaseosas', () => {
    const r = decir('una gaseosa');
    expect(r.lineas).toEqual([]);
    expect(r.noEntendido[0]!.sugerencias.sort()).toEqual([
      'prd_coca/var_coca_litro',
      'prd_coca/var_coca_personal',
      'prd_inca/var_inca_familiar',
      'prd_inca/var_inca_litro',
      'prd_inca/var_inca_personal',
    ]);
  });

  test('«quita la inca kola» quita esa línea', () => {
    const r = decir('quita la inca kola', [cuarto, { ...inca, cantidad: 2 }]);
    expect(r.accion).toBe('quitar');
    expect(aplicarVoz(r, {}, [cuarto, { ...inca, cantidad: 2 }], carta)).toEqual([cuarto]);
  });

  test('«que sean tres cuartos» deja la cantidad en 3', () => {
    const r = decir('que sean tres cuartos', [cuarto]);
    expect(r.accion).toBe('cambiar_cantidad');
    expect(aplicarVoz(r, {}, [cuarto], carta)).toEqual([{ ...cuarto, cantidad: 3 }]);
  });

  test('«un lomo saltado» no se entiende', () => {
    const r = decir('un lomo saltado');
    expect(r.lineas).toEqual([]);
    expect(r.noEntendido.map((n) => n.texto)).toEqual(['lomo saltado']);
  });
});

describe('formas reales de dictar', () => {
  test.each([
    ['Deme por favor 2 1/4 de pollo, uno pierna y uno pecho', ['1 var_cuarto opc_pierna', '1 var_cuarto opc_pecho']],
    ['2/4 de pollo pecho', ['2 var_cuarto opc_pecho']],
    ['½ pollo bien dorado y dos porciones de papas', ['1 var_medio bien dorado', '2 var_papas']],
    ['quiero un cuarto parte pecho y una inca cola de un litro helada', ['1 var_cuarto opc_pecho', '1 var_inca_litro helada']],
    ['un cuarto de pollo con papas y una chicha de litro', ['1 var_cuarto', '1 var_chicha_litro']],
    ['un octavo de ala y un octavo encuentro', ['1 var_octavo opc_presa_ala', '1 var_octavo opc_presa_encuentro']],
    ['un mostrito pierna y una inca kola de litro y medio', ['1 var_mostrito opc_presa_pierna', '1 var_inca_familiar']],
    ['un combo familiar y una porción de alitas', ['1 var_combo_familiar', '1 var_alitas']],
    ['dos chaufas y una inca kola de 1.5 litros', ['2 var_chaufa', '1 var_inca_familiar']],
    ['una chicha personal y unos anticuchos', ['1 var_chicha_personal', '1 var_anticuchos']],
    ['dos coca colas personales', ['2 var_coca_personal']],
    ['un pollo entero medio pollo y una porción de papas', ['1 var_entero', '1 var_medio', '1 var_papas']],
  ])('«%s»', (frase, esperado) => {
    expect(resumir(frase)).toEqual(esperado);
    expect(decir(frase).noEntendido).toEqual([]);
  });

  test('un producto no disponible no entra al pedido', () => {
    expect(decir('una ensalada fresca')).toMatchObject({ lineas: [], noEntendido: [{ texto: 'ensalada fresca' }] });
  });

  test('conserva la cantidad cuando el cajero elige la opción', () => {
    const r = decir('dos gaseosas');
    const nuevas = aplicarVoz(r, { 0: 'prd_inca/var_inca_litro' }, [], carta);
    expect(nuevas.map((l) => [l.nombre, l.cantidad])).toEqual([['Inca Kola 1 litro', 2]]);
  });

  test('silencio o ruido no propone nada', () => {
    expect(decir('')).toMatchObject({ lineas: [], noEntendido: [] });
    expect(decir('por favor')).toMatchObject({ lineas: [], noEntendido: [] });
  });
});
