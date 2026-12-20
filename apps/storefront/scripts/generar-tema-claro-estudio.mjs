// Genera src/app/[locale]/tema-claro-estudio.css (fondo blanco de los estudios) a partir de las clases
// de color oscuras que usan los componentes de los estudios. Volver a correrlo cuando se agreguen
// colores oscuros nuevos a esas carpetas:
//   npm run tema:claro            (vuelve a escribir el CSS)
//   npm run tema:claro:revisar    (falla si el CSS ya no corresponde a las clases de hoy)
import { execSync } from "node:child_process"
import { readFileSync, writeFileSync } from "node:fs"
const SRC = new URL("../src", import.meta.url).pathname
const dirs = [...["generador", "cam", "disenar", "estudio", "estudio3d", "simulador", "visor", "cafe", "cuenta", "impresion", "planos", "escanear", "herramientas"].map((d) => `components/hetna/${d}`), "app/[locale]/(estudio)", "app/[locale]/(cam)"].map((d) => `'${d}'`).join(" ")
const re = String.raw`[a-z:-]*(bg|text|border|ring|divide|placeholder:text|outline)-(\[#[0-9A-Fa-f]{6}\]|white|black)(/(\[[0-9.]+\]|[0-9]+))?`
const salida = execSync(`cd '${SRC}' && grep -rhoE '${re}' ${dirs} --include=*.tsx --include=*.ts | sort -u`, { encoding: "utf8" })
const tokens = [...new Set(salida.split("\n").filter(Boolean))]

const hexRgb = (h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
function hsl([r, g, b]) {
  const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2
  if (M === m) return [0, 0, l]
  const d = M - m, s = l > 0.5 ? d / (2 - M - m) : d / (M + m)
  let h = M === r ? (g - b) / d + (g < b ? 6 : 0) : M === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}
function hex([h, s, l]) {
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l)
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return "#" + [f(0), f(8), f(4)].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("").toUpperCase()
}
// tonos fuertes (naranja, verde, azul, rojo de botones): se quedan
const fuerte = ([, s, l]) => s > 0.45 && l > 0.22 && l < 0.7
// fondos que se quedan oscuros a propósito (botón azul marino, botón negro): su texto blanco se queda
const FONDO_FIJO = new Set(["142033", "0F1826", "1B1B18"])
// azul grisáceo (los grises del estudio) cuenta como neutro
const neutro = ([h, s, l]) => s < 0.3 || (h > 190 && h < 235 && s < 0.45)

function fondo(c, variante) {
  const x = hsl(hexRgb(c))
  if (FONDO_FIJO.has(c.toUpperCase()) || fuerte(x) || x[2] >= 0.45) return null
  let r
  if (neutro(x)) r = "#FFFFFF"
  else r = hex([x[0], Math.min(x[1], 0.7), 0.94])
  if (variante) r = hex(((y) => [y[0], y[1], y[2] - 0.05])(hsl(hexRgb(r.slice(1)))))
  return r
}
function texto(c) {
  const x = hsl(hexRgb(c))
  if (x[2] < 0.36) return null
  if (fuerte(x)) return x[2] > 0.5 ? hex([x[0], x[1], 0.36]) : null
  if (neutro(x)) return x[2] >= 0.88 ? "#1B1B18" : x[2] >= 0.74 ? "#3A3934" : x[2] >= 0.55 ? "#6B6A63" : "#8A877D"
  return hex([x[0], Math.min(x[1], 0.8), 0.3])
}
function borde(c, variante) {
  const x = hsl(hexRgb(c))
  // (el borde azul marino es el de los botones azul marino y de los botones con contorno: se queda)
  if (FONDO_FIJO.has(c.toUpperCase()) || fuerte(x) || x[2] >= 0.45) return null
  if (neutro(x)) return variante ? "#C9C4B8" : "#E7E4DC"
  return hex([x[0], Math.min(x[1], 0.6), 0.8])
}
const alfa = (a) => (a.startsWith("[") ? parseFloat(a.slice(1, -1)) : parseInt(a) / 100)
function conAlfa(h, a) {
  if (a == null) return h
  const [r, g, b] = hexRgb(h.slice(1)).map((v) => Math.round(v * 255))
  return `rgb(${r} ${g} ${b} / ${a})`
}
const esc = (t) => t.replace(/([:#\[\]\/.])/g, "\\$1")
const PSEUDO = { hover: ":hover", focus: ":focus", "focus-within": ":focus-within", "focus-visible": ":focus-visible", disabled: ":disabled", active: ":active" }

const Z = '.zona-estudio[data-tema="claro"]'
const reglas = []
const sinRegla = []
for (const t of tokens) {
  const m = t.match(/^((?:[a-z-]+:)*)(bg|text|border|ring|divide|placeholder:text|outline)-(\[#([0-9A-Fa-f]{6})\]|white|black)(?:\/(\[[0-9.]+\]|[0-9]+))?$/)
  if (!m) continue
  let [, pre, prop, , c, a] = m
  let variantes = pre.split(":").filter(Boolean)
  if (prop === "placeholder:text") { variantes = [...variantes, "placeholder"]; prop = "text" }
  if (variantes.some((v) => !(v in PSEUDO) && v !== "group-hover" && v !== "placeholder")) { sinRegla.push(t); continue }
  const va = a != null ? alfa(a) : null
  const hayVariante = variantes.some((v) => v in PSEUDO || v === "group-hover")
  let valor = null
  if (c) {
    if (prop === "bg") valor = fondo(c, hayVariante)
    else if (prop === "text") valor = texto(c)
    else valor = borde(c, hayVariante)
    if (valor) valor = conAlfa(valor, va)
    else if (hayVariante) valor = conAlfa("#" + c.toUpperCase(), va) // se queda, pero gana a la base cambiada
  } else if (c === undefined && t.includes("white")) {
    if (prop === "bg") valor = va == null ? (hayVariante ? "#FFFFFF" : null) : va >= 0.5 ? null : `rgb(20 18 10 / ${Math.min(0.12, va * 0.9).toFixed(3)})`
    else if (prop === "text") valor = va == null ? "#1B1B18" : `rgb(27 27 24 / ${Math.max(0.45, va).toFixed(2)})`
    else valor = `rgb(20 18 10 / ${Math.max(0.1, Math.min(0.25, va ?? 0.2)).toFixed(2)})`
  }
  if (!valor) continue
  let sel = `${Z} ${variantes.includes("group-hover") ? ".group:hover " : ""}.${esc(t)}`
  for (const v of variantes) if (v in PSEUDO) sel += PSEUDO[v]
  if (variantes.includes("placeholder")) sel += "::placeholder"
  const decl =
    prop === "bg" ? `background-color: ${valor}` :
    prop === "text" ? `color: ${valor}` :
    prop === "ring" ? `--tw-ring-color: ${valor}` :
    prop === "outline" ? `outline-color: ${valor}` : `border-color: ${valor}`
  reglas.push({ sel: prop === "divide" ? `${sel} > :not([hidden]) ~ :not([hidden])` : sel, decl, variante: hayVariante })
}
// texto blanco que se queda blanco: sobre botones de color y fondos fijos (también sus hijos). Los
// velos negros translúcidos (fondo de diálogos) sólo en el mismo elemento: el panel blanco que
// llevan adentro sí cambia a texto oscuro.
const esVelo = (t) => /^bg-black\//.test(t)
const FIJOS = tokens.filter((t) => {
  const m = t.match(/^bg-(?:\[#([0-9A-Fa-f]{6})\]|(black))(?:\/.+)?$/)
  if (!m) return false
  if (m[2]) return true
  const x = hsl(hexRgb(m[1]))
  return FONDO_FIJO.has(m[1].toUpperCase()) || (fuerte(x) && !/^bg-\[#[0-9A-Fa-f]{6}\]\/(\[0?\.[0-2]|[0-2]\d?$)/.test(t))
})
const listaVelos = FIJOS.filter(esVelo).map((t) => "." + esc(t)).join(", ")
const lista = FIJOS.filter((t) => !esVelo(t)).map((t) => "." + esc(t)).join(", ")
const blancos = tokens.filter((t) => /^text-white\/.+$/.test(t))
const conAlfaBlanco = blancos.map((t) => `${Z} :is(${lista}) .${esc(t)}, ${Z} :is(${lista}).${esc(t)} { color: rgb(255 255 255 / ${alfa(t.match(/\/(.+)$/)[1])}); }`)
const restaurar = [
  `${Z} :is(${lista}):is(.text-white, .hover\\:text-white:hover),\n${Z} :is(${lista}) :is(.text-white, .hover\\:text-white:hover) { color: #FFFFFF; }`,
  ...(listaVelos ? [`${Z} :is(${listaVelos}):is(.text-white, .hover\\:text-white:hover) { color: #FFFFFF; }`] : []),
  ...conAlfaBlanco,
]
const css = `/* ── Fondo blanco de los estudios (3D Studio, 2D Studio y CAM Studio) ─────────────
   GENERADO por scripts/generar-tema-claro-estudio.mjs (npm run tema:claro) a partir de las clases de color oscuras de components/hetna y de los layouts
   (estudio) y (cam): cada clase oscura tiene aquí su versión clara. Sólo aplica dentro de
   .zona-estudio[data-tema="claro"] (botón ☀️/🌙 de la barra, lib/hetna/tema-estudio.ts); el oscuro de
   siempre no cambia. Los botones naranjas, verdes y azul marino se quedan como están, con su texto
   blanco. Las vistas 3D y los lienzos no son clases: ésos leen el tema en su código. */
${Z} { background-color: #FFFFFF; color: #1B1B18; color-scheme: light; }
${Z} input:not([type="range"]):not([type="checkbox"]):not([type="radio"]), ${Z} select, ${Z} textarea { color-scheme: light; }

${reglas.filter((r) => !r.variante).map((r) => `${r.sel} { ${r.decl}; }`).join("\n")}

/* estados (al pasar el mouse, al enfocar): después de la base para que no se pierdan */
${reglas.filter((r) => r.variante).map((r) => `${r.sel} { ${r.decl}; }`).join("\n")}

/* texto blanco sobre botones de color y fondos que se quedan oscuros */
${restaurar.join("\n")}

/* lo que no es clase de color (escrito a mano en el guion) */
${Z} .hoja-estudio { background-color: #FFFFFF; background-image: linear-gradient(rgba(20, 18, 10, 0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(20, 18, 10, 0.07) 1px, transparent 1px); }
${Z} .vineta-estudio { background: radial-gradient(ellipse at 50% 45%, transparent 62%, rgba(20, 18, 10, 0.08) 100%); }
${Z} .campo { background: #FFFFFF; color: #1B1B18; box-shadow: inset 0 0 0 1px #E7E4DC; }
${Z} .hs-rango { background: linear-gradient(90deg, #F07A1A var(--p, 0%), rgba(20, 18, 10, 0.16) var(--p, 0%)); }
${Z} .hs-rango::-webkit-slider-thumb { background: #FFFFFF; }
${Z} .hs-rango::-moz-range-thumb { background: #FFFFFF; }
${Z} .hs ::-webkit-scrollbar-thumb { background: rgba(20, 18, 10, 0.18); }
${Z} .boton-tema { color: #1B1B18; }
${Z} .reja-linea { stroke: #E4DFD4; }
${Z} .reja-eje { stroke: #B9B2A3; }
${Z} .regla-fondo { fill: #F2EEE6; }
${Z} .regla-marca { stroke: #A39C8D; }
${Z} .regla-texto { fill: #5C5648; }
${Z} select option { background: #FFFFFF; color: #1B1B18; }
`
const destino = process.argv[2]
if (process.argv.includes("--revisar")) {
  if (readFileSync(destino, "utf8") !== css) {
    console.error("tema-claro-estudio.css está desactualizado: corre npm run tema:claro")
    process.exit(1)
  }
} else writeFileSync(destino, css)
console.log("tokens", tokens.length, "reglas", reglas.length, "fijos", FIJOS.length, "sin regla", sinRegla.join(" "))
