// Texto → contornos cerrados en mm (mayúsculas de 20 mm), con las letras que se enciman ya
// unidas: listos para extruir. Lo usan las fundas de celular y los modelos 3D con nombre.
import { cajaDe, moverC } from "./contornos"
import { CELDA_LETRA, type DibujoNombre, letrasDeDosNombres, renglonesDe } from "./dibujosNombre"
import { type Fuente, letrasQueFaltan, textoACurvas, visible } from "./letreros"
import { aplanar } from "./llaveros"
import { figura } from "./texturizador"
import { unirContornos } from "./unirContornos"
import type { P } from "./vectores"

export const contornosTexto = (fuente: Fuente, texto: string, alto = 20): P[][] =>
  unirContornos(
    textoACurvas(fuente, { texto: visible(texto), alto, espaciado: 0, interlineado: 1.45, alineacion: "centro" }).curvas.map((x) => aplanar(x, 0.4)).filter((p) => p.length >= 3)
  )

/** "Ana Rivera / Gerente": el segundo renglón va abajo y más chico. Una fecha o «24/7» no se parte. */
function renglones(fuente: Fuente, texto: string): P[][] {
  const [uno, ...mas] = renglonesDe(texto)
  let todo = uno ? contornosTexto(fuente, uno) : []
  for (const x of mas) {
    const q = contornosTexto(fuente, x, 12)
    if (!q.length) continue
    if (!todo.length) { todo = q; continue }
    const a = cajaDe(todo), b = cajaDe(q)
    todo = [...todo, ...moverC(q, (a.x0 + a.x1) / 2 - (b.x0 + b.x1) / 2, a.y0 - 5 - b.y1, 1)]
  }
  return todo
}

const circulo = (x: number, y: number, r: number): P[] => Array.from({ length: 40 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 20), y + r * Math.sin((i * Math.PI) / 20)] as P)
/** Contornos del dibujo, del tamaño que salgan. Hueso y pez son de aquí; los demás, los del texturizador. */
function trazarDibujo(d: DibujoNombre): P[][] {
  if (d === "hueso") return unirContornos([[[-9, -3], [9, -3], [9, 3], [-9, 3]], ...[-1, 1].flatMap((x) => [-1, 1].map((y) => circulo(x * 10, y * 3.6, 4.4)))])
  if (d === "pez") {
    // cuerpo: dos arcos de punta a punta; la cola entra en él
    const arco = (s: number) => Array.from({ length: 24 }, (_, i): P => [s * (-11 + (22 * i) / 24), s * 6.5 * Math.sin((Math.PI * i) / 24)])
    return unirContornos([[...arco(-1), ...arco(1)].reverse(), [[-7, 0], [-16, 6.5], [-13.5, 0], [-16, -6.5]].reverse() as P[]])
  }
  return unirContornos(figura(d))
}

/**
 * El nombre, el dibujo o los dos (el dibujo a la izquierda y a la misma altura), listos para extruir.
 * Vacío si el nombre trae emojis o letras que la tipografía no tiene: saldrían como cajitas.
 */
export function contornosNombre(fuente: Fuente | null, texto: string, dibujo: DibujoNombre | "" = ""): P[][] {
  const hay = !!visible(texto)
  if (hay && (!fuente || letrasQueFaltan(fuente, texto).length)) return []
  const letras = hay ? renglones(fuente!, texto) : []
  if (!dibujo) return letras
  const d = trazarDibujo(dibujo), b = cajaDe(d), c = letras.length ? cajaDe(letras) : { x0: 0, y0: 0, x1: 0, y1: 20 }
  // tan alto como las letras, sin pasar de 24 mm (un nombre con «y» y tilde mide más) ni de 34 de largo
  const k = Math.min(Math.min(24, c.y1 - c.y0) / (b.y1 - b.y0), 34 / (b.x1 - b.x0))
  return [...moverC(d, c.x0 - 6 - b.x1 * k, (c.y0 + c.y1) / 2 - ((b.y0 + b.y1) / 2) * k, k), ...letras]
}

/**
 * «Ana / Luis» letra por letra, para «Dos nombres en uno»: cada letra en su celda de CELDA_LETRA mm
 * (su orilla izquierda en i × celda, su pie en renglón × celda), en mayúsculas de 20 mm.
 * Vacío si trae letras que la tipografía no tiene.
 */
export function contornosDosNombres(fuente: Fuente | null, texto: string): P[][] {
  if (!visible(texto)) return []
  if (!fuente || letrasQueFaltan(fuente, texto.toLocaleUpperCase("es")).length) return []
  return letrasDeDosNombres(texto).flatMap((letras, fila) =>
    letras.flatMap((c, i) => {
      const q = contornosTexto(fuente, c)
      return q.length ? moverC(q, i * CELDA_LETRA - cajaDe(q).x0, fila * CELDA_LETRA, 1) : []
    })
  )
}
