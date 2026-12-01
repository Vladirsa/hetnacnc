// Genera docs/personalizados-laser/catalogo.json y la foto de cada personalizado de corte láser
// (src/lib/impresion/personalizados-laser.ts). Mide, para cada tamaño, el peor caso entre todos
// los marcos, adornos y letras con un nombre del largo máximo: los milímetros de corte, los
// barrenos y la caja de la pieza (para el peso de envío y el costo de referencia; el precio que se
// cobra es el de cada tamaño en la definición).
//
// Uso (en apps/storefront):
//   FUENTES_DIR=/ruta/con/@fontsource OPENTYPE_JS=/ruta/opentype.js/dist/opentype.js npx tsx scripts/generar-personalizados-laser.ts
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs"
import { join, resolve } from "path"
import sharp from "sharp"

import { ADORNOS_CALADO, CALADO_INICIO, MARCOS_CALADO, hacerCalado } from "@/lib/generador/adornosApellido"
import { FUENTES } from "@/lib/generador/fuentes"
import { area, caja } from "@/lib/generador/poligonos"
import type { P } from "@/lib/generador/geo2d"
import { ADORNO_CALADO_PERSONALIZADO, LETRAS_PERSONALIZADO, camposAdorno, marcosDe } from "@/lib/impresion/personalizados-laser"

const DIR = process.env.FUENTES_DIR || ""
// eslint-disable-next-line @typescript-eslint/no-require-imports
const opentype = () => require(process.env.OPENTYPE_JS || "opentype.js")
function fuente(id: string) {
  const t = FUENTES.find((f) => f.id === id)
  if (!t) throw new Error(`No existe la letra ${id}`)
  const ruta = join(DIR, id, "files", `${id}-latin-${t.peso}-normal.woff`)
  if (!existsSync(ruta)) throw new Error(`Falta ${ruta} (FUENTES_DIR)`)
  const b = readFileSync(ruta)
  return opentype().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))
}
const perimetro = (c: P[]) => c.reduce((s, p, i) => s + Math.hypot(c[(i + 1) % c.length][0] - p[0], c[(i + 1) % c.length][1] - p[1]), 0)

const SALIDA = resolve(process.cwd(), "../../docs/personalizados-laser")
mkdirSync(join(SALIDA, "fotos"), { recursive: true })

const p = ADORNO_CALADO_PERSONALIZADO
const fuentes = new Map(LETRAS_PERSONALIZADO.map((l) => [l.id, fuente(l.id)]))
// el peor caso de letras: el largo máximo y con dos renglones
const tamanos = p.tamanos.map((t) => {
  // nombres reales largos y anchos de este tamaño y con dos renglones (una cadena como MWMW…
  // no es un nombre: con ella las letras salen más chicas, pero el cliente las ve en la vista previa)
  const max = t.maxTexto || p.maxTexto
  const nombres = ["Familia Hernández".slice(0, max), "Guillermo Martínez".slice(0, max), "Maximiliano Moreno".slice(0, max), "Fernanda & / Alejandro".slice(0, max)]
  let corte = 0, barrenos = 0, w = 0, h = 0, letraMin = Infinity
  for (const [, f] of fuentes)
    for (const m of marcosDe(t))
      for (const a of ADORNOS_CALADO)
        for (const n of nombres) {
          const r = hacerCalado(f, n, { ...CALADO_INICIO, marco: m.id, adorno: a.id, ancho: t.ancho })
          corte = Math.max(corte, r.corte.reduce((s, c) => s + perimetro(c), 0))
          barrenos = Math.max(barrenos, r.corte.filter((c) => area(c) < 0).length)
          const k = caja(r.corte)
          w = Math.max(w, k.x1 - k.x0)
          h = Math.max(h, k.y1 - k.y0)
          if (r.altoLetra > 0) letraMin = Math.min(letraMin, r.altoLetra)
        }
  console.log(`${t.valor}: corte ${Math.round(corte)} mm, ${barrenos} barrenos, ${w.toFixed(0)}×${h.toFixed(0)} mm, letra mínima ${letraMin.toFixed(1)} mm`)
  return { ...t, max_texto: max, campos: camposAdorno(p, max, t.marcos), corte_mm: Math.round(corte), perforaciones: barrenos, medidas_mm: [Math.ceil(w), Math.ceil(h), 3], letra_min_mm: Math.round(letraMin * 10) / 10 }
})

// foto: tres adornos de muestra en MDF sobre blanco
const muestras: [string, string, string, string][] = [
  ["Rebeca", "aro", "copos", "kaushan-script"],
  ["Sánchez", "corazon", "hojas", "lobster"],
  ["Ana / Leo", "corona", "estrellas", "kaushan-script"],
]
const piezas = muestras.map(([n, m, a, f]) => hacerCalado(fuentes.get(f)!, n, { ...CALADO_INICIO, marco: m as never, adorno: a as never, ancho: 90 }))
const camino = (cs: P[][], dx: number, dy: number) => cs.map((c) => "M" + c.map(([x, y]) => `${(x + dx).toFixed(2)},${(-y + dy).toFixed(2)}`).join("L") + "Z").join("")
let svg = ""
piezas.forEach((r, i) => {
  const k = caja(r.corte)
  const dx = 15 + i * 110 - k.x0, dy = 15 + k.y1
  svg += `<path d="${camino(r.corte, dx, dy)}" fill="#D2A26B" fill-rule="evenodd" stroke="#8B5A2B" stroke-width="0.4"/>`
})
const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="1380" height="600" viewBox="0 0 345 150"><rect width="345" height="150" fill="#ffffff"/>${svg}</svg>`
const foto = `fotos/${p.handle}.png`
const catalogo = [{ handle: p.handle, titulo: p.titulo, resumen: p.resumen, etiquetas: p.etiquetas, herramienta_url: p.herramienta, material: p.material, dias: p.dias, foto, max_texto: p.maxTexto, campos: camposAdorno(p), tamanos }]
writeFileSync(join(SALIDA, "catalogo.json"), JSON.stringify(catalogo, null, 2) + "\n")
sharp(Buffer.from(doc))
  .png({ compressionLevel: 9 })
  .toFile(join(SALIDA, foto))
  .then(() => console.log(`Listo: ${join(SALIDA, "catalogo.json")} y ${foto}`))
