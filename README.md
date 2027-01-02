<img src="assets/icon.png" width="88" alt="">

# Mi Punto: app de pedido y cobro para restaurantes

App Android para tomar pedidos, cobrar e imprimir el comprobante. La usan el mozo, el cajero y el dueño, cada uno con su PIN.

Trabaja con el ERP en Laravel, [app-erp-restaurant](https://github.com/Jontonio/app-erp-restaurant/tree/mi-punto-venta-simple): de ahí llegan la carta, los precios y la marca del negocio. La misma app sirve para cualquier negocio.

Este proyecto vive en la rama `mi-punto-venta-simple`, con el mismo nombre en los dos repositorios. `master` es la base para empezar otros.

> Sin pago confirmado no se emite ni se imprime ningún comprobante.

| Inicio | Carta | Pedido | Cobro |
| --- | --- | --- | --- |
| ![Inicio con Nuevo pedido y Caja](docs/capturas/inicio.jpg) | ![Carta en lista con precios](docs/capturas/carta.jpg) | ![Resumen del pedido y comprobante](docs/capturas/resumen.jpg) | ![Cobro en efectivo, tarjeta, Yape o Plin](docs/capturas/cobro.jpg) |

Los datos de las capturas son de prueba. Autor y licencia de la foto de portada: [créditos](assets/fotos/CREDITOS.md).

## Descargar

Todas las versiones, con sus cambios y su APK, están en [Releases](https://github.com/rodolfo-riveros/erp-pos-app/releases). El historial también está en [CHANGELOG.md](CHANGELOG.md).

1. En el celular Android, abrir la versión más reciente y descargar el archivo `.apk`.
2. Abrirlo y permitir la instalación desde el navegador.
3. Escanear el QR que sale en el ERP, en Gestión > Equipos, y entrar con la cuenta del dueño.

La app no funciona sola: necesita el ERP publicado en un dominio con `https`.

## Qué hace

- Pedido desde una lista simple, tocando los productos o por dictado, y de ahí directo al cobro.
- Cobro en efectivo, tarjeta, Yape, Plin o mixto. El cajero confirma los pagos de Yape y Plin.
- Boleta, factura o nota de venta. El ERP las envía a SUNAT.
- Apertura y cierre de caja, reimpresión y anulación.
- Impresión en ticketera ESC/POS de 58 u 80 mm, por red o Bluetooth.

## Abrirla en el celular con Expo Go

Requiere Node.js y Expo Go para SDK 58. El celular y la PC deben estar en el mismo Wi-Fi.

```sh
git clone -b mi-punto-venta-simple https://github.com/rodolfo-riveros/erp-pos-app.git
cd erp-pos-app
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

## Publicar una versión

1. En `app.json`, subir `version` (la que ve la gente) y `versionCode` (siempre uno más).
2. Anotar los cambios en `CHANGELOG.md`.
3. Crear el APK y descargarlo desde el enlace que entrega:

```sh
npx eas-cli@latest build -p android --profile apk
```

4. Con los cambios ya en la rama del proyecto, publicarlo en GitHub:

```sh
gh release create v1.0.1 mi-punto-1.0.1.apk --target mi-punto-venta-simple --title "Mi Punto 1.0.1" --notes "Qué cambió"
```

El APK no se guarda en el repositorio. EAS conserva la firma de la app: con otra firma, Android no deja actualizar la ya instalada.

## Revisiones

```sh
npm run tipos
npm run lint
npm test
```

Las reglas para desarrollar están en [CLAUDE.md](CLAUDE.md).
