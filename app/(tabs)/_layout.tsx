import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tema } from '@/tema/tema';
import { Icono } from '@/ui/Icono';

export default function Pestanas() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: tema.color.marca,
        tabBarInactiveTintColor: tema.color.apagado,
        tabBarLabelPosition: 'below-icon',
        tabBarLabelStyle: { fontFamily: tema.letra.fuerte, fontSize: 14 },
        tabBarStyle: {
          height: 66 + bottom,
          paddingTop: 6,
          paddingBottom: bottom + 4,
          backgroundColor: tema.color.superficie,
          borderTopColor: tema.color.borde,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: 'Inicio', tabBarIcon: ({ color }) => <Icono nombre="inicio" color={color as string} tamano={26} /> }}
      />
      <Tabs.Screen
        name="ventas"
        options={{ title: 'Ventas', tabBarIcon: ({ color }) => <Icono nombre="ventas" color={color as string} tamano={26} /> }}
      />
      <Tabs.Screen
        name="configuracion"
        options={{ title: 'Configuración', tabBarIcon: ({ color }) => <Icono nombre="ajustes" color={color as string} tamano={26} /> }}
      />
    </Tabs>
  );
}
