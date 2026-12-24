// PDF de la lista de corte y las etiquetas de las piezas de un proyecto.
//
// - Primero la lista de corte: número, pieza, medidas, material y en qué hoja va.
// - Luego las etiquetas para hojas carta de 30 etiquetas (2 5/8" × 1", 3 × 10),
//   las que se venden en papelerías. Cada una lleva el número grande (el mismo
//   que va dibujado en la pieza dentro del DXF), su QR y lo que es la pieza.
//   Se pegan al despegar cada pieza de la hoja: al armar ya no hay que adivinar.
//
// El QR lleva el texto de la etiqueta (no una liga): se lee sin internet.
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib"
import { codigoQR } from "./qr"
import type { FilaCorte } from "./hojasFabricar"

const PT = 72 // puntos por pulgada
const CARTA = { w: 8.5 * PT, h: 11 * PT }
// etiqueta 2 5/8" × 1": 3 columnas, 10 renglones
const ET = { w: 2.625 * PT, h: 1 * PT, x0: 0.1875 * PT, y0: 0.5 * PT, pasoX: 2.75 * PT, cols: 3, filas: 10 }
const TINTA = rgb(0.1, 0.1, 0.12)
const GRIS = rgb(0.42, 0.45, 0.5)

// Helvetica de pdf-lib solo escribe WinAnsi: lo demás se cambia o se quita
const limpio = (s: string) =>
  s
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u201C\u201D«»]/g, '"')
    .replace(/[^\x20-\x7E\u00A0-\u00FF\u20AC\u2018\u2019\u2022\u2026]/g, "")

function cortar(t: string, f: PDFFont, tam: number, ancho: number) {
  if (f.widthOfTextAtSize(t, tam) <= ancho) return t
  let s = t
  while (s.length > 1 && f.widthOfTextAtSize(`${s}…`, tam) > ancho) s = s.slice(0, -1)
  return `${s.trimEnd()}…`
}

// en dos renglones que quepan en el ancho
function dosRenglones(t: string, f: PDFFont, tam: number, ancho: number): string[] {
  if (f.widthOfTextAtSize(t, tam) <= ancho) return [t]
  const palabras = t.split(" ")
  let a = ""
  for (let i = 0; i < palabras.length; i++) {
    const prueba = a ? `${a} ${palabras[i]}` : palabras[i]
    if (f.widthOfTextAtSize(prueba, tam) > ancho) {
      if (!a) return [cortar(t, f, tam, ancho)]
      return [a, cortar(palabras.slice(i).join(" "), f, tam, ancho)]
    }
    a = prueba
  }
  return [a]
}

const medidas = (r: FilaCorte) => `${r.largo} × ${r.ancho} × ${Math.round(r.grosor * 10) / 10} mm`

/** Texto del QR de una pieza: corto, para que el código salga poco denso y se lea impreso en papelería. */
export const textoQR = (r: FilaCorte) => `#${r.n} ${r.nombre.slice(0, 48)} ${r.largo}x${r.ancho}x${Math.round(r.grosor * 10) / 10}`

function qr(page: PDFPage, texto: string, x: number, y: number, lado: number) {
  const data = codigoQR(texto)
  const size = data.length
  const m = lado / size
  // un rectángulo por cada tramo de módulos negros seguidos del renglón (no uno por módulo)
  for (let i = 0; i < size; i++)
    for (let j = 0; j < size; j++) {
      if (!data[i][j]) continue
      let k = j
      while (k + 1 < size && data[i][k + 1]) k++
      page.drawRectangle({ x: x + j * m, y: y + lado - (i + 1) * m, width: (k - j + 1) * m + 0.05, height: m + 0.05, color: TINTA })
      j = k
    }
}

export async function etiquetasPdf(lista: FilaCorte[], o: { proyecto: string; fecha?: Date }): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  pdf.setTitle(limpio(`${o.proyecto}: lista de corte y etiquetas`))
  pdf.setProducer("HETNA CNC")
  const f = await pdf.embedFont(StandardFonts.Helvetica)
  const fb = await pdf.embedFont(StandardFonts.HelveticaBold)
  const proyecto = limpio(o.proyecto) || "Proyecto"
  const fecha = (o.fecha || new Date()).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" })

  // ---- lista de corte ----
  const M = 0.6 * PT
  const cols = [
    { t: "#", x: M, w: 26 },
    { t: "Pieza", x: M + 30, w: 164 },
    { t: "Medidas", x: M + 198, w: 90 },
    { t: "Canto", x: M + 292, w: 84 },
    { t: "Material", x: M + 380, w: 84 },
    { t: "Hoja", x: M + 468, w: CARTA.w - M - (M + 468) },
  ]
  let page = pdf.addPage([CARTA.w, CARTA.h])
  let y = CARTA.h - M
  const encabezado = (primera: boolean) => {
    if (primera) {
      page.drawText(cortar(proyecto, fb, 16, CARTA.w - 2 * M), { x: M, y: y - 16, size: 16, font: fb, color: TINTA })
      y -= 22
      page.drawText(`Lista de corte · ${lista.length} ${lista.length === 1 ? "pieza" : "piezas"} · ${fecha}`, { x: M, y: y - 10, size: 10, font: f, color: GRIS })
      y -= 16
      page.drawText("El número de cada pieza va en el archivo (DXF, capa ETIQUETA: se marca, no se corta) y en su etiqueta. Medidas: largo × ancho × grosor. Canto: orillas largas (L) y cortas (C), y dónde van.", { x: M, y: y - 9, size: 8.5, font: f, color: GRIS })
      y -= 22
    }
    for (const c of cols) page.drawText(c.t, { x: c.x, y: y - 9, size: 9, font: fb, color: TINTA })
    y -= 14
    page.drawLine({ start: { x: M, y }, end: { x: CARTA.w - M, y }, thickness: 0.6, color: GRIS })
    y -= 4
  }
  encabezado(true)
  for (const r of lista) {
    if (y < M + (r.corte ? 24 : 14)) {
      page = pdf.addPage([CARTA.w, CARTA.h])
      y = CARTA.h - M
      encabezado(false)
    }
    const celdas = [String(r.n), limpio(r.nombre), limpio(medidas(r)), r.canto || "-", limpio(r.material), limpio(r.hoja)]
    celdas.forEach((t, i) => page.drawText(cortar(t, i === 0 ? fb : f, 8.5, cols[i].w), { x: cols[i].x, y: y - 9, size: 8.5, font: i === 0 ? fb : f, color: TINTA }))
    y -= 13
    if (r.corte) {
      page.drawText(`Cortar a ${r.corte.largo} × ${r.corte.ancho} mm`, { x: cols[2].x, y: y - 6, size: 7.5, font: f, color: GRIS })
      y -= 10
    }
  }

  // ---- etiquetas ----
  const porHoja = ET.cols * ET.filas
  for (let k = 0; k < lista.length; k++) {
    if (k % porHoja === 0) page = pdf.addPage([CARTA.w, CARTA.h])
    const r = lista[k]
    const i = k % porHoja
    const x = ET.x0 + (i % ET.cols) * ET.pasoX
    const yTop = CARTA.h - ET.y0 - Math.floor(i / ET.cols) * ET.h
    const pad = 6
    const lado = ET.h - 2 * pad
    qr(page, textoQR(r), x + pad, yTop - pad - lado, lado)
    const tx = x + pad + lado + 6
    const ancho = ET.w - (tx - x) - pad
    const num = `#${r.n}`
    page.drawText(num, { x: tx, y: yTop - pad - 17, size: 18, font: fb, color: TINTA })
    page.drawText(cortar(limpio(proyecto), f, 6.5, ancho - fb.widthOfTextAtSize(num, 18) - 4), { x: tx + fb.widthOfTextAtSize(num, 18) + 4, y: yTop - pad - 8, size: 6.5, font: f, color: GRIS })
    const renglones = dosRenglones(limpio(r.nombre), fb, 7.5, ancho)
    renglones.forEach((t, j) => page.drawText(t, { x: tx, y: yTop - pad - 28 - j * 9, size: 7.5, font: fb, color: TINTA }))
    page.drawText(cortar(limpio(`${medidas(r)}${r.corte ? ` · cortar ${r.corte.largo} × ${r.corte.ancho}` : ""}${r.canto ? ` · canto ${r.canto}` : ""} · ${r.material}`), f, 6.5, ancho), { x: tx, y: yTop - ET.h + pad + 1, size: 6.5, font: f, color: TINTA })
  }
  return pdf.save()
}
