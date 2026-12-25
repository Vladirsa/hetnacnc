// PDF del Estudio de Muebles para el cliente: portada con el 3D y el precio
// aproximado, y después la lista de muebles, los acabados, los herrajes que se
// compran y los avisos. Todo se arma en el navegador con pdf-lib (sin servidor).
// Las fuentes estándar del PDF sólo traen Latin-1: lo demás se cambia o se quita.

export type MueblePdf = { clave: string; nombre: string; medidas: string; pared: string; detalle: string }
export type DatosPdf = {
  nombre: string
  fecha: Date
  /** imagen del 3D (PNG o JPEG) */
  imagen?: { bytes: Uint8Array; tipo: "png" | "jpg" }
  muebles: MueblePdf[]
  acabados: [string, string][]
  resumen: { muebles: number; piezas: number; hojas: number; tableros: number; herrajes: number; canto?: number; total: number; aparte: string[] }
  /** precio al cliente (mano de obra y ganancia del taller): si viene, la portada lo enseña en lugar del costo del material */
  venta?: { subtotal: number; iva: number; total: number; conIva: boolean; taller: string; telefono: string; condiciones: string[] }
  compras: { nombre: string; cantidad: number }[]
  avisos: string[]
  leyenda: string
  url: string
}

const MM = 72 / 25.4
const ANCHO = 215.9 * MM, ALTO = 279.4 * MM // carta
const ORILLA = 16 * MM

// a Latin-1: comillas y guiones tipográficos a los simples, lo que no exista se quita
export const latin1 = (t: string) =>
  t
    .normalize("NFC")
    .replace(/[“”«»]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/[→]/g, "->")
    .replace(/[^\x20-\x7e\xa0-\xff]/g, "")

const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-MX")}`

export async function pdfProyecto(d: DatosPdf): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib")
  const doc = await PDFDocument.create()
  doc.setTitle(latin1(`${d.nombre} - HETNA Estudio de Muebles`))
  doc.setCreator("HETNA CNC")
  const letra = await doc.embedFont(StandardFonts.Helvetica)
  const negrita = await doc.embedFont(StandardFonts.HelveticaBold)
  const NARANJA = rgb(1, 0.416, 0.102), TINTA = rgb(0.1, 0.12, 0.16), GRIS = rgb(0.42, 0.46, 0.52), LINEA = rgb(0.86, 0.88, 0.91)

  let hoja = doc.addPage([ANCHO, ALTO])
  let y = ALTO - ORILLA
  const anchoUtil = ANCHO - 2 * ORILLA

  // parte un texto en renglones que caben en "ancho"
  const renglones = (texto: string, tam: number, ancho: number, f = letra) => {
    const r: string[] = []
    for (const parrafo of latin1(texto).split("\n")) {
      let linea = ""
      // una palabra más ancha que el renglón (un nombre sin espacios) se parte por letras
      const palabras: string[] = []
      for (const pal of parrafo.split(/\s+/).filter(Boolean)) {
        let resto = pal
        while (f.widthOfTextAtSize(resto, tam) > ancho && resto.length > 1) {
          let n = resto.length - 1
          while (n > 1 && f.widthOfTextAtSize(resto.slice(0, n), tam) > ancho) n--
          palabras.push(resto.slice(0, n))
          resto = resto.slice(n)
        }
        palabras.push(resto)
      }
      for (const palabra of palabras) {
        const prueba = linea ? `${linea} ${palabra}` : palabra
        if (f.widthOfTextAtSize(prueba, tam) <= ancho || !linea) linea = prueba
        else {
          r.push(linea)
          linea = palabra
        }
      }
      r.push(linea)
    }
    return r
  }
  const pie = () => {
    hoja.drawText(latin1(`HETNA CNC · ${d.url}`), { x: ORILLA, y: ORILLA / 2, size: 8, font: letra, color: GRIS })
    const n = `${doc.getPageCount()}`
    hoja.drawText(n, { x: ANCHO - ORILLA - letra.widthOfTextAtSize(n, 8), y: ORILLA / 2, size: 8, font: letra, color: GRIS })
  }
  const nuevaHoja = () => {
    pie()
    hoja = doc.addPage([ANCHO, ALTO])
    y = ALTO - ORILLA
  }
  const espacio = (h: number) => {
    if (y - h < ORILLA + 10) nuevaHoja()
  }
  const texto = (t: string, o: { tam?: number; f?: typeof letra; color?: ReturnType<typeof rgb>; x?: number; ancho?: number; inter?: number } = {}) => {
    const tam = o.tam || 10, x = o.x ?? ORILLA, ancho = o.ancho ?? anchoUtil - (x - ORILLA)
    for (const l of renglones(t, tam, ancho, o.f)) {
      espacio(tam * 1.4)
      hoja.drawText(l, { x, y: y - tam, size: tam, font: o.f || letra, color: o.color || TINTA })
      y -= tam * (o.inter || 1.4)
    }
  }
  const titulo = (t: string, minimo = 40) => {
    espacio(minimo)
    y -= 10
    hoja.drawText(latin1(t), { x: ORILLA, y: y - 13, size: 13, font: negrita, color: TINTA })
    y -= 19
    hoja.drawLine({ start: { x: ORILLA, y }, end: { x: ANCHO - ORILLA, y }, thickness: 1, color: NARANJA })
    y -= 8
  }

  // ---- portada ----
  hoja.drawRectangle({ x: 0, y: ALTO - 22 * MM, width: ANCHO, height: 22 * MM, color: TINTA })
  hoja.drawRectangle({ x: ORILLA, y: ALTO - 15 * MM, width: 21 * MM, height: 8 * MM, color: NARANJA })
  hoja.drawText("HETNA", { x: ORILLA + 2.6 * MM, y: ALTO - 12.6 * MM, size: 13, font: negrita, color: TINTA })
  hoja.drawText("Estudio de Muebles", { x: ORILLA + 25 * MM, y: ALTO - 12.6 * MM, size: 13, font: letra, color: rgb(1, 1, 1) })
  y = ALTO - 22 * MM - 10 * MM
  texto(d.nombre, { tam: 22, f: negrita })
  texto(`${d.fecha.toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" })} · ${d.resumen.muebles} muebles · ${d.resumen.piezas} piezas`, { tam: 10, color: GRIS })
  y -= 6

  if (d.imagen) {
    try {
      const img = d.imagen.tipo === "png" ? await doc.embedPng(d.imagen.bytes) : await doc.embedJpg(d.imagen.bytes)
      const k = Math.min(anchoUtil / img.width, (110 * MM) / img.height)
      const w = img.width * k, h = img.height * k
      hoja.drawRectangle({ x: ORILLA, y: y - h - 4, width: anchoUtil, height: h + 8, color: rgb(0.96, 0.95, 0.93) })
      hoja.drawImage(img, { x: ORILLA + (anchoUtil - w) / 2, y: y - h, width: w, height: h })
      y -= h + 14
    } catch {
      // imagen dañada: el PDF sale sin ella
    }
  }

  // precio
  const cajaPrecio = (rotulo: string, monto: number, det: string[]) => {
    const lineasDet = det.flatMap((l) => renglones(l, 9, anchoUtil / 2 - 8 * MM))
    const cajaH = Math.max(30 * MM, 8 * MM + lineasDet.length * 12)
    espacio(cajaH + 10)
    hoja.drawRectangle({ x: ORILLA, y: y - cajaH, width: anchoUtil, height: cajaH, borderColor: LINEA, borderWidth: 1, color: rgb(1, 0.97, 0.94) })
    hoja.drawText(rotulo, { x: ORILLA + 5 * MM, y: y - 8 * MM, size: 10, font: negrita, color: GRIS })
    hoja.drawText(pesos(monto), { x: ORILLA + 5 * MM, y: y - 18 * MM, size: 26, font: negrita, color: TINTA })
    let yd = y - 8 * MM
    for (const r of lineasDet) {
      hoja.drawText(r, { x: ORILLA + anchoUtil / 2, y: yd, size: 9, font: letra, color: TINTA })
      yd -= 12
    }
    y -= cajaH + 6
  }
  if (d.venta) {
    // para el cliente: el precio del taller, sin el costo del material ni la ganancia
    const v = d.venta
    cajaPrecio(v.conIva ? "Precio, IVA incluido" : "Precio", v.total, [...(v.conIva ? [`Subtotal: ${pesos(v.subtotal)}`, `IVA (16%): ${pesos(v.iva)}`] : ["Precio sin IVA"]), ...v.condiciones, ...(d.resumen.aparte.length ? [`Se cotiza aparte: ${d.resumen.aparte.join(", ")}`] : [])])
    if (v.taller || v.telefono) texto([v.taller, v.telefono].filter(Boolean).join(" · "), { tam: 9, f: negrita })
    texto(`Incluye materiales, herrajes y fabricación${d.resumen.aparte.length ? ", menos lo que se cotiza aparte" : ""}. Precio sujeto a confirmar medidas en sitio.`, { tam: 8, color: GRIS })
  } else {
    cajaPrecio("Tableros y herrajes, aproximado", d.resumen.total, [`Tableros (${d.resumen.hojas} hojas): ${pesos(d.resumen.tableros)}`, `Herrajes: ${pesos(d.resumen.herrajes)}`, ...(d.resumen.canto ? [`Canto: ${pesos(d.resumen.canto)}`] : []), ...(d.resumen.aparte.length ? [`Aparte: ${d.resumen.aparte.join(", ")}`] : [])])
    texto(d.leyenda, { tam: 8, color: GRIS })
    texto("No incluye corte, enchapado de cantos, armado, flete ni instalación: eso lo cotiza el taller.", { tam: 8, color: GRIS })
  }

  // ---- muebles ----
  titulo("Muebles", 100) // el título no se queda solo al pie: pide lugar para el encabezado y una fila
  const cols = [{ t: "", w: 12 * MM }, { t: "Mueble", w: 54 * MM }, { t: "Ancho × alto × fondo", w: 40 * MM }, { t: "Pared", w: 30 * MM }, { t: "Frente y detalle", w: anchoUtil - 136 * MM }]
  const encabezado = cols.map((c) => c.t)
  const fila = (vals: string[], f = letra, fondo?: ReturnType<typeof rgb>) => {
    const partes = vals.map((v, i) => renglones(v, 9, cols[i].w - 4, f))
    const h = Math.max(...partes.map((p) => p.length)) * 11 + 6
    if (y - h < ORILLA + 10) {
      // hoja nueva a media tabla: se repite el encabezado
      nuevaHoja()
      if (vals !== encabezado) fila(encabezado, negrita, rgb(0.95, 0.96, 0.97))
    }
    if (fondo) hoja.drawRectangle({ x: ORILLA, y: y - h, width: anchoUtil, height: h, color: fondo })
    let x = ORILLA
    partes.forEach((p, i) => {
      p.forEach((l, j) => hoja.drawText(l, { x: x + 2, y: y - 12 - j * 11, size: 9, font: f, color: i === 0 ? GRIS : TINTA }))
      x += cols[i].w
    })
    y -= h
    hoja.drawLine({ start: { x: ORILLA, y }, end: { x: ANCHO - ORILLA, y }, thickness: 0.5, color: LINEA })
  }
  fila(encabezado, negrita, rgb(0.95, 0.96, 0.97))
  for (const m of d.muebles) fila([m.clave, m.nombre, m.medidas, m.pared, m.detalle])

  // ---- acabados ----
  titulo("Acabados")
  for (const [k, v] of d.acabados) {
    espacio(14)
    hoja.drawText(latin1(k), { x: ORILLA, y: y - 10, size: 10, font: negrita, color: TINTA })
    hoja.drawText(latin1(v), { x: ORILLA + 45 * MM, y: y - 10, size: 10, font: letra, color: TINTA })
    y -= 15
  }

  // ---- herrajes ----
  if (d.compras.length) {
    titulo("Herrajes y lo que se compra")
    for (const c of d.compras) texto(`${c.cantidad} × ${c.nombre}`, { tam: 10 })
  }

  // ---- avisos ----
  if (d.avisos.length) {
    titulo("Revisa antes de fabricar")
    for (const a of d.avisos) texto(`- ${a}`, { tam: 9.5 })
  }

  titulo("Siguiente paso")
  if (d.venta) {
    // el PDF lo entrega un taller a su cliente: no se le manda a pedir cotización a otros talleres
    const quien = [d.venta.taller, d.venta.telefono].filter(Boolean).join(", ")
    texto(`Para apartar tu pedido o cambiar algo del diseño${quien ? `, comunícate con ${quien}` : ", comunícate con tu taller"}. Las medidas se confirman en sitio antes de cortar.`, { tam: 10 })
  } else texto(`Abre tu diseño en ${d.url}, ve a «Piezas y fabricar» y pide cotización: los talleres de HETNA te mandan su precio por cortarlo, enchaparlo y armarlo. También puedes descargar los archivos para cortarlo en tu propia router CNC.`, { tam: 10 })
  pie()
  return doc.save()
}
