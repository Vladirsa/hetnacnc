import { expect, test } from "bun:test"

import { lienzoDesplegado, normalizarCampo } from "./proyecto-campos"

test("el lienzo desplegado mide π × diámetro por el largo", () => {
  // la columna de la guía del taller: 600 de largo × 90 de diámetro -> 282.74 × 600
  expect(lienzoDesplegado({ largoCilindro: 600, diametro: 90 })).toEqual({ ancho: 282.74, alto: 600, perimetro: 282.74 })
  expect(lienzoDesplegado({ largoCilindro: 700, diametro: 95, ejeGiro: "Y" })!.ancho).toBe(298.45)
})

test("con el rotativo a lo largo de X el largo va en X", () => {
  expect(lienzoDesplegado({ largoCilindro: 600, diametro: 90, ejeGiro: "X" })).toEqual({ ancho: 600, alto: 282.74, perimetro: 282.74 })
})

test("sin largo o sin diámetro no hay lienzo", () => {
  expect(lienzoDesplegado({ largoCilindro: 600 })).toBeNull()
  expect(lienzoDesplegado({ diametro: 90 })).toBeNull()
  expect(lienzoDesplegado({})).toBeNull()
})

test("valida largo, diámetro y eje", () => {
  expect(normalizarCampo("diametro", "90.456")).toBe(90.46)
  expect(normalizarCampo("diametro", 0)).toBeUndefined()
  expect(normalizarCampo("diametro", 5000)).toBeUndefined()
  expect(normalizarCampo("largoCilindro", 600)).toBe(600)
  expect(normalizarCampo("largoCilindro", -1)).toBeUndefined()
  expect(normalizarCampo("ejeGiro", "X")).toBe("X")
  expect(normalizarCampo("ejeGiro", "Z")).toBeUndefined()
})

// ---- sentido de giro y tocho ----
import { radioDeGiro, sentidoDeGiro } from "./proyecto-campos"

/** Cuenta aparte: producto cruz (eje) × (arriba) y cómo se ve mirando desde el contrapunto hacia el mandril. */
function aMano(eje: "X" | "Y", mandril: "inicio" | "fin") {
  const w = eje === "X" ? [1, 0, 0] : [0, 1, 0]
  const arriba = [0, 0, 1]
  const v = [w[1] * arriba[2] - w[2] * arriba[1], w[2] * arriba[0] - w[0] * arriba[2], w[0] * arriba[1] - w[1] * arriba[0]]
  // quien mira va hacia el mandril: dirección de la vista d; su derecha es d × arriba
  const d = (eje === "X" ? [1, 0, 0] : [0, 1, 0]).map((c) => c * (mandril === "fin" ? 1 : -1))
  const der = [d[1] * arriba[2] - d[2] * arriba[1], d[2] * arriba[0] - d[0] * arriba[2], d[0] * arriba[1] - d[1] * arriba[0]]
  const punto = v[0] * der[0] + v[1] * der[1] + v[2] * der[2]
  return { v, aLaDerecha: punto > 0 }
}

test("+A sigue la regla de la mano derecha, igual que la prueba de giro del Laboratorio", () => {
  expect(sentidoDeGiro("X", "fin").arribaHacia).toBe("Y−")
  expect(sentidoDeGiro("X", "inicio").arribaHacia).toBe("Y−") // no depende del lado del mandril
  expect(sentidoDeGiro("Y", "fin").arribaHacia).toBe("X+")
  expect(aMano("X", "fin").v).toEqual([0, -1, 0])
  expect(aMano("Y", "fin").v).toEqual([1, 0, 0])
})

test("el dibujo, visto desde el contrapunto, coincide con la cuenta a mano en los cuatro montajes", () => {
  for (const eje of ["X", "Y"] as const) for (const m of ["inicio", "fin"] as const) {
    const s = sentidoDeGiro(eje, m)
    expect(s.vista.arribaVaA).toBe(aMano(eje, m).aLaDerecha ? "derecha" : "izquierda")
    // la etiqueta del lado hacia donde va la parte de arriba es la misma que arribaHacia
    expect(s.vista[s.vista.arribaVaA]).toBe(s.arribaHacia)
    expect(s.vista.izquierda).not.toBe(s.vista.derecha)
  }
  // mandril en el extremo positivo: gira como el reloj; en el negativo, contra el reloj
  expect(sentidoDeGiro("Y", "fin").vista.arribaVaA).toBe("derecha")
  expect(sentidoDeGiro("Y", "inicio").vista.arribaVaA).toBe("izquierda")
})

test("radio que barre el tocho", () => {
  expect(radioDeGiro({ diametro: 90 })).toBe(45)
  expect(radioDeGiro({ tocho: "cuadrado", tochoLado: 100 })).toBe(70.71) // la esquina de un polín de 100
  expect(radioDeGiro({ tocho: "rectangular", tochoLado: 60, tochoLado2: 80 })).toBe(50)
  expect(radioDeGiro({ tocho: "cuadrado" })).toBeNull()
})
