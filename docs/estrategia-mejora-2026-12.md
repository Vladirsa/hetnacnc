# Estrategia de mejora: dónde se pierden las ventas (revisión del 22 dic 2026)

Fuentes: resultados internos de HETNA (30 días a 22 dic), Informe panorámico de Analytics (23 nov a 20 dic) y Search Console (3 meses, 21 sep a 20 dic).

Advertencia sobre los datos: son cifras chicas (263 usuarios, 349 clics), así que un solo cliente mueve los porcentajes. Los periodos de las tres fuentes no coinciden. Algunos conteos del cotizador no cuadran entre sí (más gente en «Tamaño» que en «Forma»), lo que sugiere que parte de los eventos no se registra. Lo que sigue son hipótesis hasta probarlas en pantalla.

## Lo que va bien

- **Crece rápido en Google.** Clics por periodo de 30 días: 11, luego 57, luego 281. Impresiones: 119, 1,403 y 13,686. Es 5 veces más cada mes.
- **La gente se queda.** Tiempo medio de interacción: 303 s (5 min).
- **ChatGPT es la primera fuente de usuarios nuevos** (86 usuarios, 109 sesiones), por encima de Google orgánico (58). Casi nadie lo aprovecha a propósito.
- **Los generadores gratis son el imán.** `/mx` (22% de CTR, 64 clics), letreros (20 clics, posición 4.9), esferas navideñas y letras 3D.
- **Planos de muebles gratis** atraen más gente (25 usuarios en español y 21 en inglés) que el diseñador de muebles (16).

## Dónde se pierde el dinero (de mayor a menor)

| # | Fuga | Dato | Qué se hace |
|---|---|---|---|
| 1 | **Pago de la tienda** | 135 carritos, **1 pedido**. El «82 llegaron al pago» estaba inflado (ver nota) | Trabas del checkout corregidas (22 dic); falta la compra de prueba real con cada método |
| 2 | **Cotizador, primer paso** | 315 lo abrieron, **3** llegaron a «Cantidad» (1%). Entradas: corte láser 140, plasma 64 | Revisar que los eventos se registren; entrar directo con el servicio ya elegido y subir archivo o foto |
| 3 | **Herramientas a fabricación** | 857 aperturas, 72 diseñan, 39 descargan o mandan, **0 solicitudes de fabricación** | «Mandar a fabricar» visible tras descargar, con captura de correo |
| 4 | **Talleres que no responden** | 11 solicitudes, 3 con propuesta, **2%** de talleres respondió, 5.2 avisados en promedio | Avisar solo a talleres que trabajan ese material; recordatorios; seguimiento a mano |
| 5 | **Alta de talleres** | 17 registrados, 9 confirman correo, 5 aceptan términos, 3 verifican tarjeta, 1 envía propuesta | Recordatorios por correo en cada paso |
| 6 | **Modelos 3D a la medida** | 191 aperturas, **0 diseñan** | Revisar si funciona y si se entiende lo primero que se ve |

### Casos concretos para esta semana
- **HET-00009:** eligió taller hace 19 días y no paga. Llamar o escribir hoy.
- **HET-00011, 12 y 13:** abiertas de 2 a 4 días sin ninguna propuesta. Avisar a mano a talleres que sí trabajen ese material.
- Motivos de los que no cotizan: «No trabajo ese material» (2) y «Necesito más información» (2). Lo segundo se evita pidiendo medidas y material en la solicitud.

## Tráfico y búsqueda

- **Mucha búsqueda de talleres por su nombre.** Las consultas con clics incluyen Maqma Celaya, Tetragon Industrial, Partes para Moldes y Troqueles DC, Actra, Mapremec, Dittec, Metalaser Anubis y Lasermex. Son talleres buscando **su propia ficha**. Oportunidad: botón «¿Es tu taller? Reclámalo» en cada ficha del directorio y aviso por correo a los que aparecen.
- **Páginas con muchas impresiones y casi ningún clic** (títulos y descripciones por mejorar):
  - torno G96 y G97: 460 impresiones, 0 clics, posición 8.6
  - talleres de Jalisco: 356 impresiones, 3 clics
  - ficha zarquicnc: 238 impresiones, 1 clic
  - corte láser de MDF en Tlaxcala: 205 impresiones, 2 clics, posición 6.3
  - «cuánto cobrar por corte CNC»: 202 impresiones, 3 clics, posición 4.9
- **Contenido duplicado entre países.** «Cuánto cobrar» existe en `/do/` y en `/mx/`. Revisar `canonical` y `hreflang` para que no compitan entre sí.
- **Celular y computadora.** En computadora la posición promedio es 18.4 (página 2); en celular 10.3. Mejorar el título gana más clics que subir de lugar.
- **Ruido en Analytics:** 57 sesiones vienen de `accounts.google.com` (el regreso del inicio de sesión de Google) y hay usuarios de Prineville y Boardman (centros de datos, casi seguro bots). Excluir ese referente y filtrar esas ciudades para que las cifras sean limpias.

## Plan por semanas

**Semana 1 (urgente, pocas horas cada uno)**
1. Prueba de compra completa con cada método de pago y revisión del pago. El recordatorio por correo ya es automático (a las 3 h y al día siguiente).
2. Seguimiento a HET-00009 y a las tres abiertas.
3. Excluir `accounts.google.com` como referente y filtrar bots en Analytics.

**Semana 2: conversión del sitio**
4. Cotizador: confirmar el registro de eventos y entrar con el servicio elegido.
5. Herramientas: botón «Mandar a fabricar» y arreglar «Modelos 3D a la medida».
6. Alta de talleres: recordatorios en cada paso.

**Semana 3 y 4: SEO y ChatGPT**
7. Títulos y descripciones de las cinco páginas de arriba.
8. «Reclama tu taller» en el directorio.
9. Revisar `canonical` y `hreflang` entre países.
10. Para que ChatGPT y Gemini citen el sitio: respuestas directas en la parte alta de cada página, datos estructurados y un `llms.txt`.
11. Calendario de temporada con páginas y publicaciones por adelantado: Reyes, San Valentín, Día de las Madres, Día del Maestro. Lo navideño ya mostró que convierte (adornos con apellido: 27 aperturas y 11 descargas).

## Automatizar el marketing (n8n)

1. Correos a talleres en cada paso del alta (1, 3 y 7 días).
2. Correo de carrito abandonado.
3. Aviso a talleres afines (material y máquina) cuando entra una solicitud; recordatorio a las 24 h.
4. Informe semanal automático con estos mismos números, sin exportar archivos a mano.
5. Calendario de contenido por temporada con la Fábrica de contenido.

## Cómo saber si funciona (metas a 30 días)

- Pago: fijar la meta cuando el embudo corregido junte 2 semanas de datos.
- Cotizador: de 1% a 15% que pasan del primer paso.
- Talleres que responden: de 2% a 20%.
- Solicitudes de fabricación desde herramientas: de 0 a 10.
- Clics de Google: de 281 a 500 al mes.

## Nota: revisión del pago (22 dic 2026)

**El 82 no eran 82 personas pagando.** Medusa le pone a cada carrito nuevo una dirección con sólo el país, y el correo de la cuenta si el cliente tiene sesión. El embudo contaba eso como «llegó al pago». Analytics vio 5 usuarios en «Finalizar compra» en un periodo parecido. Todo apunta a que el problema grande está antes: la gente agrega al carrito y no abre el checkout (Analytics sólo ve a quien acepta cookies, así que es una pista, no un conteo exacto). No hay 82 correos de compradores por recuperar.

Trabas reales que se encontraron y corrigieron en el código:

1. Las ligas de tarjeta y PayPal vencen, y el checkout las reutilizaba: quien volvía por el correo de carrito abandonado podía caer en una página vencida.
2. La tienda esperaba 5 s al API también para preparar el pago, elegir envío y crear el pedido. Si tardaba más, mostraba error aunque el pago estuviera hecho.
3. El teléfono del checkout casi nunca se guardaba, así que el aviso por WhatsApp no tenía a quién escribir.
4. Si no cargaban las formas de pago, la sección salía vacía sin explicación.
5. Si faltaba la dirección, el resumen no lo decía.
6. Un carrito ya comprado podía seguir apareciendo lleno.

No se sabe cuántas ventas costó cada una: no había registro de esos pasos. Desde ahora el panel separa datos, envío y forma de pago, y Analytics recibe `add_shipping_info`, `add_payment_info` e `ir_a_pagar`.

OXXO y SPEI con Mercado Pago: encendidos el 22 dic 2026. El pedido se crea al confirmarse el pago (revisión cada 10 minutos o cuando el cliente vuelve a su página de espera). Para apagarlos sin cambiar código: `MP_PAGO_DIFERIDO=off` en el servidor y reiniciar `hetna-api`.
