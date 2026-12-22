# Estrategia de marketing con Muse

Muse trabaja **fuera** de nuestros canales: grupos de Facebook, comunidades y foros donde ya están los talleres y los clientes. Lo propio (página de Facebook, Instagram, Telegram, LinkedIn, YouTube) lo sigue llevando el Social Hub (ver `plan-redes-11-nov-2026.md` y `pendientes-marketing.md`). Esta estrategia no los reemplaza: reparte el trabajo.

No trae cifras inventadas. Todo lo que se mide sale de `/api/muse/informe-tecnico` y `/api/muse/registro`; las metas se fijan **después** de dos semanas de línea base.

## 1. A quién le hablamos y qué le ofrecemos

| Público | Qué busca | Qué le damos (todo verificable en el sitio) | Pieza de Muse |
|---|---|---|---|
| **Talleres CNC, láser, plasma, 3D** | Trabajo sin pagar publicidad | Solicitudes reales de clientes, que cotizan gratis registrándose. Comisión de 1% los primeros 3 meses (6 meses para fundadores) y 5% después; en licitaciones, 1% y 5% más la comisión del procesador de pago, que corre por cuenta del taller | `solicitudes` (tipo taller) |
| **Proveedores de herramienta y material** | Compradores | Solicitudes de suministro: el cliente pide cotización de herramienta o material | `solicitudes` (tipo proveedor) |
| **Clientes y aficionados** | Resolver una pieza o un diseño | Herramientas del diseñador que se prueban en el navegador, y la cotización con taller | `contenido` (herramientas) |
| **Comunidad técnica** | Aprender | Artículos y guías del blog del foro | `contenido` (artículos) |

Lo que **nunca** se dice: precios, descuentos, calificaciones o casos de éxito que no estén en el sitio. Cualquier promoción debe ser real y vigente (PROFECO).

## 2. Cómo se reparte el trabajo

1. **Dar antes de pedir.** La mayoría de las piezas son herramientas y artículos útiles; las solicitudes se alternan con ellas. En cada grupo, de cada 3 publicaciones, a lo más 1 es una solicitud.
2. **Una publicación por grupo al día**, con 3 minutos entre una y otra, y sólo en grupos cuyas reglas lo permiten. Estos topes los manda el servidor en `reglas`.
3. **Por estado primero.** Las solicitudes llaman al taller del estado del cliente; después se abren a grupos nacionales.
4. **Contestar comentarios rápido** con la invitación fija del prompt, sin datos del cliente.
5. **Todo se registra** (`/api/muse/registro`): qué, dónde, cuándo y si salió, se omitió o lo bloquearon. Un grupo que bloquea dos veces se deja de usar.

## 3. Calendario semanal (propuesta; ajustar con la línea base)

| Día | Pieza principal |
|---|---|
| Lunes | Informe semanal de Muse al dueño, con `/api/muse/registro?dias=7` y el informe técnico |
| Martes | Solicitudes abiertas a talleres, grupos del estado del cliente |
| Miércoles | Herramienta del diseñador, grupos de aficionados y diseño |
| Jueves | Solicitudes de proveedor y de taller, grupos nacionales |
| Viernes | Artículo o guía del blog, grupos técnicos |
| Primer lunes del mes | Anuncio «HETNA CNC en números», una vez por grupo |

## 4. Qué se mide y de dónde

Todo está en `/api/muse/informe-tecnico` (comparación de 30 días contra los 30 anteriores):

| Indicador | Campo | Para qué sirve |
|---|---|---|
| Solicitudes nuevas y su origen | `embudo_30_dias.*.solicitudes`, `origenes` | Si los grupos traen clientes |
| Solicitudes con propuesta y tiempo a la primera propuesta | `con_propuesta`, `horas_primera_propuesta` | Si los talleres responden |
| Talleres activos y nuevos | `talleres_activos`, `sitio_7_dias.talleres_nuevos` | Si las solicitudes traen talleres |
| Uso de herramientas | `herramientas_7_dias`, `herramientas_30_dias` | Qué herramienta mostrar más |
| Publicaciones por red y grupo | `/api/muse/registro` | Dónde publicar y dónde dejar de hacerlo |

Reglas de lectura: una publicación "funcionó" sólo si, en los 7 días siguientes, subió el origen correspondiente en `origenes` o las vistas de su herramienta. Sin eso, es ruido.

## 5. Orden de arranque

1. **Semana 0** (el dueño): fusionar los PR de Muse, crear `MUSE_TOKEN` en `packages/api/.env`, pegar el prompt actualizado (`muse-prompt-grupos.md`) y quitarle a Muse el acceso al panel.
2. **Semanas 1 y 2**: sólo solicitudes y herramientas en 10 grupos, con el registro encendido. Sin metas: sólo línea base.
3. **Semana 3**: con la línea base, se fijan metas por indicador y se descartan los grupos que no dieron nada.
4. **Después**: añadir artículos y una segunda red (LinkedIn para proveedores y compradores industriales; Reddit sólo con aportes técnicos, sin tono de anuncio).

## 6. Pendiente de decidir por el dueño

- Qué grupos de Facebook usar primero (Muse sólo publica en los que el dueño apruebe).
- Si Muse puede mandar el aviso de registro (`POST`); si no, el resumen del lunes lo arma él.
- Qué hacer con un grupo que bloquee: avisar al dueño o dejarlo.
- Si se agrega una pieza fija para talleres ("regístrate gratis y cotiza") con la liga de registro vigente, además de las solicitudes.
