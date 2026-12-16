// Dibujos isométricos sencillos (madera) para las tarjetas de ejemplos del Estudio 2D
// cuando no hay foto: cajas con juntas y muebles de melamina. Sin hooks (sirve en servidor).
// Cada figura es una lista de bloques que se pintan en el orden dado (de atrás hacia adelante).

export type FiguraEjemplo =
  | "caja-tapa"
  | "caja-bisagra"
  | "organizador"
  | "cajonera"
  | "charola"
  | "caja-corrediza"
  | "gabinete"
  | "closet"
  | "librero"
  | "mueble-tv"

// [x, y, z, ancho, fondo, alto, oscuro?]  (oscuro = jaladera)
type Bloque = [number, number, number, number, number, number, boolean?]

// Caja abierta de paredes delgadas: fondo, atrás, izquierda, derecha, frente
function abierta(x: number, y: number, z: number, w: number, d: number, h: number, t = 0.5): Bloque[] {
  return [
    [x, y, z, w, d, t],
    [x, y, z, w, t, h],
    [x, y + t, z, t, d - 2 * t, h],
    [x + w - t, y + t, z, t, d - 2 * t, h],
    [x, y + d - t, z, w, t, h],
  ]
}

const FIGURAS: Record<FiguraEjemplo, Bloque[]> = {
  "caja-tapa": [[0, 0, 0, 10, 7, 5], [-0.3, -0.3, 6.4, 10.6, 7.6, 1.2]],
  "caja-bisagra": [[0.2, -0.6, 4.6, 9.6, 0.5, 6.6], ...abierta(0, 0, 0, 10, 7, 5)],
  organizador: [
    [0, 0, 0, 12, 9, 0.4],
    [0, 0, 0, 12, 0.4, 2.4],
    [0, 0.4, 0, 0.4, 8.2, 2.4],
    [5.8, 0.4, 0, 0.4, 8.2, 2.4],
    [0.4, 4.3, 0, 5.4, 0.4, 2.4],
    [6.2, 4.3, 0, 5.4, 0.4, 2.4],
    [11.6, 0.4, 0, 0.4, 8.2, 2.4],
    [0, 8.6, 0, 12, 0.4, 2.4],
  ],
  cajonera: [
    [0, 0, 0, 10, 0.5, 6],
    [0, 0, 0, 0.5, 8, 6],
    [0, 0, 0, 10, 8, 0.5],
    ...abierta(0.7, 3.5, 0.7, 8.6, 7, 3.8, 0.4),
    [0.5, 10.5, 0.5, 9, 0.5, 4.4],
    [4.2, 11, 2.3, 1.6, 0.4, 0.6, true],
    [9.5, 0, 0, 0.5, 8, 6],
    [0, 0, 5.5, 10, 8, 0.5],
  ],
  charola: [
    ...abierta(0, 0, 0, 14, 9, 1.8),
    [-1, 3.5, 1, 1, 2, 0.5, true],
    [14, 3.5, 1, 1, 2, 0.5, true],
  ],
  "caja-corrediza": [...abierta(0, 0, 0, 13, 4.5, 3), [4, 0, 3, 13, 4.5, 0.35]],
  gabinete: [
    [0.6, 0, 0, 7.8, 5.4, 1],
    [0, 0, 1, 9, 6, 7.4],
    [0.2, 6, 1.3, 4.2, 0.25, 6.8],
    [4.6, 6, 1.3, 4.2, 0.25, 6.8],
    [3.6, 6.25, 6.4, 0.3, 0.25, 1.2, true],
    [5.1, 6.25, 6.4, 0.3, 0.25, 1.2, true],
    [-0.3, -0.3, 8.4, 9.6, 6.9, 0.6],
  ],
  closet: [
    [0, 0, 0, 10, 6, 17],
    [0.2, 6, 0.3, 4.7, 0.25, 16.4],
    [5.1, 6, 0.3, 4.7, 0.25, 16.4],
    [4.2, 6.25, 7, 0.3, 0.25, 2.4, true],
    [5.5, 6.25, 7, 0.3, 0.25, 2.4, true],
  ],
  librero: [
    [0, 0, 0, 9, 0.4, 14],
    [0, 0, 0, 9, 5, 0.6],
    [0.5, 0.4, 4.4, 8, 4.6, 0.4],
    [0.5, 0.4, 8.8, 8, 4.6, 0.4],
    [1.2, 0.8, 0.6, 0.9, 3.4, 3.2, true],
    [2.2, 0.8, 0.6, 0.7, 3.4, 2.8, true],
    [1.2, 0.8, 4.8, 0.8, 3.4, 3.4, true],
    [0, 0, 0, 0.5, 5, 14],
    [8.5, 0, 0, 0.5, 5, 14],
    [0, 0, 13.4, 9, 5, 0.6],
  ],
  "mueble-tv": [
    [0, 0, 0.8, 18, 5, 4.4],
    [0.6, 0.4, 0, 16.8, 4.2, 0.8],
    [0.2, 5, 1, 5.6, 0.25, 4],
    [12.2, 5, 1, 5.6, 0.25, 4],
    [5.3, 5.25, 2.7, 0.3, 0.25, 0.8, true],
    [12.4, 5.25, 2.7, 0.3, 0.25, 0.8, true],
  ],
}

const COS = 0.866
const SEN = 0.5
const iso = (x: number, y: number, z: number): [number, number] => [(x - y) * COS, (x + y) * SEN - z]

export function DibujoEjemplo({ figura, className }: { figura: FiguraEjemplo; className?: string }) {
  const bloques = FIGURAS[figura]
  const caras: { pts: [number, number][]; fill: string }[] = []
  for (const [x, y, z, w, d, h, oscuro] of bloques) {
    const arriba: [number, number][] = [iso(x, y, z + h), iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x, y + d, z + h)]
    const derecha: [number, number][] = [iso(x + w, y, z), iso(x + w, y + d, z), iso(x + w, y + d, z + h), iso(x + w, y, z + h)]
    const frente: [number, number][] = [iso(x, y + d, z), iso(x + w, y + d, z), iso(x + w, y + d, z + h), iso(x, y + d, z + h)]
    caras.push({ pts: frente, fill: oscuro ? "#6B5238" : "#D9B27C" })
    caras.push({ pts: derecha, fill: oscuro ? "#4E3B27" : "#C49561" })
    caras.push({ pts: arriba, fill: oscuro ? "#86684A" : "#EBCFA3" })
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const c of caras)
    for (const [px, py] of c.pts) {
      if (px < minX) minX = px
      if (py < minY) minY = py
      if (px > maxX) maxX = px
      if (py > maxY) maxY = py
    }
  const pad = 0.8
  const vb = `${(minX - pad).toFixed(2)} ${(minY - pad).toFixed(2)} ${(maxX - minX + 2 * pad).toFixed(2)} ${(maxY - minY + 2 * pad).toFixed(2)}`
  return (
    <svg viewBox={vb} className={className} aria-hidden="true" focusable="false">
      {caras.map((c, i) => (
        <polygon
          key={i}
          points={c.pts.map(([px, py]) => `${px.toFixed(2)},${py.toFixed(2)}`).join(" ")}
          fill={c.fill}
          stroke="#7A5A34"
          strokeWidth={0.12}
          strokeLinejoin="round"
        />
      ))}
    </svg>
  )
}
