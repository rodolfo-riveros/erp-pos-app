# erp-pos-app

App Android de pedido y cobro para restaurantes. Es un cliente del ERP en Laravel (`erp-core`): solo habla con su API.
Las reglas de Expo están en @AGENTS.md: leer la documentación de la versión instalada antes de usar una API.

## Regla principal

> Sin pago confirmado no se emite ni se imprime ningún comprobante.

## Alcance

Hecho con servidor simulado: ingreso, carta, dictado, pedido, comprobante, cobro (efectivo, tarjeta, Yape, Plin, mixto),
caja, impresión, reimpresión y anulación.
Falta conectar con el ERP real: el contrato es `src/api/esquemas.ts`. La emisión a SUNAT es del ERP, nunca de la app.
Pendiente: confirmación automática de Yape/Plin (depende de la pasarela) y quiosco (fase 5).
No construir comanda a cocina ni stock, ni dejar tablas o pantallas a medias para eso.

## Cobro e impresión

- `src/features/cobro/cobrar.ts`: las claves de idempotencia se guardan en el equipo **antes** de llamar al servidor. Ante una respuesta dudosa se repite con las mismas claves; nunca se crean otras.
- La venta pagada no depende de la ticketera: si falla la impresión, la venta queda y se reintenta.
- `src/features/impresion/impresora.ts` es la única puerta a la ticketera. El driver exige direcciones `lan:IP:puerto`, `bt:MAC` o `ble:MAC`.
- La voz solo propone; agrega al pedido cuando el cajero confirma. Se envía al ERP solo el texto no entendido, nunca audio.

## Comandos

| Comando | Uso |
| --- | --- |
| `npm run android` | Compila e instala el *development build* (no funciona en Expo Go) |
| `npm start` | Servidor de desarrollo, con el build ya instalado |
| `npm run tipos` / `npm run lint` / `npm test` | Revisiones al cerrar cada cambio |

`npm run tipos` regenera antes las rutas tipadas: en Windows, Metro las escribe mal cuando hay subcarpetas en `app/`. No usar `tsc` solo.

Librerías: siempre con `npx expo install`. No agregar ninguna fuera del requerimiento sin explicar por qué.

## Reglas de dinero

- Todo monto es un entero en **céntimos** (`src/lib/dinero.ts`). Nunca decimales flotantes.
- Los precios ya incluyen IGV. La tasa llega del servidor con su vigencia, en puntos básicos (10.5% = `1050`). Nunca escribirla en la app; en el código solo aparece en los datos del servidor simulado y en las pruebas.
- El total definitivo es el de `POST /ventas/cotizar`. Si difiere del que vio el cajero, se avisa y se pide aceptar antes de cobrar.

## Servidor simulado

`EXPO_PUBLIC_API_MODO` en `.env` elige `simulado` (por defecto) o `real`. Es lo único que cambia.
El contrato vive en `src/api/esquemas.ts` (Zod) y toda respuesta se valida.

Datos de prueba (`src/api/simulado/datos.ts`, solo existen en el simulado):
dirección `demo.erp-pos.pe`, usuario `demo`, contraseña `demo1234`.
Documentos: RUC `20600000005`, DNI `12345678`.
PIN: `1234` Rosa (cajera), `2468` Luis (tomador), `987654` Carmen (administradora).

## Estructura

- `app/`: rutas de Expo Router, solo composición de pantallas. Pestañas en `app/(tabs)`: Inicio (vender), Ventas (resumen del turno y reimpresión) y Configuración (impresora, Wi-Fi, usuario). En el inicio no van el resumen ni la configuración, solo un aviso si la impresora o el internet fallan.
- `assets/fotos/`: fotos de muestra con licencia libre; al agregar una, anotar autor y licencia en `CREDITOS.md`. En producción la foto llega del ERP (`foto_url`).
- `src/features/`: lógica por función. Dinero, preguntas y carrito son funciones puras con pruebas.
- `src/api/`: cliente, esquemas y servidor simulado.
- `src/ui/`: componentes. `src/tema/tema.ts`: colores, letras y medidas de la marca; no escribir colores en otro lado.
- `pruebas/`: pruebas (nunca dentro de `app/`).

## Diseño

Botones de 56 dp como mínimo, una pregunta por pantalla, textos cortos en español peruano, estados sin depender solo del color.
Diseño propio: no copiar logos, colores, textos ni pantallas de ninguna cadena.
