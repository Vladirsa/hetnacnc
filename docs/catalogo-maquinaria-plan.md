# Catálogo de maquinaria CNC en HETNA — plan de construcción

> Basado en la especificación "Catálogo de maquinaria CNC en HETNA: categorías,
> fichas técnicas, etiquetas, comparador e invitación a vendedores" (doc de
> Claude). Este archivo es el plan de ejecución para construirlo en el código
> de `hetnacnc` (marketplace Mercur/MedusaJS).

## Resumen ejecutivo

Hoy HETNA conecta talleres que ofrecen servicios de corte/maquinado. Este
catálogo agrega una segunda categoría de oferta: **máquinas CNC nuevas y
usadas** (routers, láser, plasma, tornos, fresadoras) que venden distribuidores
y fabricantes. Es un comparador estilo Mercado Libre: varios vendedores pueden
listar el mismo modelo, el comprador compara hasta 4 lado a lado, y cada
"Cotizar con este vendedor" dispara un lead hacia el mismo stack de n8n que ya
usamos para prospección (webhook `hetna-lead-maquina`).

## Por qué conviene (filtro económico)

- Genera ingresos: nuevo tipo de oferta, nuevo tipo de vendedor (distribuidor),
  pago por contacto a futuro.
- Aumenta retención de vendedores: a un distribuidor que ya nos da sus 20
  modelos le cuesta más irse que a uno con un solo anuncio.
- Aumenta tráfico SEO: páginas por categoría+ciudad y por etiqueta son nuevas
  superficies de búsqueda que hoy no cubrimos (hoy solo cubrimos "talleres
  CNC en [ciudad]", no "router CNC 1325 usado").

## Fases (para no romper nada del marketplace en vivo)

| Fase | Qué incluye | Riesgo |
|---|---|---|
| 1. Datos | Categorías/subcategorías de máquina, atributos por categoría, rol "Distribuidor" | Bajo — solo agrega tablas/atributos, no toca lo existente |
| 2. Alta de oferta | Formulario guiado por categoría + carga masiva por Excel | Bajo |
| 3. Páginas públicas | `/mx/maquinas`, ficha de modelo, categoría+ciudad, etiquetas | Medio — nuevas rutas, no tocan las de talleres |
| 4. Comparador | Hasta 4 modelos lado a lado, bloque "compara con parecidas" | Medio |
| 5. SEO | Schema.org Product/Offer/AggregateRating, sitemap, metadatos | Bajo |
| 6. Lead a vendedor | Botón "Cotizar con este vendedor" → webhook n8n con header `x-hetna-token` | Bajo — ya existe el patrón (prospectos) |

## Categorías de máquina (árbol inicial)

- Router CNC (madera/plástico, madera/metal, grabado)
- Láser CO2 / Láser fibra
- Plasma CNC
- Torno CNC
- Fresadora CNC
- Impresora 3D industrial

Cada categoría define su propia ficha técnica (campos obligatorios/opcionales:
área de trabajo, potencia, tipo de control, marca de controlador, año,
condición nuevo/usado, precio, ubicación, fotos, video).

## Modelo de vendedor: "Distribuidor"

Rol nuevo junto al de taller. Alta guiada paso a paso o carga masiva vía
Excel (mismo patrón que ya usan otros marketplaces de maquinaria). Modelo de
precio recomendado: **gratis para empezar + pago por contacto**, con promoción
ya decidida de primeros 6 meses gratis para los primeros 20 distribuidores
que se den de alta — esto va en el correo de invitación.

## Siguiente paso concreto

Este repo (`hetnacnc`) tiene desarrollo activo simultáneo (varios PRs se
fusionan el mismo día, incluyendo uno justo ahora mientras se preparaba este
plan — PR #601). La Fase 1 (modelo de datos de Mercur/Medusa: nuevas
categorías de producto, atributos, rol de vendedor) es un cambio de esquema
que conviene construir en la sesión de terminal donde ya se está trabajando
el resto del sitio, para evitar choques de código con cambios que se están
subiendo en paralelo. Esta sesión de chat puede seguir con la Fase 5 (SEO) y
la Fase 6 (conexión del botón de cotización a n8n) una vez que la Fase 1 y 3
ya existan en el código.
