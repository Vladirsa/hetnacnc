// Separadores de libro con nombre (2D Studio › Fiestas, Día del Maestro): una tira con un
// barreno para el listón y el nombre grabado a lo largo, con una frase chica al lado
// ("Gracias, maestra") y un adorno abajo. Un nombre por renglón: sale un separador por
// cada uno, todos en el mismo archivo (para el regalo de todo el salón). El nombre va en
// la capa de grabado: en una tira angosta, un nombre calado se rompería. Pura (sin DOM).
import type { P } from "./geo2d"
import type { Fuente } from "./letreros"
import { letrasQueFaltan, textoEnCaja } from "./adornosApellido"
import { type ResultadoFiesta, armar, fallo, florecita } from "./fiestas"
import { caja, circulo, corazon, desplazarC, estrella, rect, restarC } from "./poligonos"

export type FormaSeparador = "recto" | "punta" | "arco"
export const FORMAS_SEPARADOR: { id: FormaSeparador; nombre: string }[] = [
  { id: "recto", nombre: "Recto" },
  { id: "punta", nombre: "Cola de listón" },
  { id: "arco", nombre: "Arco" },
]
export type AdornoSeparador = "ninguno" | "estrella" | "corazon" | "flor"
export const ADORNOS_SEPARADOR: { id: AdornoSeparador; nombre: string }[] = [
  { id: "ninguno", nombre: "Sin adorno" },
  { id: "estrella", nombre: "Estrella" },
  { id: "corazon", nombre: "Corazón" },
  { id: "flor", nombre: "Flor" },
]

export type OpcionesSeparador = {
  nombres: string[] // uno por separador
  frase: string // renglón chico al lado del nombre (vacío = sin frase)
  forma: FormaSeparador
  adorno: AdornoSeparador
  ancho: number // mm
  largo: number // mm
  barreno: number // mm de diámetro para el listón (0 = sin barreno)
}
export const SEPARADOR_INICIO: OpcionesSeparador = { nombres: ["Sofía", "Mateo"], frase: "Gracias, maestra", forma: "punta", adorno: "flor", ancho: 45, largo: 160, barreno: 5 }
export const MAX_SEPARADORES = 40
/** Margen del grabado a la orilla (mm). */
export const MARGEN_SEPARADOR = 4

const visible = (t: string) => t.replace(/[​-‍︀-️]/g, "").trim()

/** Silueta de la tira, de x ∈ [-W/2, W/2] y y ∈ [0, L] (y = L arriba, donde va el barreno). */
function tira(forma: FormaSeparador, W: number, L: number): P[] {
  const r = Math.min(4, W * 0.12)
  if (forma === "arco") {
    const R = W / 2
    const tapa: P[] = Array.from({ length: 49 }, (_, i) => { const t = (i / 48) * Math.PI; return [R * Math.cos(t), L - R + R * Math.sin(t)] as P })
    return desplazarC(desplazarC([[[R, 0], ...tapa, [-R, 0]] as P[]], -Math.min(r, 2)), Math.min(r, 2))[0]
  }
  if (forma === "punta") {
    // abajo en "cola de listón": una muesca en V
    const v = Math.min(W * 0.45, L * 0.12)
    const recto = desplazarC(desplazarC([rect(-W / 2, 0, W / 2, L)], -r), r)[0]
    return restarC([recto], [[[-W / 2 + r * 0.6, -1], [W / 2 - r * 0.6, -1], [0, v]] as P[]])[0]
  }
  return desplazarC(desplazarC([rect(-W / 2, 0, W / 2, L)], -r), r)[0]
}

/** Un separador (sin colocar). */
function unSeparador(fuente: Fuente, nombre: string, o: OpcionesSeparador): { corte: P[][]; grabado: P[][]; altoNombre: number } {
  const W = o.ancho, L = o.largo, m = MARGEN_SEPARADOR
  const sil = tira(o.forma, W, L)
  const corte = o.barreno > 0 ? restarC([sil], [circulo(0, L - Math.max(o.barreno, W * 0.18) - (o.forma === "arco" ? W * 0.12 : 0), o.barreno / 2, 32)]) : [sil]
  // zona del texto: de abajo (sobre la muesca y el adorno) hasta debajo del barreno
  const yBarreno = o.barreno > 0 ? L - Math.max(o.barreno, W * 0.18) - (o.forma === "arco" ? W * 0.12 : 0) - o.barreno / 2 - m : L - m - (o.forma === "arco" ? W * 0.3 : 0)
  const abajo = (o.forma === "punta" ? Math.min(W * 0.45, L * 0.12) : 0) + m + (o.adorno !== "ninguno" ? W * 0.55 : 0)
  const grabado: P[][] = []
  // adorno abajo, centrado
  const yA = (o.forma === "punta" ? Math.min(W * 0.45, L * 0.12) : 0) + m + W * 0.25
  const s = W * 0.42
  if (o.adorno === "estrella") grabado.push(estrella(0, yA, s * 0.5, s * 0.22, 5))
  else if (o.adorno === "corazon") grabado.push(corazon(0, yA, s, 24))
  else if (o.adorno === "flor") grabado.push(florecita(0, yA, s))
  // el texto se arma acostado (x a lo largo) y se gira para leerse de abajo hacia arriba
  const largoT = yBarreno - abajo, altoT = W - 2 * m
  const frase = visible(o.frase)
  const hFrase = frase ? altoT * 0.3 : 0, sep = frase ? altoT * 0.08 : 0
  const nom = textoEnCaja(fuente, nombre, { x0: 0, x1: largoT, y0: 0, y1: altoT - hFrase - sep })
  const fr = frase ? textoEnCaja(fuente, frase, { x0: 0, x1: largoT, y0: altoT - hFrase, y1: altoT }) : { pts: [] as P[][] }
  // girar 90° (x→y): el renglón de arriba (la frase) queda a la izquierda
  for (const c of [...nom.pts, ...fr.pts]) grabado.push(c.map(([x, y]) => [-(y - altoT / 2), abajo + x] as P))
  const k = nom.pts.length ? caja(nom.pts) : null
  return { corte, grabado, altoNombre: k ? Math.min(k.y1 - k.y0, k.x1 - k.x0) : 0 }
}

export function hacerSeparadores(fuente: Fuente, o: OpcionesSeparador): ResultadoFiesta {
  if (!(o.ancho >= 25 && o.ancho <= 100)) return fallo("El ancho va de 25 a 100 mm.")
  if (!(o.largo >= 100 && o.largo <= 300)) return fallo("El largo va de 100 a 300 mm.")
  if (!(o.largo >= o.ancho * 2)) return fallo("El largo debe ser al menos el doble del ancho.")
  if (!(o.barreno === 0 || (o.barreno >= 3 && o.barreno <= o.ancho * 0.35))) return fallo(`El barreno va de 3 a ${Math.floor(o.ancho * 0.35)} mm (0 = sin barreno).`)
  const nombres = o.nombres.map(visible).filter(Boolean)
  if (!nombres.length) return fallo("Escribe al menos un nombre.")
  const avisos: string[] = []
  if (nombres.length > MAX_SEPARADORES) avisos.push(`Sólo se usan los primeros ${MAX_SEPARADORES} nombres.`)
  const faltan = new Set<string>()
  const piezas: ResultadoFiesta["piezas"] = []
  let chicas = 0
  for (const n of nombres.slice(0, MAX_SEPARADORES)) {
    const f = letrasQueFaltan(fuente, n)
    if (Array.from(n).filter((ch) => ch.trim()).every((ch) => f.includes(ch))) return fallo(`La letra no trae ${f.join(" ")}: escribe el texto con letras o elige otra letra.`)
    f.forEach((ch) => faltan.add(ch))
    const sep = unSeparador(fuente, n, o)
    if (sep.altoNombre < 6) chicas++
    piezas.push({ nombre: n, ...sep })
  }
  const frase = visible(o.frase)
  if (frase) {
    const f = letrasQueFaltan(fuente, frase)
    if (Array.from(frase).filter((ch) => ch.trim()).every((ch) => f.includes(ch))) return fallo(`La letra no trae ${f.join(" ")}: escribe el texto con letras o elige otra letra.`)
    f.forEach((ch) => faltan.add(ch))
  }
  if (faltan.size) avisos.push(`La letra no trae: ${[...faltan].join(" ")}. Quítalos o elige otra letra.`)
  if (chicas) avisos.push(`En ${chicas} separador${chicas === 1 ? "" : "es"} el nombre queda de menos de 6 mm: con nombres largos conviene un separador más largo o más ancho.`)
  avisos.push("Corta la silueta y graba el nombre. En MDF de 3 mm o acrílico; el listón pasa por el barreno.")
  return armar(piezas, avisos)
}
