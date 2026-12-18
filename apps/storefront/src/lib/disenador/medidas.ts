// Campo de medidas del Diseñar (como el cuadro de medidas de SketchUp o la línea de Rhino).
// Entiende lo que el usuario escribe y lo convierte en números; no toca el dibujo.
// Los números están en las unidades que el usuario ve (mm o pulgadas); quien llama los convierte.

export type Medida =
  | { tipo: "numero"; valor: number } // "50"  → una distancia (o un lado, o un radio)
  | { tipo: "par"; a: number; b: number } // "50,30" o "50x30" → dos medidas (X,Y o ancho×alto)
  | { tipo: "polar"; distancia: number; angulo: number } // "50<30" → distancia y ángulo en grados

const NUM = "(-?\\d+(?:\\.\\d+)?|-?\\.\\d+)"

/** Lee lo escrito en el campo. Devuelve null si no se entiende. */
export function leerMedida(texto: string): Medida | null {
  const t = texto.replace(/\s+/g, "").replace(/^@/, "").replace(/mm$|in$/i, "")
  if (!t) return null
  let m = t.match(new RegExp(`^${NUM}<${NUM}$`))
  if (m) return { tipo: "polar", distancia: Number(m[1]), angulo: Number(m[2]) }
  m = t.match(new RegExp(`^${NUM}[,;xX×*]${NUM}$`))
  if (m) return { tipo: "par", a: Number(m[1]), b: Number(m[2]) }
  m = t.match(new RegExp(`^${NUM}$`))
  if (m) return { tipo: "numero", valor: Number(m[1]) }
  return null
}

/** Desplazamiento (dx, dy) que pide una medida al mover.
 *  - un número: esa distancia hacia donde apunta `hacia` (vector desde el objeto al cursor);
 *    con `ejes` se queda en el eje horizontal o vertical más cercano.
 *  - dos números: dx, dy directos. - distancia<ángulo: en polar. */
export function desplazamiento(m: Medida, hacia: [number, number], ejes: boolean): [number, number] | null {
  if (m.tipo === "par") return [m.a, m.b]
  if (m.tipo === "polar") {
    const r = (m.angulo * Math.PI) / 180
    return [m.distancia * Math.cos(r), m.distancia * Math.sin(r)]
  }
  let [x, y] = hacia
  if (ejes) {
    if (Math.abs(x) >= Math.abs(y)) y = 0
    else x = 0
  }
  const largo = Math.hypot(x, y)
  if (largo < 1e-9) return null // sin dirección: hay que mover el cursor primero
  return [(x / largo) * m.valor + 0, (y / largo) * m.valor + 0] // + 0 evita el -0
}
