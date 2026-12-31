import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import type { GrupoOpciones } from '@/api/esquemas';
import { ACCESO_DEMO, crearCartaDemo } from '@/api/simulado/datos';
import { simulado } from '@/api/simulado/servidor';

import { abrirApp, prepararPruebas, tocar } from './ayuda';

prepararPruebas();

const opcion = (id: string, nombre: string, recargo_centimos = 0) => ({
  id,
  nombre,
  descripcion: null,
  recargo_centimos,
  foto_url: null,
  ilustracion: null,
});
const grupo = (id: string, pregunta: string, minimo: number, maximo: number, opciones: GrupoOpciones['opciones']): GrupoOpciones => ({
  id,
  pregunta,
  minimo,
  maximo,
  variante_ids: null,
  opciones,
});

function ponerGrupos(...grupos: GrupoOpciones[]) {
  const carta = crearCartaDemo();
  carta.productos.find((p) => p.id === 'prd_chaufa')!.grupos = grupos;
  simulado.carta = carta;
}

test('extras opcionales: se marcan varios hasta el máximo y se suma el recargo', async () => {
  ponerGrupos(grupo('g1', '¿Algún extra?', 0, 2, [opcion('a', 'Huevo', 200), opcion('b', 'Plátano', 300), opcion('c', 'Ají')]));
  await abrirApp();
  await tocar('Nuevo pedido');
  await tocar(/^Arroz chaufa de pollo/);
  for (const nombre of [/^Huevo/, /^Plátano/, /^Ají/]) await fireEvent.press(await screen.findByRole('checkbox', { name: nombre }));
  expect(screen.getByRole('checkbox', { name: /^Plátano/ })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: /^Ají/ })).not.toBeChecked();
  await tocar('Continuar');
  // S/ 18.00 + 2.00 + 3.00
  expect(await screen.findByText('S/ 23.00')).toBeOnTheScreen();
});

test('una pregunta opcional se salta, y atrás vuelve a la pregunta anterior', async () => {
  ponerGrupos(
    grupo('g1', '¿Algún extra?', 0, 1, [opcion('a', 'Huevo', 200)]),
    grupo('g2', '¿Qué salsa?', 1, 1, [opcion('s1', 'Tamarindo'), opcion('s2', 'Soya')]),
  );
  await abrirApp();
  await tocar('Nuevo pedido');
  await tocar(/^Arroz chaufa de pollo/);
  await tocar('No, gracias');
  expect(await screen.findByText('¿Qué salsa?')).toBeOnTheScreen();
  await tocar('Volver');
  await tocar(/^Huevo/);
  await tocar('Soya');
  expect(await screen.findByRole('button', { name: 'Ver pedido: 1 productos, S/ 20.00' })).toBeOnTheScreen();
});

test('si el negocio tiene varios locales, pregunta en cuál está el equipo', async () => {
  simulado.locales = [
    { id: '1', nombre: 'Centro' },
    { id: '2', nombre: 'Norte' },
  ];
  await abrirApp({ conPersona: false });
  await fireEvent.changeText(await screen.findByLabelText('Dirección del negocio'), ACCESO_DEMO.direccion);
  await fireEvent.changeText(screen.getByLabelText('Usuario o correo'), ACCESO_DEMO.usuario);
  await fireEvent.changeText(screen.getByLabelText('Contraseña'), ACCESO_DEMO.clave);
  await tocar('Vincular');
  await fireEvent.press(await screen.findByRole('radio', { name: 'Norte' }));
  expect(await screen.findByText('¿Quién es?')).toBeOnTheScreen();
});

test('sin boletas configuradas parte del comprobante que sí se emite', async () => {
  simulado.comprobantes = ['nota_venta'];
  await abrirApp();
  await tocar('Nuevo pedido');
  await tocar(/^Inca Kola 1 litro/);
  await tocar('Continuar');
  await tocar('Para llevar');
  await tocar('Seguir sin nombre');
  await waitFor(() => expect(screen.getByRole('button', { name: /^Cobrar/ })).toBeEnabled());
  await tocar(/^Cobrar/);
  expect(await screen.findByRole('radio', { name: /^Nota de venta/ })).toBeChecked();
});
