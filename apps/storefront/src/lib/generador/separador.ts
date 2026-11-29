// Separadores de libro con nombre (2D Studio › Fiestas, Día del Maestro): una tira con un
// barreno para el listón y el nombre grabado a lo largo, con una frase chica al lado
// ("Gracias, maestra") y un adorno abajo. Un nombre por renglón: sale un separador por
// cada uno, todos en el mismo archivo (para el regalo de todo el salón). El nombre va en
// la capa de grabado: en una tira angosta, un nombre calado se rompería. Pura (sin DOM).
import type { P } from "./geo2d"
import type { Fuente } from "./letreros"
import { avisoFaltan, revisarLetras, textoEnCaja, visible } from "./adornosApellido"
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

/** Muesca en V de la forma "punta" (mm de alto). */
const muesca = (o: OpcionesSeparador) => (o.forma === "punta" ? Math.min(o.ancho * 0.45, o.largo * 0.12) : 0)
/** Altura del centro del barreno. */
const yBarreno = (o: OpcionesSeparador) => o.largo - Math.max(o.barreno, o.ancho * 0.18) - (o.forma === "arco" ? o.ancho * 0.12 : 0)
/** El barreno más grande para el ancho (mm, con un decimal). */
export const barrenoMaximo = (ancho: number) => Math.floor(ancho * 3.5 + 1e-9) / 10

/** Silueta de la tira, de x ∈ [-W/2, W/2] y y ∈ [0, L] (y = L arriba, donde va el barreno). */
function tira(o: OpcionesSeparador): P[] {
  const W = o.ancho, L = o.largo, r = Math.min(4, W * 0.12)
  if (o.forma === "arco") {
    const R = W / 2
    const tapa: P[] = Array.from({ length: 49 }, (_, i) => { const t = (i / 48) * Math.PI; return [R * Math.cos(t), L - R + R * Math.sin(t)] as P })
    return desplazarC(desplazarC([[[R, 0], ...tapa, [-R, 0]] as P[]], -Math.min(r, 2)), Math.min(r, 2))[0]
  }
  const recto = desplazarC(desplazarC([rect(-W / 2, 0, W / 2, L)], -r), r)[0]
  // abajo en "cola de listón": una muesca en V
  if (o.forma === "punta") return restarC([recto], [[[-W / 2 + r * 0.6, -1], [W / 2 - r * 0.6, -1], [0, muesca(o)]] as P[]])[0]
  return recto
}

/** Lo que es igual en todos los separadores: la silueta con el barreno, el adorno, la frase y la zona del nombre. */
function comun(fuente: Fuente, o: OpcionesSeparador) {
  const W = o.ancho, m = MARGEN_SEPARADOR
  const sil = tira(o)
  const corte = o.barreno > 0 ? restarC([sil], [circulo(0, yBarreno(o), o.barreno / 2, 32)]) : [sil]
  // zona del texto: de arriba del adorno (y la muesca) hasta debajo del barreno
  // (en el arco, no más arriba de donde empieza la curva: ahí la tira ya es más angosta)
  const techo = Math.min(o.barreno > 0 ? yBarreno(o) - o.barreno / 2 - m : o.largo - m, o.forma === "arco" ? o.largo - W / 2 : Infinity)
  const piso = muesca(o) + m + (o.adorno !== "ninguno" ? W * 0.55 : 0)
  const fijo: P[][] = []
  // adorno abajo, centrado
  const yA = muesca(o) + m + W * 0.25, s = W * 0.42
  if (o.adorno === "estrella") fijo.push(estrella(0, yA, s * 0.5, s * 0.22, 5))
  else if (o.adorno === "corazon") fijo.push(corazon(0, yA, s, 24))
  else if (o.adorno === "flor") fijo.push(florecita(0, yA, s))
  // el texto se arma acostado (x a lo largo, y a lo ancho) y se gira para leerse de abajo hacia
  // arriba; el renglón de arriba (la frase) queda a la izquierda
  const largoT = techo - piso, altoT = W - 2 * m
  const frase = visible(o.frase)
  const hFrase = frase ? altoT * 0.3 : 0, sep = frase ? altoT * 0.08 : 0
  const girar = (cs: P[][]) => cs.map((c) => c.map(([x, y]) => [-(y - altoT / 2), piso + x] as P))
  if (frase) fijo.push(...girar(textoEnCaja(fuente, frase, { x0: 0, x1: largoT, y0: altoT - hFrase, y1: altoT }).pts))
  return { corte, fijo, cajaNombre: { x0: 0, x1: largoT, y0: 0, y1: altoT - hFrase - sep }, girar }
}

export function hacerSeparadores(fuente: Fuente, o: OpcionesSeparador): ResultadoFiesta {
  if (!(o.ancho >= 25 && o.ancho <= 100)) return fallo("El ancho va de 25 a 100 mm.")
  if (!(o.largo >= 100 && o.largo <= 300)) return fallo("El largo va de 100 a 300 mm.")
  if (!(o.largo >= o.ancho * 2)) return fallo("El largo debe ser al menos el doble del ancho.")
  if (!(o.barreno === 0 || (o.barreno >= 3 && o.barreno <= barrenoMaximo(o.ancho)))) return fallo(`El barreno va de 3 a ${barrenoMaximo(o.ancho)} mm (0 = sin barreno).`)
  const todos = o.nombres.map(visible).filter(Boolean)
  if (!todos.length) return fallo("Escribe al menos un nombre.")
  const frase = revisarLetras(fuente, [o.frase])
  if (frase.error) return fallo(frase.error)
  // un nombre sin ninguna letra que la tipografía traiga se salta (con aviso), sin tumbar los demás
  const avisos: string[] = []
  const sinLetras = todos.filter((n) => revisarLetras(fuente, [n]).error)
  const nombres = todos.filter((n) => !sinLetras.includes(n)).slice(0, MAX_SEPARADORES)
  if (!nombres.length) return fallo(revisarLetras(fuente, [todos[0]]).error!)
  if (sinLetras.length) avisos.push(`Se saltaron porque la letra no trae ninguna de sus letras: ${sinLetras.join(", ")}.`)
  const letras = revisarLetras(fuente, [o.frase, ...nombres])
  if (todos.length - sinLetras.length > MAX_SEPARADORES) avisos.push(`Sólo se usan los primeros ${MAX_SEPARADORES} nombres.`)
  const c = comun(fuente, o)
  let chicas = 0
  const piezas: ResultadoFiesta["piezas"] = nombres.map((n) => {
    const nom = textoEnCaja(fuente, n, c.cajaNombre)
    // (el alto de las letras: en el texto acostado es lo que mide en y)
    const k = nom.pts.length ? caja(nom.pts) : null
    if (!k || k.y1 - k.y0 < 6) chicas++
    return { nombre: n, corte: c.corte, grabado: [...c.fijo, ...c.girar(nom.pts)] }
  })
  if (letras.faltan.length) avisos.push(avisoFaltan(letras.faltan))
  if (chicas) avisos.push(chicas === 1 ? "En 1 separador el nombre queda de menos de 6 mm: con nombres largos conviene un separador más largo o más ancho." : `En ${chicas} separadores el nombre queda de menos de 6 mm: con nombres largos conviene un separador más largo o más ancho.`)
  avisos.push("Corta la silueta y graba el nombre. En MDF de 3 mm o acrílico; el listón pasa por el barreno.")
  // en filas de 10: una sola fila de 40 no cabe en ninguna cama láser
  return armar(piezas, avisos, false, 6, 10)
}
