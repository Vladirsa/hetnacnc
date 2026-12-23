# Estrategia de continuidad: qué pasa sola con cada cliente y cada taller

Todo esto corre solo en el servidor (jobs en `packages/api/src/jobs`).
Reglas para todos los mensajes:
- Correos: nunca a quien se dio de baja, y cada uno lleva su liga de baja.
- WhatsApp: sólo a quien nos escribió o verificó su número, y nunca a quien escribió BAJA.

## Clientes (quien compra o pide fabricación)

| Momento | Qué recibe | Canal | Job |
|---|---|---|---|
| Pide precio al instante en /cotizar y no manda solicitud | Seguimiento a los 2 y 7 días; estimados grandes → aviso a ti | Correo + Telegram | `reactivar-estimados` |
| Manda su solicitud (página o WhatsApp) | Plática formal que completa los datos; archivos por WhatsApp a su solicitud; cierre con gracias, cupón y opinión | WhatsApp | `solicitud-whatsapp`, `solicitud-conversacion` |
| Llega una propuesta o una pregunta de un taller | Aviso con la liga para comparar o contestar (puede contestar por WhatsApp) | WhatsApp + correo + celular | al momento |
| Deja algo en el carrito | A las 3 h y al día siguiente (con `CARRITO_CUPON` si existe) | Correo + celular + WhatsApp | `abandoned-cart-reminder` |
| Cuenta nueva sin compras (3 a 10 días) | Primeros pasos y cupón de bienvenida | Correo | `marketing-automatico` |
| 7 días después de registrarse | Encuesta «¿nos recomendarías?» | Correo | `encuesta-opiniones` |
| Compró | Califica lo que compraste | Correo | `review-request-reminder` |
| 10 a 20 días después de comprar | Recompra (productos que van con lo que compró) | Correo | `marketing-automatico` |
| 60 a 120 días sin comprar | Reactivación con lo nuevo | Correo | `marketing-automatico` |
| Cada semana (si hay 3 productos nuevos o más) | Novedades | Correo | `marketing-automatico` |
| Recomendó a un amigo que compró | Su cupón | Correo | `recomienda-recompensas` |
| Usa las herramientas de diseño o CAM | Diseño sin bajar, créditos por acabarse, plan que le falta | Correo | `disenos-correos`, `cam-correos` |
| Día 3 de cada mes | «Así vamos creciendo» con cifras reales | Correo | `metricas-extranjeros` |
| Número verificado, cada 7 días como máximo | Una herramienta que todavía no usa (primero pedir cotización, luego 3D Studio y las demás) | WhatsApp | `whatsapp-promo` |

## Talleres y proveedores

| Momento | Qué recibe | Canal | Job |
|---|---|---|---|
| Se registró y no confirmó su correo | Liga de confirmar los días 1, 3 y 7; a ti, la lista de talleres a medio registro | Correo + Telegram | `alta-recordatorios` |
| Llenó «Únete» y no creó su cuenta | «Así vamos creciendo» con sus ventajas | Correo mensual | `metricas-extranjeros` |
| Aprobado y sin productos | «Publica tu primer producto» | Correo | `primer-producto` |
| Perfil incompleto | «Completa tus datos» (máximo uno cada 7 días; para si no avanza) | Correo + WhatsApp | `datos-faltantes` |
| Sin precios de acabados | Campaña «pon tus precios» y recordatorio | Correo | `campana-precios-talleres` |
| Llega una solicitud que encaja | Aviso al momento; a las 2 h sin propuestas, recordatorio | Correo + celular + WhatsApp | difusión, `respuesta-rapida` |
| Contesta rápido y casi todo | Puntos: se entera antes de los trabajos nuevos e insignias para el cliente | Panel | al momento |
| Prueba del Cotizador | Bienvenida, «te quedan 4 días», «terminó tu prueba», «ya usaste tus 5 cotizaciones» | Correo | `cotizador-correos` |
| Usa el Cotizador con sus clientes | Seguimientos, último aviso, anticipo pendiente, gracias + reseña, reactivación | Correo (WhatsApp en «Cola de hoy») | `cotizador-marketing` |
| Taller o proveedor extranjero pre-registrado | «Así vamos creciendo» en su idioma, con la liga de su país | Correo mensual | `metricas-extranjeros` |
| Número verificado, cada 7 días como máximo | Una herramienta que todavía no usa (primero la prueba del Cotizador si no lo usa, luego el CAM y las demás) | WhatsApp | `whatsapp-promo` |

## El Agente de WhatsApp

- **Atiende** a quien escribe: identifica quién es, pregunta lo técnico, propone y cierra con un siguiente paso.
- **Con talleres** sigue el guion del Cotizador.
- **Con clientes** registra la solicitud (fabricación o suministro), con sus archivos.
- **Ve la cuenta de quien escribe:** perfil incompleto, carrito y propuestas.
- **Aprende solo** (job `agente-mejora`, 7:13 de la mañana):
  - una IA revisora califica las pláticas de ayer y le deja hasta 6 lecciones que aplica desde ese momento;
  - a Telegram te llega el resumen: pláticas, calificación, solicitudes, registros y la peor plática para que la revises.
- **Da seguimiento:** si el cliente dejó de contestar hace unas 20 h, le escribe una vez retomando donde se quedó. Es dentro de las 24 h en que WhatsApp lo permite; `AGENTE_SEGUIMIENTO=off` lo apaga.

### Lo que el Agente hace en la plática

- **Cobra en el chat.** Arma el carrito con los productos de la tienda que pidió y manda la liga para pagar. Si es empresa, manda también la cotización en PDF con folio y 7 días de vigencia. Solo productos de la tienda.
- **Fotos y planos.** Reconoce productos por foto (por ejemplo un inserto con su código). De un plano en foto o PDF lee medidas y material, y de un DXF mide tamaño, corte y perforaciones. Con eso busca en la tienda o da el precio aproximado. `WHATSAPP_VER_ARCHIVOS=off` lo apaga.
- **Publicar productos.** Un taller con WhatsApp verificado escribe VENDER (o manda la foto) y el chat le pide lo que falta, redacta el texto y publica con su SÍ (`lib/producto-whatsapp.ts`). `PRODUCTO_WHATSAPP=0` lo apaga; `PRODUCTO_WHATSAPP_TOPE` (10) son los productos al día por taller.
- **Aviso a talleres.** Desde el 28 dic 2026, un correo por taller aprobado (30 al día) explica cómo publicar por WhatsApp (`lib/aviso-vender-whatsapp.ts`). `AVISO_VENDER_WHATSAPP=off` lo apaga.
- **Avísame cuando haya.** Si lo que quiere está agotado, le avisa por WhatsApp cuando vuelva a haber.
- **Dónde va su pedido.** Le dice el estado, la guía y el rastreo. Solo de la cuenta ligada a su número verificado.
- **Precios del taller.** Le pregunta máquina, costo, horas, sueldo, margen y materiales, y te los manda por Telegram para cargarlos en su Cotizador.
- **Agenda llamadas contigo** en tu Google Calendar. Necesita en el `.env` `GOOGLE_CALENDAR_ID`, `GOOGLE_SA_EMAIL` y `GOOGLE_SA_KEY`; el horario va en `AGENDA_HORARIO` (por omisión `1-5 10-18`). Sin eso, te avisa por Telegram para que llames tú.
- **Inglés.** Contesta en el idioma del cliente, atiende números de EE.UU. (+1) y usa las ligas de la tienda de EE.UU.
- **Recomienda y gana.** En el aviso de pedido entregado va su liga para recomendar, aparte de la calificación. `RECOMIENDA_WHATSAPP=off` la quita.
- **Ventas en el resumen de la mañana.** Compras con su monto, solicitudes y talleres de quienes platicaron con el Agente en los 7 días anteriores. Se cuenta con la base de datos.

### Notas de voz

- **Entiende audios:** el audio se pasa a texto y el Agente contesta como si lo hubieran escrito. Queda en la plática con 🎤.
- **Contesta con nota de voz** (después del texto con las ligas) cuando el cliente habló por audio o es el primer contacto de un taller.
- Voz más natural: ElevenLabs (`ELEVENLABS_API_KEY` y `ELEVENLABS_VOZ`). Sin eso usa la voz de RunPod de la Fábrica. `WHATSAPP_VOZ=off` apaga las notas de voz.

### Promociones por WhatsApp (`whatsapp-promo`)

Para cuidar el número:
- una cada 7 días por número como máximo;
- nada si en los últimos 3 días ya le llegó otro aviso o está platicando;
- después de 3 promociones sin respuesta ya no se le mandan;
- lunes a viernes de 10 a 18 h, máximo 10 al día (`WHATSAPP_PROMO_TOPE`);
- `WHATSAPP_PROMO=off` lo apaga.

### La plática en la cuenta del cliente

En «Mi WhatsApp con HETNA» (`/user/whatsapp`) el cliente ve su plática completa: lo que escribió, sus audios ya en texto, lo que contestó el Agente o el equipo y los avisos. Sólo la de su número verificado. Si el número pasa a otra cuenta, la nueva cuenta la ve desde ese momento.

## Límite que hay que cuidar

El plan gratis de Resend permite **100 correos al día**, y ahí también salen los de pedidos y contraseñas. Cada campaña tiene su tope diario:
- marketing: 80;
- métricas: 40;
- perfil: 60.

En un día con mucho movimiento pueden pasar de 100, y Resend dejaría de mandar los correos importantes. Con más de unos cientos de clientes y talleres registrados conviene pasar a un plan de pago de Resend o bajar los topes.
