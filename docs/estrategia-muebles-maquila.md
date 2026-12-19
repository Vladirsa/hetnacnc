# Estrategia: diseño de muebles → maquila en su ciudad (dic 2026)

Meta: el cliente diseña su cocina en el laboratorio CAM y en un clic la manda a
maquilar. Ve talleres de su ciudad ordenados por cercanía y calificación, elige
uno y lo cortan cerca. HETNA cobra por el diseño, por la venta y por la
publicidad de proveedores.

> Nadie ha cortado, armado ni instalado físicamente las piezas que genera el
> programa. Antes de vender en serio: cortar y armar una cocina piloto con un taller.

## Ya está (en la rama, sin PR)
- Cuarto completo:
  - un clic elige una pieza y doble clic elige el mueble;
  - color por pieza y por mueble; quitar o regresar piezas;
  - mover y estirar muebles arrastrando en el 3D;
  - 14 colores más de melamina.
- Mandar a maquilar:
  - el proyecto va acomodado en hojas, un DXF por hoja (melamina 2440 × 1830, HDF/MDF 2440 × 1220); con más de 5 hojas va en un ZIP;
  - el estimado se calcula con las hojas reales y dice qué incluye y qué no;
  - botón "Mandar a maquilar" directo en Cuarto completo.
- /cotizar: la columna lateral ya no queda vacía. Lleva anuncios, productos de la tienda, talleres de la red y "¿Tienes taller?". Va fija mientras se llena el formulario.

## Fase A — Que la cocina se pueda fabricar de verdad (2–3 semanas)
1. **Cocina piloto**: cortar y armar 1 cocina real con un taller y corregir lo que falle (barrenos, holguras, cantos).
2. **Herrajes y barrenos en Cuarto completo**: escoger el herraje (minifix, confirmat, Rafix, tornillo o uno propio) para todo el proyecto y por mueble. La biblioteca de "Un mueble" ya existe; falta conectarla.
3. **Etiquetas por pieza** (número + QR) en el DXF y en la lista de corte, para armar sin confundirse.
4. **Tapacanto por orilla** y metros de canto en el estimado.
5. **Material y grosor por proyecto**: MDF, triplay y madera; 12, 15 y 18 mm (hoy está fijo en 16).

## Fase B — Que el cliente compre y el taller cobre (2 semanas)
1. **Estimado completo, por partes**: corte + tablero (hoy), canto, herrajes, armado, instalación y flete, cada uno como opción que el taller cotiza.
2. **Talleres rankeados en su ciudad**:
   - ordenar por cercanía (código postal), calificación, tiempo de respuesta y trabajos terminados;
   - insignia "Hace cocinas";
   - precio "desde" por hoja cortada.
3. **Elegir y pagar dentro de HETNA** con anticipo y saldo contra entrega; reseña obligatoria al cerrar.
4. **Cobro del diseño**: diseñar gratis y pagar $50 al exportar o mandar el proyecto. También el mueble suelto: $50 (decisión del dueño). Plan mensual para talleres.

## Fase C — Marketplace de proveedores (3–4 semanas)
1. Proveedores (portal `/seller`) suben "fichas de diseño": manijas, fregaderos, electrodomésticos y melaminas de marca, con medidas y modelo 3D sencillo.
2. Esas fichas salen en la biblioteca del diseñador, con filtros por marca, precio y medida.
3. **Lista de compra → carrito**: los herrajes y accesorios del diseño se compran en un clic; HETNA cobra comisión.
   - **Hecho (C3, primera parte):** en «Piezas y descarga», «Compra los herrajes en HETNA» busca cada renglón de la lista en la tienda (una palabra por búsqueda, y el título o la variante deben traer las palabras clave y la medida), toma la oferta más barata que se puede comprar y calcula cuántos paquetes cubren lo del diseño («bolsa de 100», «rollo de 50 m»). Se ajustan las cantidades y se agrega todo al carrito; la línea lleva `origen: disenador-muebles`. Lo que no hay en la tienda se lista aparte. Reglas en `apps/storefront/src/lib/generador/comprasTienda.ts`.
   - **Hecho (C1, herrajes):** en la página del producto del portal `/seller`, «Ficha para el diseñador de muebles» deja al taller marcar qué herraje es (17 tipos), la medida si aplica (largo de corredera o de pija, alto de pata) y cuántas piezas, pares o metros trae cada presentación. Se guarda en `offer.metadata.ficha_herraje`; `GET /store/herrajes-diseno` las da a la tienda, y «Compra los herrajes en HETNA» las prefiere sobre el título y usa sus piezas para la cantidad. Tipos en `packages/api/src/lib/ficha-herraje.ts` (la tienda tiene la misma lista en `comprasTienda.ts`).
   - Falta de C1: fichas de accesorios con modelo 3D (fregaderos, electrodomésticos, melaminas con su color) para usarlas dentro del diseño, no sólo en la lista de compra.
4. Publicidad pagada: espacio en /cotizar, en el diseñador y en "De la tienda para tu proyecto".

## Fase D — Diseño más rápido y vistoso (continuo)
1. Un solo motor para los 3 modos (Cuarto, Un mueble, Desde una foto), con la misma exportación.
2. Editar pieza por pieza dentro del cuarto: agregar repisas o divisiones donde se toque.
3. Biblioteca de accesorios (refri, sillas, mesas, lámparas) con filtros.
4. Render: PNG de alta calidad primero, luego trazado de rayos.
5. Vista explotada, "optimizar" y "exportar partes" (como los plugins de carpintería).
6. Traducir el diseñador al inglés.

## Marketing automatizado (en paralelo)
- Cada diseño mandado → correo y WhatsApp automáticos: "tu cocina ya está con 3 talleres de tu ciudad".
- Video corto automático del 3D girando, para redes del cliente y de HETNA.
- Campaña local por ciudad, donde haya talleres afiliados: "Diseña tu cocina gratis, te la cortan en <ciudad>".
- Reactivar diseños guardados sin mandar (a los 3 y 10 días). Hecho: el correo y el WhatsApp abren el diseño exacto (`?abrir=`), invitan a maquilarlo y a comprar herrajes, y no se mandan si el cliente ya descargó, sacó presupuesto o pidió cotización. Límite: las descargas incluidas en un plan no dejan rastro y no se detectan.

## Cómo medimos
- Diseños empezados → mandados a maquilar (%).
- Solicitudes con al menos 2 propuestas en 48 h.
- Propuestas aceptadas y pagadas.
- Ingreso por diseño, comisión y publicidad.

## Orden recomendado
A1 → A2 → B2 → B1 → B4 → C1–C3 → D, con el marketing desde ya.
