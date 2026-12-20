# Indicaciones del dueño que faltan (revisión del 19 dic 2026)

Se revisaron todos los mensajes del dueño del 7 al 19 de diciembre y se compararon con lo que está en `main`.
"Verificado" quiere decir que se encontró el cambio en el historial o en el código. "Sin verificar" quiere decir que no se pudo comprobar desde aquí.
Nadie ha cortado, armado ni instalado físicamente las piezas que genera el diseñador.

## A. Pedido y todavía no hecho

| # | Indicación (fecha) | Estado |
|---|---|---|
| 1 | Un solo motor para Cuarto completo, Un mueble y Desde una foto: que lo diseñado en uno entre a los otros (18 dic) | Parcial. Comparten menú de 3 modos, exportación y PDF. Un mueble ya se mete al Cuarto completo con «Meterlo al Cuarto completo» (13 muebles con equivalente; ropero, cómoda, buró, closet, librero, etc.). Falta: cama, escritorio y los de negocio; y Desde una foto. El camino de vuelta (botón «Editar solo este mueble» en el Cuarto) está en la rama |
| 2 | Render del diseño (18 dic) | No hecho |
| 3 | Biblioteca de accesorios (refri, estufa, campana, sillas, mesas, islas, lámparas) con medidas editables y color por cosa (18 dic) | Parcial. Hay estufas, parrillas, campanas y 11 accesorios (refri, lavadora, mesas, sillas, banco, isla, sillón, sofá, lámpara de pie) con medidas y color editables y filtros. Falta la lámpara colgante |
| 4 | Filtros en todos los módulos de diseño: tipo, medida, marca, color, precio (18 dic) | Parcial. Hay filtros en la biblioteca de muebles y en las cajas. Faltan los demás |
| 5 | Proveedores que suben sus productos con ficha de diseño: manijas, fregaderos, electrodomésticos (18 dic) | Parcial. Está la ficha de herrajes (C1) y la de accesorios de proveedores (tienda y vendedor). Faltan fregaderos y manijas con ficha 3D y meter los accesorios de proveedor a la lista de compra |
| 6 | Marcar dónde van las bisagras (18 dic) | Hecho en el Frente del Cuarto completo (círculos de cazoleta Ø35 con leyenda). Falta verlas en el 3D |
| 7 | Agregar entrepaños donde se toque (18 dic) | Hecho. Repisas a la altura que se quiera (panel + Frente) y divisiones verticales con repisas por hueco. Falta tocar directo en el dibujo (hoy se hace desde el panel) |
| 8 | Paredes chuecas e inclinadas (18 dic) | Parcial. Medidas reales, zoclo y desplome con cifras por fila (cuánto se separa cada fila del muro y cuánto pierde el pasillo a la isla). Falta dibujar la inclinación en el 3D |
| 9 | Cobrar $50 por diseño (18 dic) | Hecho: el dueño decidió $50 (10 créditos) por cada diseño, también el mueble suelto. Regalo de bienvenida subido a 10 créditos. Falta decidir el paquete «Prueba» de 5 créditos (ya no alcanza para un diseño) |
| 10 | Que el visor 3D de todos los diseños se vea realista, como fast3d.fr y los configuradores de closet y cocina que el dueño mandó en captura (7 y 20 dic) | Pedido de nuevo el 20 dic (punto 10 del plan «Vista realista»): veta de madera por material, luz de estudio con sombras suaves y de contacto, fondo claro opcional (también para el PNG), manijas visibles y, después, contenido adentro (ropa en el clóset, libros en el librero). Sin librerías nuevas |
| 11 | Programa de pantalla completa, "como un programa" y no como página (16 y 17 dic) | Hecho en Cuarto completo. Falta revisar con el dueño si ya le gusta |

## B. Pedido y sin poder verificar desde este entorno

- Botón del Cotizador en el móvil, y que la app deje obtener los contactos del celular (9 dic). La app del Cotizador es otro repositorio.
- Talleres fundadores nuevos que no salían en la página de talleres (13 dic).
- Plantillas de empaque: logo oficial y una imagen del empaque ya cortado y armado (16 dic).
- Ejemplos en convertidor, vectorizador, grabado de foto y organizador de herramientas (16 dic). Hay un cambio que dice "ejemplos de un clic" en esas herramientas, pero falta confirmar que se vea en la página.

## C. Hecho (verificado en el historial)

- Liga de la cotización con anticipo y lo que resta por pagar (9 y 15 dic).
- Pestaña "En HETNA" (13 dic).
- Cazador de talleres y de plantas grandes (14 dic).
- Servicios CNC regresó al paso 1 (15 dic).
- Cuarto completo con colores por pieza, tablero y grosor del proyecto, estufas y campanas, zoclo, medidas reales de pared, mover y estirar arrastrando en 3D (18 dic).
- Un clic elige una pieza y doble clic elige el mueble (18 dic).
- Redirección de `/estudio-muebles` a `/cam/muebles`: un solo módulo (18 dic).
- 3 modos con PDF de presupuesto, planos y etiquetas (19 dic, en la rama, sin PR).

## Estrategia (en este orden)

1. **Cerrar lo que ya está en la rama:** pasar Thermos y abrir el PR de los 3 modos con PDF.
2. **Revisión con el dueño en pantalla (30 min):** recorrer la lista B y la fila 6, 7, 8 y 10 de la lista A en hojas reales. Así se separa lo que ya está de lo que de verdad falta. Se anota en este mismo archivo.
3. **Un mueble = un cuarto con un solo mueble** (fila 1). Es la base para que todo pase de un modo a otro. Después, que Desde una foto meta su mueble al cuarto.
4. **Biblioteca de accesorios con filtros** (filas 3 y 4): primero refri, mesas, sillas, islas y lámparas con medidas editables y color. Se usa la misma barra de filtros en todos los módulos.
5. **Proveedores** (fila 5): fichas de accesorios con modelo 3D sencillo, que salen en la biblioteca con su marca y se compran desde la lista de compra.
6. **Edición fina:** marcar bisagras en el dibujo, repisas y divisiones donde se toque, y la inclinación de las paredes (filas 6, 7 y 8).
7. **Render** (fila 2): primero una imagen PNG de buena calidad, luego trazado de rayos.
8. **Precio** (fila 9): el dueño decide el monto; el cambio es pequeño.
9. **Vista realista** (fila 10): se hace justo después de cerrar el camino de vuelta, porque la imagen es lo que decide la compra.

Cada paso sale en su propio PR, con su prueba en el navegador.
