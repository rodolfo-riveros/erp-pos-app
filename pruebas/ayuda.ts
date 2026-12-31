import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import { ACCESO_DEMO } from '@/api/simulado/datos';
import { reiniciarSimulado, simulado } from '@/api/simulado/servidor';
import { useSesion } from '@/features/sesion/useSesion';
import { clienteConsultas } from '@/lib/consultas';
import { useTostadas } from '@/ui/tostadas';

export const tocar = async (nombre: string | RegExp) => fireEvent.press(await screen.findByRole('button', { name: nombre }));

export async function abrirApp({ conPersona = true } = {}) {
  await useSesion.getState().desvincular();
  if (conPersona) {
    await useSesion.getState().vincular('https://demo.erp-pos.pe/api/v1', ACCESO_DEMO.usuario, ACCESO_DEMO.clave);
    await useSesion.getState().ingresar('per_rosa', '1234');
  }
  useSesion.setState({ equipo: null, sesion: null, lista: false });
  await renderRouter('./app', { initialUrl: '/' });
}

export function prepararPruebas() {
  beforeEach(() => {
    reiniciarSimulado();
    simulado.demoraMs = 0;
    useTostadas.setState({ lista: [] });
  });
  afterEach(() => act(async () => clienteConsultas.clear()));
}

/** 1/4 pierna, 1/8 pecho, papas e Inca Kola: 4 productos. */
export async function armarPedido() {
  await tocar('Nuevo pedido');
  await tocar(/^1\/4 de pollo/);
  await tocar(/^Parte pierna/);
  await tocar(/^1\/8 de pollo/);
  await tocar('Pecho');
  await tocar(/^Porción de papas/);
  await tocar(/^Inca Kola 1 litro/);
}
