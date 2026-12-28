// Precios de referencia del canto y de los herrajes de Muebles: con ellos un taller puede cotizar
// desde su primer diseño. El precio que ponga el taller siempre manda.
//
// De dónde salen: precios de tienda en México vistos en línea el 27 de diciembre de 2026
// (Mercado Libre, Amazon, Home Depot, tlapalerías), bajados a sin IVA y redondeados. Van en un solo
// lugar para cambiarlos sin buscar en la app. Lo que no está aquí sigue saliendo «sin precio».

/** Canto de PVC de 19 mm, por metro (MXN, sin IVA). */
export const CANTO_METRO = 5

/** Por como se llama en la lista de compra (componentes.ts); pesos sin IVA por lo que dice cada renglón. */
const HERRAJES: [RegExp, number][] = [
  [/^Bisagra de cazoleta 35 mm/, 12],
  [/^Jaladera$/, 25],
  // el precio visto es el del par de 50 cm; las más cortas cuestan igual o menos
  [/^Corredera telescópica de (250|300|350|400|450|500) mm \(par\)$/, 100],
  // la de 55 no se encontró en tiendas: es la de 50 más un 10 % por lo largo
  [/^Corredera telescópica de 550 mm \(par\)$/, 110],
  [/^Escuadra de fijación para cubierta$/, 4],
  [/^Pija para madera 3\.5 × (10|13|16) mm/, 0.5],
  // la lista pide UNA CAJA (100 tornillos), no un tornillo: lo mismo que el de la biblioteca de herrajes, $0.40 cada uno
  [/^Tornillo para madera 4 × 40$/, 40],
  // pija de 1/4 × 3 1/2 ($1.10), rondana y taquete de 3/8 ($1.60 a $3.50)
  [/^Tornillo de pared 1\/4 × 3 1\/2 in con taquete/, 4],
  [/^Tornillo de pared 1\/4 × 2 in con taquete/, 3],
  // paquete de 100 en $299 con IVA
  [/^Tornillo de unión M4/, 3],
  [/^Escuadra de 1 1\/2 in contra volteo$/, 5],
  [/^Tubo de closet de 1 in con 2 soportes$/, 90],
]

/** El precio de referencia de una compra del mueble (0: no hay, el taller pone el suyo). */
export function precioHerrajeReferencia(nombre: string): number {
  return HERRAJES.find(([cual]) => cual.test(nombre))?.[1] ?? 0
}
