// Texto → contornos cerrados en mm (mayúsculas de 20 mm), con las letras que se enciman ya
// unidas: listos para extruir. Lo usan las fundas de celular y los modelos 3D con nombre.
import { type Fuente, textoACurvas } from "./letreros"
import { aplanar } from "./llaveros"
import { unirContornos } from "./unirContornos"
import type { P } from "./vectores"

/** Trae emojis o letras que la tipografía no tiene: saldrían como cajitas. */
export const faltanLetras = (fuente: Fuente, texto: string) => fuente.stringToGlyphs(texto.trim()).some((g) => g.index === 0)

export const contornosTexto = (fuente: Fuente, texto: string): P[][] =>
  unirContornos(
    textoACurvas(fuente, { texto: texto.trim(), alto: 20, espaciado: 0, interlineado: 1.45, alineacion: "centro" }).curvas.map((x) => aplanar(x, 0.4)).filter((p) => p.length >= 3)
  )
