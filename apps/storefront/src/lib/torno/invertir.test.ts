import { expect, test } from "bun:test"

import { invertirGiroA } from "./gcode"

const P = ["(Torno HETNA: eje A = giro)", "G90 G21", "G0 A0", "G1 X10.000 A90.000 F1200", "G1 X20 Z-3.5 A-45.5", "G93", "G1 X30 A3600.25 F12.5", "(vuelve a A0)", "G0 Z25 A0.000", "M30"].join("\n")

test("cambia el signo de A y de nada más", () => {
  const r = invertirGiroA(P).split("\n")
  expect(r[3]).toBe("G1 X10.000 A-90.000 F1200")
  expect(r[4]).toBe("G1 X20 Z-3.5 A45.5")
  expect(r[6]).toBe("G1 X30 A-3600.25 F12.5")
  expect(r[1]).toBe("G90 G21")
  expect(r[9]).toBe("M30")
})

test("A0 queda en A0 y los comentarios no se tocan", () => {
  const r = invertirGiroA(P).split("\n")
  expect(r[2]).toBe("G0 A0")
  expect(r[8]).toBe("G0 Z25 A0.000")
  expect(r[0]).toBe("(Torno HETNA: eje A = giro)")
  expect(r[7]).toBe("(vuelve a A0)")
})

test("dos veces regresa el programa original", () => {
  expect(invertirGiroA(invertirGiroA(P))).toBe(P)
})
