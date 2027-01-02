# App de pedido y cobro para restaurantes

App Android para tomar pedidos, cobrar e imprimir el comprobante. La usan el mozo, el cajero y el dueño, cada uno con su PIN.

Trabaja con el ERP en Laravel, [app-erp-restaurant](https://github.com/Jontonio/app-erp-restaurant): de ahí llegan la carta, los precios, las fotos y la marca del negocio. La misma app sirve para cualquier negocio.

> Sin pago confirmado no se emite ni se imprime ningún comprobante.

## Proyectos

`master` es la base limpia. Cada proyecto aprobado tiene su propia rama, con su código y su README:

| Proyecto | App | ERP | APK |
| --- | --- | --- | --- |
| Mi Punto | [mi-punto-venta-simple](https://github.com/rodolfo-riveros/erp-pos-app/tree/mi-punto-venta-simple) | [mi-punto-venta-simple](https://github.com/Jontonio/app-erp-restaurant/tree/mi-punto-venta-simple) | [Versiones](https://github.com/rodolfo-riveros/erp-pos-app/releases) |

## Qué hace

- Pedido con fotos, opciones y notas, tocando la carta o por dictado.
- Cobro en efectivo, tarjeta, Yape, Plin o mixto. El cajero confirma los pagos de Yape y Plin.
- Boleta, factura o nota de venta. El ERP las envía a SUNAT.
- Apertura y cierre de caja, reimpresión y anulación.
- Impresión en ticketera ESC/POS de 58 u 80 mm, por red o Bluetooth.

## Abrirla en el celular con Expo Go

Requiere Node.js y Expo Go para SDK 58. El celular y la PC deben estar en el mismo Wi-Fi.

```sh
npm install
npx expo start --go
```

Luego se escanea el código QR. Expo Go no permite usar la ticketera ni el micrófono: el ticket se ve en pantalla y el pedido se escribe.

## Instalarla completa en Android

Requiere Android Studio y un celular conectado por USB o un emulador.

```sh
npm run android
```

## Conectarla con el ERP

1. Copiar `.env.example` como `.env`.
2. Elegir el servidor en `EXPO_PUBLIC_API_MODO`: `simulado` usa datos de prueba dentro de la app y `real` usa el ERP.
3. Con `real`, escribir en "Vincule este equipo" la dirección del ERP, por ejemplo `IP-de-la-PC/app-erp-restaurant/public`, y entrar con la cuenta del dueño.
4. Cada persona elige su nombre y pone su PIN.

La instalación del ERP está en su propio README.

## Revisiones

```sh
npm run tipos
npm run lint
npm test
```

Las reglas para desarrollar están en [CLAUDE.md](CLAUDE.md).
