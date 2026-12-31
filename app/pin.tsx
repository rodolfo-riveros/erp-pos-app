import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';

import { ErrorApi, mensajeDeError } from '@/api/errores';
import type { Rol } from '@/api/esquemas';
import { leerPersonal } from '@/api/servicios';
import { useNegocio } from '@/features/negocio/useNegocio';
import { LARGO_PIN } from '@/features/sesion/pin';
import { useSesion } from '@/features/sesion/useSesion';
import { aplicarMarca, crearEstilos, tema } from '@/tema/tema';
import { Aviso } from '@/ui/Aviso';
import { Boton } from '@/ui/Boton';
import { Logo } from '@/ui/Logo';
import { Cargando, Pantalla } from '@/ui/Pantalla';
import { Seleccion } from '@/ui/Seleccion';
import { TecladoNumerico } from '@/ui/TecladoNumerico';
import { Texto } from '@/ui/Texto';

const CARGO: Record<Rol, string> = { cajero: 'Caja', tomador: 'Toma pedidos', administrador: 'Administración' };

export default function Pin() {
  const negocio = useSesion((s) => s.equipo?.negocio ?? '');
  const token = useSesion((s) => s.equipo?.token ?? '');
  const ingresar = useSesion((s) => s.ingresar);
  const desvincular = useSesion((s) => s.desvincular);
  const [pin, setPin] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bloqueado, setBloqueado] = useState(false);
  const [elegida, setElegida] = useState<string | null>(null);

  const personal = useQuery({ queryKey: ['personal', token], queryFn: () => leerPersonal(token), enabled: token !== '' });
  const marca = personal.data?.negocio;
  useEffect(() => {
    if (!marca) return;
    useNegocio.getState().recibir({ negocio: marca });
    aplicarMarca(marca.color_marca, marca.color_acento);
  }, [marca]);
  const personas = personal.data?.personas ?? [];
  const persona = personas.find((p) => p.id === elegida) ?? (personas.length === 1 ? personas[0] : undefined);

  const elegir = (id: string | null) => {
    setElegida(id);
    setPin('');
    setError(null);
    setBloqueado(false);
  };

  const enviar = async (valor: string) => {
    if (!persona || enviando) return;
    setEnviando(true);
    setError(null);
    try {
      await ingresar(persona.id, valor);
    } catch (e) {
      if (e instanceof ErrorApi && e.codigo === 'pin_bloqueado') setBloqueado(true);
      const quedan = e instanceof ErrorApi ? e.intentosRestantes : undefined;
      const intentos = quedan === undefined ? '' : quedan === 1 ? ' Queda 1 intento.' : ` Quedan ${quedan} intentos.`;
      setError(mensajeDeError(e) + intentos);
      setPin('');
      setEnviando(false);
    }
  };

  const digito = (d: string) => {
    if (pin.length >= LARGO_PIN) return;
    const nuevo = pin + d;
    setPin(nuevo);
    setError(null);
    if (nuevo.length === LARGO_PIN) void enviar(nuevo);
  };

  const confirmarDesvincular = () =>
    Alert.alert('¿Desvincular este equipo?', 'Se borra el pedido en curso. Necesitará usuario y contraseña para volver.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Desvincular', style: 'destructive', onPress: () => void desvincular() },
    ]);

  return (
    <Pantalla angosta>
      <ScrollView contentContainerStyle={estilos.cuerpo}>
        <View style={estilos.titulo}>
          {marca?.logo_url ? <Logo url={marca.logo_url} tamano={84} /> : null}
          <Texto tipo="media" tamano={18} color={tema.color.apagado}>
            {marca?.nombre ?? negocio}
          </Texto>
          <Texto tipo="titular" tamano={44} accessibilityRole="header">
            {persona ? 'Ingrese su PIN' : '¿Quién es?'}
          </Texto>
          {persona ? <Texto tamano={20}>{persona.nombre}</Texto> : null}
        </View>
        {!persona ? (
          personal.isPending ? (
            <Cargando texto="Buscando al personal" />
          ) : personal.isError ? (
            <Aviso
              titulo="No se pudo abrir el ingreso"
              lineas={[mensajeDeError(personal.error)]}
              accion={{ texto: 'Reintentar', onPress: () => void personal.refetch() }}
            />
          ) : personas.length === 0 ? (
            <Aviso
              titulo="Este local no tiene personal con PIN"
              lineas={['Cree un cajero en el sistema, en Usuarios.']}
              accion={{ texto: 'Actualizar', onPress: () => void personal.refetch() }}
            />
          ) : (
            <Seleccion
              opciones={personas.map((p) => ({ valor: p.id, texto: p.nombre, detalle: CARGO[p.rol] }))}
              valor={null}
              onElegir={elegir}
            />
          )
        ) : bloqueado ? (
          <Aviso titulo="PIN bloqueado" lineas={['Hubo 5 intentos fallidos. Espere 5 minutos y pruebe otra vez.']} />
        ) : (
          <>
            <View style={estilos.puntos} accessible accessibilityLabel={`${pin.length} de ${LARGO_PIN} dígitos escritos`}>
              {Array.from({ length: LARGO_PIN }, (_, i) => (
                <View key={i} style={[estilos.punto, i < pin.length && estilos.lleno]} />
              ))}
            </View>
            <Texto tipo="media" tamano={17} color={enviando ? tema.color.apagado : tema.color.error} style={estilos.error} accessibilityLiveRegion="polite">
              {enviando ? 'Entrando…' : (error ?? ' ')}
            </Texto>
            <TecladoNumerico onDigito={digito} onBorrar={() => setPin(pin.slice(0, -1))} deshabilitado={enviando} />
          </>
        )}
        {persona && personas.length > 1 ? (
          <Boton variante="texto" texto="No soy yo" onPress={() => elegir(null)} deshabilitado={enviando} />
        ) : null}
        <Boton variante="texto" texto="Desvincular equipo" onPress={confirmarDesvincular} />
      </ScrollView>
    </Pantalla>
  );
}

const estilos = crearEstilos(() => ({
  cuerpo: { flexGrow: 1, justifyContent: 'center', padding: 20, gap: 14, width: '100%', maxWidth: 460, alignSelf: 'center' },
  titulo: { alignItems: 'center', gap: 4 },
  puntos: { flexDirection: 'row', justifyContent: 'center', gap: 14, marginTop: 10 },
  punto: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: tema.color.tinta },
  lleno: { backgroundColor: tema.color.marca, borderColor: tema.color.marca },
  error: { textAlign: 'center' },
}));
