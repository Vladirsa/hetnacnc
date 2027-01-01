import { dibujarMalla, leerMalla, leerObj, leerStl } from "../vista-3d"

/** Cubo cerrado de lado l: 12 triángulos */
function cubo(l: number): number[] {
  const v = (i: number, j: number, k: number) => [i * l, j * l, k * l]
  const caras = [
    [v(0, 0, 0), v(1, 0, 0), v(1, 1, 0), v(0, 1, 0)],
    [v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1)],
    [v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1)],
    [v(0, 1, 0), v(1, 1, 0), v(1, 1, 1), v(0, 1, 1)],
    [v(0, 0, 0), v(0, 1, 0), v(0, 1, 1), v(0, 0, 1)],
    [v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), v(1, 0, 1)],
  ]
  return caras.flatMap(([a, b, c, d]) => [...a, ...b, ...c, ...a, ...c, ...d])
}

function stlBinario(t: number[]): Uint8Array {
  const n = t.length / 9
  const buf = new Uint8Array(84 + n * 50)
  const dv = new DataView(buf.buffer)
  dv.setUint32(80, n, true)
  for (let k = 0; k < n; k++) for (let j = 0; j < 9; j++) dv.setFloat32(84 + k * 50 + 12 + j * 4, t[k * 9 + j], true)
  return buf
}

describe("imagen de la pieza 3D para el WhatsApp de talleres (Fase 8)", () => {
  it("lee un STL binario y uno de texto", () => {
    expect(leerStl(stlBinario(cubo(10)))!.length).toBe(12 * 9)
    const txt = "solid a\n facet normal 0 0 1\n  outer loop\n   vertex 0 0 0\n   vertex 1 0 0\n   vertex 0 1 0\n  endloop\n endfacet\nendsolid a\n"
    expect(Array.from(leerStl(new TextEncoder().encode(txt))!)).toEqual([0, 0, 0, 1, 0, 0, 0, 1, 0])
  })

  it("lee un OBJ y parte las caras de 4 vértices", () => {
    const obj = "v 0 0 0\nv 1 0 0\nv 1 1 0\nv 0 1 0\nf 1 2 3 4\n"
    expect(leerObj(new TextEncoder().encode(obj))!.length).toBe(2 * 9)
  })

  it("lo que no es STL ni OBJ no se lee", () => {
    expect(leerMalla(new TextEncoder().encode("hola"), "plano.dxf")).toBeNull()
    expect(leerStl(new TextEncoder().encode("no es un modelo"))).toBeNull()
  })

  it("dibuja la pieza en el centro y deja el fondo en las orillas", () => {
    const img = dibujarMalla(Float32Array.from(cubo(10)), 200, 150)!
    expect(img.length).toBe(200 * 150 * 3)
    const px = (x: number, y: number) => Array.from(img.slice((y * 200 + x) * 3, (y * 200 + x) * 3 + 3))
    expect(px(0, 0)).toEqual([246, 244, 239])
    expect(px(100, 75)).not.toEqual([246, 244, 239])
  })

  it("una malla vacía no se dibuja", () => {
    expect(dibujarMalla(new Float32Array(0))).toBeNull()
  })
})
