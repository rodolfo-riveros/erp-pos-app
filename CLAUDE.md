# erp-pos-app

App Android de pedido y cobro para restaurantes. Es un cliente del ERP en Laravel (`erp-core`): solo habla con su API.
Las reglas de Expo están en @AGENTS.md: leer la documentación de la versión instalada antes de usar una API.

## Regla principal

> Sin pago confirmado no se emite ni se imprime ningún comprobante.

## Alcance

Hecho con servidor simulado: ingreso, carta, dictado, pedido, comprobante, cobro (efectivo, tarjeta, Yape, Plin, mixto),
caja, impresión, reimpresión y anulación.
Conectado con el ERP real (`../app-erp-restaurant`, rutas en `routes/api.php`, lógica en `app/Services/AppMovil`): carta, precios, ventas, caja, anulación, marca y opciones del negocio. El contrato es `src/api/esquemas.ts`; si cambia, cambia en los dos proyectos. La emisión a SUNAT es del ERP, nunca de la app.
La emisión usa Greenter directo en el ERP (no instalar `laravel-greenter`: envuelve la misma librería). Boleta y factura siempre se ofrecen si los datos fiscales están completos; mientras `FACTURACION_PRODUCCION=false`, van al ambiente de prueba y el papel dice PRUEBA SIN VALOR.
El ERP autocompleta el cliente por DNI o RUC.
Pendiente: confirmación automática de Yape/Plin (depende de la pasarela) y quiosco (fase 5).
No construir comanda a cocina ni stock, ni dejar tablas o pantallas a medias para eso.

## Cobro e impresión

- `src/features/cobro/cobrar.ts`: las claves de idempotencia se guardan en el equipo **antes** de llamar al servidor. Ante una respuesta dudosa se repite con las mismas claves; nunca se crean otras.
- «WhatsApp» comparte el PDF como archivo, nunca un enlace: `compartirComprobante.ts` lo arma en el equipo con el mismo ticket que se imprime.
- La venta pagada no depende de la ticketera: si falla la impresión, la venta queda y se reintenta.
- `src/features/impresion/impresora.ts` es la única puerta a la ticketera. El driver exige direcciones `lan:IP:puerto`, `bt:MAC` o `ble:MAC`.
- Ticketera: ESC/POS por red (puerto 9100) o Bluetooth, en 58 u 80 mm. No hay USB. Falta probarla en papel.
- El QR de Yape/Plin es una imagen que se carga en el ERP; el cajero ve que el pago llegó y confirma. El número de operación de tarjeta, Yape y Plin solo se pide si el negocio lo activa (`pedir_operacion`, apagado de inicio); el ERP no rechaza un pago por no traerlo.
- En efectivo solo se sugieren billetes que alcanzan (`sugerirEfectivo`); cualquier otro monto se escribe. Sin elegir nada vale el monto justo; por eso la pantalla ignora los toques de su primer medio segundo.
- La voz solo propone; agrega al pedido cuando el cajero confirma. Al tocar `src/features/voz/interpretar.ts`, sumar la frase a `pruebas/voz.test.ts`. Se envía al ERP solo el texto no entendido, nunca audio.

## Comandos

| Comando | Uso |
| --- | --- |
| `npm run android` | Compila e instala el *development build* (con ticketera y dictado) |
| `npx expo start --go` | La abre en Expo Go: sin ticketera ni micrófono |
| `npm start` | Servidor de desarrollo, con el build ya instalado |
| `npm run tipos` / `npm run lint` / `npm test` | Revisiones al cerrar cada cambio |

Expo Go no trae los módulos de ticketera y de voz. Por eso solo se importan desde `src/features/impresion/driver.ts` y `src/features/voz/reconocedor.ts`, que allí valen `null`; un import directo cierra la app.

Al publicar una versión: subir `version` y `versionCode`, anotarla en `CHANGELOG.md` y colgar el APK en GitHub Releases, nunca en el repositorio (pasos en `README.md`).

`npm run tipos` regenera antes las rutas tipadas: en Windows, Metro las escribe mal cuando hay subcarpetas en `app/`. No usar `tsc` solo.

Librerías: siempre con `npx expo install`. No agregar ninguna fuera del requerimiento sin explicar por qué.

## Reglas de dinero

- Todo monto es un entero en **céntimos** (`src/lib/dinero.ts`). Nunca decimales flotantes.
- Los precios ya incluyen IGV. La tasa llega del servidor con su vigencia, en puntos básicos (10.5% = `1050`). Nunca escribirla en la app; en el código solo aparece en los datos del servidor simulado y en las pruebas.
- El total definitivo es el de `POST /ventas/cotizar`. Si difiere del que vio el cajero, se avisa y se pide aceptar antes de cobrar.

## Marca y opciones del negocio

Todo negocio usa la misma app; lo que cambia se elige en el ERP, en Gestión > App móvil: nombre, frase, colores, logo, portada, QR de Yape/Plin, atenciones, medios de pago, número de operación, nota de venta, dictado, preguntas y mensaje del ticket.
- La venta es corta a propósito: carta en lista sin fotos, `resumen` (boleta, factura o nota de venta) y cobro. No agregar pasos. El nombre del cliente y la bebida sugerida vienen apagados; la atención se cambia con un toque en el resumen.
- La nota de venta va primero y marcada de inicio. La boleta siempre exige DNI y la factura RUC; la nota de venta pasa directo al pago.
- Al cambiar entre comer aquí y llevar, el precio nuevo se toma solo. Cualquier otra diferencia con la cotización se avisa y se acepta.
- Solo se pregunta lo obligatorio o lo que cambia el precio (`gruposPorPreguntar`). La presa no: el ERP la manda con mínimo 0 y solo se registra si se dicta.
- Llega en `GET /configuracion` (cada 30 s) y se guarda en `src/features/negocio/useNegocio.ts`. No escribir en la app nada propio de un negocio o rubro.
- El color se aplica solo en Inicio y en el PIN (`aplicarMarca`), porque rehace las pantallas y no debe cortar un cobro.
- Las hojas de estilo con colores usan `crearEstilos(() => ({ ... }))`, no `StyleSheet.create`: si no, no cambian de color.
- Al panel del ERP entran solo el dueño y el contador (`MENU_SOLO_APP=true`); mozo, cajero y dueño usan la app con su PIN.
- El ícono y el nombre instalados («Mi Punto», el producto, no el negocio) sí van en el build: `app.json`, `eas.json` y `assets/`. Es el mismo logo del ERP (`public/icons/icon.svg`).

## Servidor simulado

`EXPO_PUBLIC_API_MODO` en `.env` elige `simulado` o `real`. Es lo único que cambia. Sin la variable, en desarrollo es `simulado` y en un APK es `real`.
`eas.json` lleva esas variables para el APK, porque `.env` no se sube.
El contrato vive en `src/api/esquemas.ts` (Zod) y toda respuesta se valida. Las pruebas siempre usan el simulado.

El equipo se vincula escaneando el QR de Gestión > Equipos en el ERP (`erppos://vincular?servidor=…`); la app no acepta otro QR, porque a esa dirección manda la contraseña. En el ERP local, el QR lleva la IP de la PC en la Wi-Fi.
Escrita a mano, con el ERP local la dirección es `10.0.2.2/app-erp-restaurant/public` en el emulador y `IP-de-la-PC/app-erp-restaurant/public` en un celular de la misma Wi-Fi. En el ERP deben correr `php artisan reverb:start`, `queue:work` (envía a SUNAT) y `schedule:work`. Usar el Apache de XAMPP, no `php artisan serve`: en Windows corta las fotos y la carta. `http` solo se acepta en desarrollo y con direcciones locales (`src/api/direccion.ts`); en producción es `https`.

El PIN es de 4 dígitos, igual que en el ERP (`src/features/sesion/pin.ts`).

Datos de prueba (`src/api/simulado/datos.ts`, solo existen en el simulado):
dirección `demo.erp-pos.pe`, usuario `demo`, contraseña `demo1234`.
Documentos: RUC `20600000005`, DNI `12345678`.
PIN: `1234` Rosa (cajera), `2468` Luis (tomador), `9876` Carmen (administradora).

## Estructura

- `app/`: rutas de Expo Router, solo composición de pantallas. Pestañas en `app/(tabs)`: Inicio (vender), Ventas (resumen del turno y reimpresión) y Configuración (impresora, Wi-Fi, usuario). En el inicio no van el resumen ni la configuración, solo un aviso si la impresora o el internet fallan.
- `assets/fotos/`: fotos de muestra con licencia libre; al agregar una, anotar autor y licencia en `CREDITOS.md`. Solo las usa el servidor simulado: la carta del ERP no lleva fotos (`foto_url` llega en `null`).
- `src/features/`: lógica por función. Dinero, preguntas y carrito son funciones puras con pruebas.
- `src/api/`: cliente, esquemas y servidor simulado.
- `src/ui/`: componentes. `src/tema/tema.ts`: colores, letras y medidas (la marca y el acento los reemplaza el ERP); no escribir colores en otro lado.
- `pruebas/`: pruebas (nunca dentro de `app/`).

## Diseño

Botones de 56 dp como mínimo, una pregunta por pantalla, textos cortos en español peruano, estados sin depender solo del color.
Los avisos salen como tostadas (`src/ui/tostadas.ts`), que empujan la pantalla sin tapar montos ni botones. Quedan fuera las preguntas que esperan respuesta (diálogo), los errores de un campo (junto al campo) y todo lo que impide seguir cobrando (en la pantalla).
Diseño propio: no copiar logos, colores, textos ni pantallas de ninguna cadena.
