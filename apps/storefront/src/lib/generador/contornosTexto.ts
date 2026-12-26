// Texto → contornos cerrados en mm (mayúsculas de 20 mm), con las letras que se enciman ya
// unidas: listos para extruir. Lo usan las fundas de celular y los modelos 3D con nombre.
import { type Fuente, letrasQueFaltan, textoACurvas, visible } from "./letreros"
import { aplanar } from "./llaveros"
import { unirContornos } from "./unirContornos"
import type { P } from "./vectores"

export const contornosTexto = (fuente: Fuente, texto: string): P[][] =>
  unirContornos(
    textoACurvas(fuente, { texto: visible(texto), alto: 20, espaciado: 0, interlineado: 1.45, alineacion: "centro" }).curvas.map((x) => aplanar(x, 0.4)).filter((p) => p.length >= 3)
  )

/** Lo mismo para un nombre: vacío si trae emojis o letras que la tipografía no tiene (saldrían como cajitas). */
export const contornosNombre = (fuente: Fuente, texto: string): P[][] => (letrasQueFaltan(fuente, texto).length ? [] : contornosTexto(fuente, texto))
