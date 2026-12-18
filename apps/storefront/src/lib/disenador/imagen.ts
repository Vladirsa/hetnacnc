// Exportar el diseño como imagen: arma un SVG (con colores, rellenos y degradados) para pasarlo a PNG.
import { cajaDe, contornoGrosor, rutaSVG, type Documento, type Forma } from "./geometria"

const esc = (t: string) => t.replace(/[&<>"]/g, "")

/** Vector del degradado (en cajas del objeto) para un ángulo en grados, 0° = de izquierda a derecha. */
export function vectorDegradado(angulo: number) {
  const a = (angulo * Math.PI) / 180
  const c = Math.cos(a) / 2, s = Math.sin(a) / 2
  const r = (x: number) => Math.round(x * 1000) / 1000
  return { x1: r(0.5 - c), y1: r(0.5 - s), x2: r(0.5 + c), y2: r(0.5 + s) }
}

/** Definición SVG de un degradado lineal de dos colores. */
export function defDegradado(id: string, c1: string, c2: string, angulo: number) {
  const v = vectorDegradado(angulo)
  return `<linearGradient id="${esc(id)}" x1="${v.x1}" y1="${v.y1}" x2="${v.x2}" y2="${v.y2}"><stop offset="0" stop-color="${esc(c1)}"/><stop offset="1" stop-color="${esc(c2)}"/></linearGradient>`
}

/** SVG del diseño en milímetros. Los rellenos van abajo, luego las líneas. fondo: color o null (transparente). */
export function svgDeDocumento(doc: Documento, opc: { margen?: number; fondo?: string | null } = {}): { svg: string; ancho: number; alto: number } | null {
  const visibles = new Set(doc.capas.filter((c) => c.visible).map((c) => c.id))
  const colores = new Map(doc.capas.map((c) => [c.id, c.color]))
  const formas = doc.formas.filter((f) => visibles.has(f.capa))
  const caja = cajaDe(formas)
  if (!caja) return null
  const m = opc.margen ?? 2
  const x0 = caja.x0 - m, y1 = caja.y1 + m
  const ancho = caja.x1 - caja.x0 + 2 * m, alto = caja.y1 - caja.y0 + 2 * m
  const defs: string[] = []
  const rellenos: string[] = []
  const grupos = new Map<string, Forma[]>()
  for (const f of formas) if (f.relleno && f.cerrada) grupos.set(f.grupo || f.id, [...(grupos.get(f.grupo || f.id) || []), f])
  let n = 0
  for (const fs of grupos.values()) {
    const f0 = fs[0]
    let fill = esc(f0.relleno!)
    if (f0.degradado) {
      const id = `deg${n++}`
      defs.push(defDegradado(id, f0.relleno!, f0.degradado.c2, f0.degradado.angulo))
      fill = `url(#${id})`
    }
    rellenos.push(`<path d="${fs.map(rutaSVG).join(" ")}" fill="${fill}" fill-rule="evenodd"/>`)
  }
  const lineas: string[] = []
  for (const f of formas) {
    if (f.relleno && f.cerrada) continue
    const color = esc(colores.get(f.capa) || "#000000")
    if (f.grosor) lineas.push(`<path d="${contornoGrosor(f).map(rutaSVG).join(" ")}" fill="${color}" fill-rule="nonzero"/>`)
    else lineas.push(`<path d="${rutaSVG(f)}" fill="none" stroke="${color}" stroke-width="0.4" stroke-linejoin="round" stroke-linecap="round"/>`)
  }
  const r = (x: number) => Math.round(x * 1000) / 1000
  const fondo = opc.fondo ? `<rect x="0" y="0" width="${r(ancho)}" height="${r(alto)}" fill="${esc(opc.fondo)}"/>` : ""
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${r(ancho)}mm" height="${r(alto)}mm" viewBox="0 0 ${r(ancho)} ${r(alto)}">` +
    (defs.length ? `<defs>${defs.join("")}</defs>` : "") +
    fondo +
    `<g transform="translate(${r(-x0)} ${r(y1)}) scale(1 -1)">${rellenos.join("")}${lineas.join("")}</g></svg>`
  return { svg, ancho, alto }
}

/** Tamaño en píxeles para una resolución en ppp; se recorta si pasa del límite del navegador. */
export function pixelesPara(anchoMm: number, altoMm: number, ppp: number, maxLado = 12000) {
  let k = ppp / 25.4
  const lado = Math.max(anchoMm, altoMm) * k
  const recortado = lado > maxLado
  if (recortado) k *= maxLado / lado
  return { w: Math.max(1, Math.round(anchoMm * k)), h: Math.max(1, Math.round(altoMm * k)), recortado, pppReal: Math.round(k * 25.4) }
}

const TABLA_CRC = (() => {
  const t: number[] = []
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t.push(c >>> 0)
  }
  return t
})()
const crc32 = (b: Uint8Array) => {
  let c = 0xffffffff
  for (let i = 0; i < b.length; i++) c = TABLA_CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

/** Escribe en un PNG la resolución (ppp) para que los programas lo abran a su tamaño real en papel. */
export function pngConPPP(png: Uint8Array, ppp: number): Uint8Array {
  const ppm = Math.round(ppp / 0.0254) // píxeles por metro
  const datos = new Uint8Array(13)
  const v = new DataView(datos.buffer)
  v.setUint32(0, 0x70485973) // "pHYs"
  v.setUint32(4, ppm)
  v.setUint32(8, ppm)
  datos[12] = 1 // unidad: metro
  const out = new Uint8Array(png.length + 21)
  const dv = new DataView(out.buffer)
  const corte = 33 // firma (8) + IHDR (25)
  out.set(png.subarray(0, corte), 0)
  dv.setUint32(corte, 9)
  out.set(datos, corte + 4) // tipo + 9 bytes
  dv.setUint32(corte + 4 + 13, crc32(datos))
  out.set(png.subarray(corte), corte + 21)
  return out
}
