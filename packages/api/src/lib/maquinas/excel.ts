// Plantilla de Excel por tipo de máquina y lectura de la plantilla llena (carga masiva).
// Una hoja por tipo; la fila 1 trae el nombre de cada columna (lo que ve el vendedor) y la
// fila 2 la clave interna (oculta), para que reordenar o renombrar columnas no rompa nada.
import ExcelJS from "exceljs"

import { CAMPOS_OFERTA, CATEGORIAS, ETIQUETAS, MAX_ETIQUETAS, MIN_FOTOS, camposDe, categoriaPorSlug, type Campo } from "./catalogo"

const EXTRA_INICIO: Campo[] = [{ clave: "precio_mxn", nombre: "Precio (MXN)", tipo: "numero", obligatorio: true }]
const EXTRA_FIN: Campo[] = [
  { clave: "fotos", nombre: `Fotos (ligas https separadas con |, mínimo ${MIN_FOTOS}, fondo blanco)`, tipo: "texto", obligatorio: true },
  { clave: "descripcion", nombre: "Descripción", tipo: "texto" },
  { clave: "etiquetas", nombre: `Etiquetas (máximo ${MAX_ETIQUETAS}, separadas con |)`, tipo: "texto" },
]

export const columnasDe = (slug: string): Campo[] => {
  const cat = categoriaPorSlug(slug)
  return cat ? [...camposDe(cat), ...EXTRA_INICIO, ...CAMPOS_OFERTA, ...EXTRA_FIN] : []
}

export async function plantillaExcel(slugs?: string[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook()
  wb.creator = "HETNA CNC"
  const ayuda = wb.addWorksheet("Instrucciones")
  ayuda.columns = [{ width: 110 }]
  ;[
    "Catálogo de maquinaria CNC de HETNA: plantilla de carga",
    "",
    "1. Usa una hoja por tipo de máquina. Una fila por máquina.",
    "2. Las columnas con * son obligatorias: si falta una, esa máquina no se publica.",
    "3. En las columnas con lista, elige un valor de la lista (sí/no se escribe Sí o No).",
    "4. Varias opciones o varias fotos van separadas con | (barra vertical).",
    `5. Fotos: mínimo ${MIN_FOTOS}, con fondo blanco, como ligas https (de tu sitio o de Google Drive público).`,
    "6. Si el modelo ya está en HETNA (misma marca y modelo), sólo se agrega tu oferta: tu precio, entrega y garantía.",
    "7. Manda el archivo desde tu panel de vendedor o a contacto@hetnacnc.com y lo revisamos antes de publicar.",
    "",
    "Etiquetas permitidas:",
    ...Object.entries(ETIQUETAS).map(([k, v]) => `  ${k}: ${v.join(" | ")}`),
  ].forEach((t, i) => { const c = ayuda.getCell(i + 1, 1); c.value = t; if (i === 0) c.font = { bold: true, size: 14 } })

  for (const cat of CATEGORIAS.filter((c) => !slugs?.length || slugs.includes(c.slug))) {
    const ws = wb.addWorksheet(cat.nombre.slice(0, 31))
    const cols = columnasDe(cat.slug)
    ws.columns = cols.map((c) => ({ width: Math.min(40, Math.max(14, c.nombre.length + 4)) }))
    cols.forEach((c, i) => {
      const h = ws.getCell(1, i + 1)
      h.value = `${c.nombre}${c.unidad ? ` (${c.unidad})` : ""}${c.obligatorio ? " *" : ""}`
      h.font = { bold: true, color: { argb: c.obligatorio ? "FFB42318" : "FF142033" } }
      h.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3EFE6" } }
      h.alignment = { wrapText: true, vertical: "top" }
      if (c.ayuda) h.note = c.ayuda
      ws.getCell(2, i + 1).value = c.clave
      const lista = c.tipo === "si_no" ? ["Sí", "No"] : c.tipo === "opcion" ? [...(c.opciones || [])] : null
      // Listas desplegables en 300 filas (las opciones con coma no caben en una lista en línea)
      if (lista && lista.join(",").length < 250 && !lista.some((x) => x.includes(","))) {
        for (let r = 3; r <= 302; r++) ws.getCell(r, i + 1).dataValidation = { type: "list", allowBlank: true, formulae: [`"${lista.join(",")}"`] }
      } else if (lista) {
        h.note = `${c.ayuda ? `${c.ayuda}\n` : ""}Opciones: ${lista.join(" | ")}`
      }
    })
    ws.getRow(1).height = 46
    ws.getRow(2).hidden = true
    ws.views = [{ state: "frozen", ySplit: 2 }]
    ws.getCell("A1").note = `Tipo: ${cat.slug}`
  }
  return Buffer.from(await wb.xlsx.writeBuffer())
}

export type FilaMaquina = { hoja: string; fila: number; categoria: string; datos: Record<string, unknown> }

/** Lee una plantilla llena: devuelve una entrada por fila con datos (sin las vacías). */
export async function leerExcel(buf: Buffer): Promise<FilaMaquina[]> {
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(buf as any)
  const out: FilaMaquina[] = []
  wb.eachSheet((ws) => {
    const cat = CATEGORIAS.find((c) => c.nombre.slice(0, 31) === ws.name) || CATEGORIAS.find((c) => String(ws.getCell("A1").note || "").includes(c.slug))
    if (!cat) return
    const claves: string[] = []
    ws.getRow(2).eachCell({ includeEmpty: true }, (c, i) => { claves[i] = String(c.value ?? "").trim() })
    ws.eachRow((row, r) => {
      if (r <= 2) return
      const datos: Record<string, unknown> = {}
      row.eachCell((c, i) => {
        const k = claves[i]
        if (!k) return
        const v: any = c.value
        datos[k] = v && typeof v === "object" ? (v.text ?? v.result ?? v.hyperlink ?? String(v)) : v
      })
      if (Object.values(datos).some((x) => x !== null && x !== undefined && String(x).trim() !== "")) out.push({ hoja: ws.name, fila: r, categoria: cat.slug, datos })
    })
  })
  return out
}

/** Separa una fila en lo que va al modelo, a la oferta y lo demás (fotos, etiquetas). */
export function partirFila(f: FilaMaquina) {
  const d = f.datos
  const lista = (v: unknown) => String(v ?? "").split("|").map((s) => s.trim()).filter(Boolean)
  const oferta: Record<string, unknown> & { precio_mxn: unknown } = { precio_mxn: d.precio_mxn }
  for (const c of CAMPOS_OFERTA) oferta[c.clave] = d[c.clave]
  const ficha: Record<string, unknown> = {}
  const cat = categoriaPorSlug(f.categoria)!
  for (const c of camposDe(cat)) ficha[c.clave] = c.tipo === "multi" ? lista(d[c.clave]) : d[c.clave]
  return { categoria: f.categoria, ficha, oferta, imagenes: lista(d.fotos), etiquetas: lista(d.etiquetas), descripcion: String(d.descripcion ?? "") }
}
