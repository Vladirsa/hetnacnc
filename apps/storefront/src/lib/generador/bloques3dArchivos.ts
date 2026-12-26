// Lo que se descarga de los bloques para armar: las camas ya acomodadas por color (3MF), un STL por
// tipo de bloque, la prueba de ajuste, el instructivo por capas (PDF) y un LEEME. Pura (sin DOM).
import { strToU8, zipSync } from "fflate"

import { type Armado, type Bloque, amarres, idBloque, listaDePiezas } from "./bloques3d"
import type { Juego, MedidasUnion, Solido } from "./bloques3dPiezas"
import { PALETA } from "./multicolor"
import { type Malla, indexar, mallaSTL } from "./vectores"

type T = (s: string) => string
const igual: T = (s) => s
const n4 = (n: number) => String(Math.round(n * 1e4) / 1e4)

// ───────────────────────── Camas de impresión ─────────────────────────
export type PiezaCama = { id: string; x: number; y: number; w: number; h: number; /** girada un cuarto */ giro: boolean }
export type Cama = { color: number; piezas: PiezaCama[] }
/**
 * Reparte las piezas en camas de un solo color, por renglones. `noCaben`: tipos más grandes que la cama.
 */
export function camasDelJuego(bloques: Bloque[], j: Juego, o: { tapas: boolean; paso: number; cama: [number, number, number]; colorPlaca: number }): { camas: Cama[]; noCaben: string[] } {
  const sep = Math.max(2, Math.min(5, o.paso * 0.3)), camas: Cama[] = [], noCaben = new Set<string>()
  const lista = [
    ...(j.solidos.base ? [{ id: "base", color: o.colorPlaca, cuantos: 1 }] : []),
    ...listaDePiezas(bloques, o.tapas),
    ...(j.perno ? [{ id: "perno", color: bloques[0]?.color ?? 0, cuantos: j.perno.cuantos }] : []),
  ]
  for (const color of new Set(lista.map((l) => l.color))) {
    const suyas = lista.filter((l) => l.color === color).flatMap((l) => {
      const t = (l.id === "perno" ? j.perno! : j.solidos[l.id]).tam
      return Array.from({ length: l.cuantos }, () => ({ id: l.id, w: Math.max(t[0], t[1]), h: Math.min(t[0], t[1]) }))
    }).sort((a, b) => b.h - a.h || b.w - a.w)
    let c: Cama | null = null, x = 0, y = 0, alto = 0
    for (const p of suyas) {
      // la que no cabe ni sola va en su propia cama y se avisa
      const grande = p.w > Math.max(o.cama[0], o.cama[1]) || p.h > Math.min(o.cama[0], o.cama[1])
      if (grande) { noCaben.add(p.id); camas.push({ color, piezas: [{ id: p.id, x: 0, y: 0, w: p.w, h: p.h, giro: false }] }); continue }
      const giro = p.w > o.cama[0], w = giro ? p.h : p.w, h = giro ? p.w : p.h
      if (c && x + w > o.cama[0]) { x = 0; y += alto + sep; alto = 0 }
      if (!c || y + h > o.cama[1]) { c = { color, piezas: [] }; camas.push(c); x = y = alto = 0 }
      c.piezas.push({ id: p.id, x, y, w, h, giro })
      x += w + sep; alto = Math.max(alto, h)
    }
  }
  return { camas, noCaben: [...noCaben] }
}

/** Una cama en 3MF: cada tipo de pieza una sola vez y sus copias colocadas. Pesa mucho menos que un STL. */
function cama3MF(c: Cama, j: Juego, titulo: string): Uint8Array {
  const ids = [...new Set(c.piezas.map((p) => p.id))], hex = PALETA[c.color]?.hex ?? "#8a8f98"
  const objetos = ids.map((id, i) => {
    const { pos, ind } = indexar((id === "perno" ? j.perno! : j.solidos[id]).malla.tris), v: string[] = [], t: string[] = []
    for (let k = 0; k < pos.length; k += 3) v.push(`<vertex x="${n4(pos[k])}" y="${n4(pos[k + 1])}" z="${n4(pos[k + 2])}"/>`)
    for (let k = 0; k < ind.length; k += 3) if (ind[k] !== ind[k + 1] && ind[k + 1] !== ind[k + 2] && ind[k] !== ind[k + 2]) t.push(`<triangle v1="${ind[k]}" v2="${ind[k + 1]}" v3="${ind[k + 2]}"/>`)
    return `<object id="${i + 2}" type="model" name="${id}" pid="1" pindex="0"><mesh><vertices>${v.join("")}</vertices><triangles>${t.join("")}</triangles></mesh></object>`
  })
  const items = c.piezas.map((p) => {
    const s = p.id === "perno" ? j.perno! : j.solidos[p.id], t = s.malla.tris
    let a = Infinity, b = Infinity, a1 = -Infinity, b1 = -Infinity
    for (let i = 0; i < t.length; i += 3) { a = Math.min(a, t[i]); b = Math.min(b, t[i + 1]); a1 = Math.max(a1, t[i]); b1 = Math.max(b1, t[i + 1]) }
    // la pieza puede estar modelada a lo ancho: se gira para que quede como se acomodó
    const largo = a1 - a >= b1 - b, girar = largo === p.giro && Math.abs(a1 - a - (b1 - b)) > 1e-6
    const m = girar ? `0 1 0 -1 0 0 0 0 1 ${n4(p.x + b1)} ${n4(p.y - a)} 0` : `1 0 0 0 1 0 0 0 1 ${n4(p.x - a)} ${n4(p.y - b)} 0`
    return `<item objectid="${ids.indexOf(p.id) + 2}" transform="${m}"/>`
  })
  const modelo = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="es-MX" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
<metadata name="Title">${titulo.replace(/[^\p{L}\p{N} .-]/gu, "")}</metadata>
<metadata name="Application">HETNA</metadata>
<resources><basematerials id="1"><base name="${PALETA[c.color]?.nombre ?? "Gris"}" displaycolor="${hex.toUpperCase()}FF"/></basematerials>
${objetos.join("\n")}</resources>
<build>${items.join("")}</build>
</model>`
  return zipSync({
    "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>`),
    "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>`),
    "3D/3dmodel.model": strToU8(modelo),
  })
}

// ───────────────────────── Instructivo ─────────────────────────
const letra = (s: string) => s.replace(/[\u2013\u2014]/g, "-").replace(/[^\x20-\x7E\u00A0-\u00FF]/g, "")
/** "2x4 liso" para leer. */
export const nombreBloque = (id: string, t: T = igual) => id.replace("x", " × ").replace("-liso", ` ${t("liso")}`)

/** PDF: portada con la lista de piezas y luego capa por capa, vista desde arriba, con la de abajo en gris. */
export async function instructivoPdf(nombre: string, a: Armado, o: { tapas: boolean; union: MedidasUnion["union"]; placa: { a: number; b: number; color: number } | null }, t: T = igual): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib")
  const pdf = await PDFDocument.create(), f = await pdf.embedFont(StandardFonts.Helvetica), fb = await pdf.embedFont(StandardFonts.HelveticaBold)
  pdf.setTitle(letra(nombre)); pdf.setProducer("HETNA CNC")
  const W = 612, H = 792, M = 40, tinta = rgb(0.1, 0.1, 0.12), gris = rgb(0.42, 0.45, 0.5), { nx, ny, nz } = a.rejilla
  const color = (i: number) => { const h = PALETA[i]?.hex ?? "#8a8f98"; return rgb(...([1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255) as [number, number, number])) }
  const lista = listaDePiezas(a.bloques, o.tapas)
  let pg = pdf.addPage([W, H]), y = H - M
  const esc = (s: string, x: number, yy: number, tam = 10, fu = f, c = tinta) => pg.drawText(letra(s), { x, y: yy, size: tam, font: fu, color: c })
  esc(nombre.slice(0, 48), M, y - 20, 20, fb); y -= 40
  esc(t(`${a.bloques.length} bloques en ${nz} capas`), M, y - 10, 11, f, gris); y -= 22
  esc(t("Arma de abajo hacia arriba. En cada capa, lo gris es lo que ya está puesto."), M, y - 10, 9.5, f, gris); y -= 28
  esc(t("Lista de piezas"), M, y - 12, 13, fb); y -= 24
  const cols = 3, cw = (W - 2 * M) / cols
  lista.forEach((p, i) => {
    if (i % cols === 0 && i) y -= 22
    if (y < M + 24) { pg = pdf.addPage([W, H]); y = H - M }
    const x = M + (i % cols) * cw
    pg.drawRectangle({ x, y: y - 14, width: 14, height: 14, color: color(p.color), borderColor: gris, borderWidth: 0.5 })
    esc(`${p.cuantos}`, x + 20, y - 11, 11, fb)
    esc(`${nombreBloque(p.id, t)} · ${t(PALETA[p.color]?.nombre ?? "")}`, x + 22 + fb.widthOfTextAtSize(`${p.cuantos} `, 11), y - 11, 10)
  })
  // capas: cuantas quepan en la hoja a un tamaño que se lea
  const lado = Math.max(nx, ny) + 1, por = lado <= 16 ? 2 : 1, ancho = (W - 2 * M - (por - 1) * 24) / por, filas = Math.max(1, Math.min(por === 2 ? 3 : 2, Math.floor((H - 2 * M) / ((ancho * (ny + 1)) / lado + 44)))), alto = (H - 2 * M) / filas
  const q = Math.min(ancho / (nx + 1), (alto - 44) / (ny + 1)), puntos = o.union === "pernos" || o.union === "imanes" ? amarres(a) : [], porCapa = Array.from({ length: nz }, () => [] as Bloque[])
  a.bloques.forEach((b) => porCapa[b.z].push(b))
  for (let z = 0; z < nz; z++) {
    const k = z % (por * filas)
    if (!k) pg = pdf.addPage([W, H])
    const x0 = M + (k % por) * (ancho + 24), y1 = H - M - Math.floor(k / por) * alto
    esc(t(`Capa ${z + 1} de ${nz}`), x0, y1 - 12, 12, fb)
    const cuenta = listaDePiezas(porCapa[z], o.tapas), tot = new Map<string, number>()
    cuenta.forEach((c) => tot.set(c.id, (tot.get(c.id) || 0) + c.cuantos))
    let linea = [...tot].map(([id, n]) => `${n} de ${nombreBloque(id, t)}`).map((s) => t(s)).join(" · ")
    while (f.widthOfTextAtSize(letra(linea), 7.5) > ancho && linea.includes(" · ")) linea = `${linea.split(" · ").slice(0, -1).join(" · ")}`
    esc(linea, x0, y1 - 23, 7.5, f, gris)
    const yb = y1 - 30 - ny * q, caja = (b: { x: number; y: number; a: number; b: number }, c: any, borde: any, g = 0.6) => pg.drawRectangle({ x: x0 + b.x * q + 0.4, y: yb + b.y * q + 0.4, width: b.a * q - 0.8, height: b.b * q - 0.8, color: c, borderColor: borde, borderWidth: g })
    if (z) for (const b of porCapa[z - 1]) caja(b, rgb(0.9, 0.9, 0.9), rgb(0.78, 0.78, 0.78), 0.4)
    else if (o.placa) pg.drawRectangle({ x: x0, y: yb, width: nx * q, height: ny * q, color: rgb(0.95, 0.95, 0.95), borderColor: rgb(0.8, 0.8, 0.8), borderWidth: 0.5 })
    for (const b of porCapa[z]) {
      const oscuro = (PALETA[b.color]?.hex ?? "#fff").slice(1).match(/../g)!.reduce((s, h) => s + parseInt(h, 16), 0) < 330
      caja(b, color(b.color), oscuro ? rgb(1, 1, 1) : tinta, 0.8)
      if (q > 5 && o.union !== "liso") for (let v = 0; v < b.b; v++) for (let u = 0; u < b.a; u++) pg.drawCircle({ x: x0 + (b.x + u + 0.5) * q, y: yb + (b.y + v + 0.5) * q, size: q * 0.26, borderColor: oscuro ? rgb(0.6, 0.6, 0.6) : rgb(0.35, 0.35, 0.35), borderWidth: 0.4 })
    }
    for (const p of puntos) if (p.z === z) pg.drawCircle({ x: x0 + (p.x + 0.5) * q, y: yb + (p.y + 0.5) * q, size: Math.max(1, q * 0.14), color: tinta, borderColor: rgb(1, 1, 1), borderWidth: 0.4 })
  }
  if (puntos.length) { pg = pdf.addPage([W, H]); esc(t(o.union === "imanes" ? "El punto negro marca dónde va cada par de imanes entre esa capa y la de arriba." : "El punto negro marca dónde va cada perno entre esa capa y la de arriba."), M, H - M - 12, 10.5) }
  return pdf.save()
}

// ───────────────────────── Todo junto ─────────────────────────
export type Entrega = { nombre: string; armado: Armado; juego: Juego; medidas: MedidasUnion; tapas: boolean; colorPlaca: number; cama: [number, number, number]; prueba: { holgura: number; malla: Malla }[] }
const u8 = (m: Malla) => new Uint8Array(mallaSTL(m))
export async function archivosDelJuego(e: Entrega, t: T = igual): Promise<Record<string, Uint8Array>> {
  const { armado: a, juego: j, medidas: m } = e, out: Record<string, Uint8Array> = {}, nombreColor = (c: number) => (PALETA[c]?.id ?? "color")
  const { camas, noCaben } = camasDelJuego(a.bloques, j, { tapas: e.tapas, paso: m.paso, cama: e.cama, colorPlaca: e.colorPlaca }), dos = (n: number) => String(n).padStart(2, "0")
  camas.forEach((c, i) => { out[`camas/cama-${dos(i + 1)}-${nombreColor(c.color)}.3mf`] = cama3MF(c, j, `${e.nombre} ${i + 1}`) })
  const lista = listaDePiezas(a.bloques, e.tapas), total = new Map<string, number>()
  lista.forEach((p) => total.set(p.id, (total.get(p.id) || 0) + p.cuantos))
  for (const [id, n] of total) out[`piezas/bloque-${id}-x${n}.stl`] = u8(j.solidos[id].malla)
  if (j.solidos.base) out["piezas/placa-x1.stl"] = u8(j.solidos.base.malla)
  if (j.perno) out[`piezas/perno-x${j.perno.cuantos}.stl`] = u8(j.perno.malla)
  for (const p of e.prueba) out[`prueba-de-ajuste/bloque-2x2-holgura-${p.holgura.toFixed(2)}.stl`] = u8(p.malla)
  const placa = j.solidos.base ? { a: a.rejilla.nx + 2, b: a.rejilla.ny + 2, color: e.colorPlaca } : null
  out["instructivo.pdf"] = await instructivoPdf(e.nombre, a, { tapas: e.tapas, union: m.union, placa }, t)
  out["LEEME.txt"] = strToU8([
    `${e.nombre}: ${a.bloques.length} bloques para armar - hetnacnc.com/mx/disenar/stl-a-bloques`,
    "",
    "1. Imprime primero la carpeta prueba-de-ajuste: dos de cada uno. Quédate con la holgura que entra firme y sale con la mano, y ponla en la herramienta antes de descargar todo.",
    `2. Luego imprime las ${camas.length} camas (carpeta camas, archivos 3MF): ya vienen acomodadas para ${e.cama[0]} × ${e.cama[1]} mm, una por color. En la carpeta piezas está cada bloque suelto en STL.`,
    "3. Imprime con los botones hacia arriba, sin soportes, capa de 0.2 mm o menos.",
    "4. Arma con instructivo.pdf, capa por capa.",
    noCaben.length ? `OJO: no cabe en tu cama: ${noCaben.map((x) => (x === "base" ? "la placa" : x)).join(", ")}.` : "",
    m.union === "imanes" ? `Necesitas ${j.imanes} imanes de ${m.imanD} × ${m.imanH} mm. Pégalos con la misma cara hacia arriba en todos los bloques.` : "",
    j.perno ? `Van ${j.perno.cuantos} pernos de ${j.perno.d} × ${j.perno.largo} mm.` : "",
    "",
    "PIEZAS CHICAS: no es para niños menores de 3 años, se pueden atragantar. Los imanes son peligrosos si se tragan: con imanes, sólo para adultos.",
    "",
    ...lista.map((p) => `${p.cuantos} de ${nombreBloque(p.id)} ${PALETA[p.color]?.nombre ?? ""}`),
  ].filter((x, i, l) => x || l[i - 1]).join("\r\n"))
  return out
}
export { idBloque }
export type { Solido }
