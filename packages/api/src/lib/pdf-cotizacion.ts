// Fase 13: PDF de la cotización de un taller, hecho por HETNA.
//
// Desde la Fase 12 el taller arma su cotización dentro de HETNA (conceptos,
// envío e IVA). Algunos clientes necesitan un PDF para su área de compras; este
// lo genera HETNA con el mismo formato para todos los talleres: folio, taller,
// tabla de conceptos, totales y condiciones.
//
// El PDF no lleva teléfono, correo ni liga secreta de la solicitud: se puede
// reenviar dentro de la empresa del cliente sin abrirle la solicitud a nadie,
// y el trato con el taller sigue dentro de HETNA.
import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib"

import { textoSeguro } from "./pdf-entrega"
import type { Cotizacion, Totales } from "./cotizacion-propuesta"

export type DatosPdfCotizacion = {
  folio: string
  fecha: Date
  version: number
  taller: string
  verificado: boolean
  moneda: string
  precio: number
  /** La cotización armada en HETNA; null si el taller sólo dio el precio total (propuesta de antes) */
  cotizacion: (Cotizacion & Totales) | null
  incluye_envio: boolean
  dias: number
  fecha_entrega: string | null
  vence: Date | null
  anticipo_pct: number | null
  materiales: string
  operaciones: string
  condiciones_pago: string
  garantia: string
  observaciones: string
  condiciones: string
}

const NARANJA = rgb(0.761, 0.337, 0.039) // #C2560A
const TINTA = rgb(0.106, 0.106, 0.094) // #1B1B18
const GRIS = rgb(0.42, 0.416, 0.388) // #6B6A63
const LINEA = rgb(0.906, 0.894, 0.863) // #E7E4DC
const FONDO = rgb(0.98, 0.976, 0.965) // #FAF9F6

const fechaLarga = (d: Date) =>
  d.toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Mexico_City" })
const dinero = (n: number) => `$${n.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const cantidadTexto = (n: number) => n.toLocaleString("es-MX", { maximumFractionDigits: 3 })

/** Parte un texto en renglones que caben en `ancho` (una palabra muy larga se corta). */
export function partirTexto(texto: string, fuente: PDFFont, tam: number, ancho: number): string[] {
  const lineas: string[] = []
  for (const parrafo of textoSeguro(texto).split("\n")) {
    let actual = ""
    for (let palabra of parrafo.split(/\s+/).filter(Boolean)) {
      while (fuente.widthOfTextAtSize(palabra, tam) > ancho && palabra.length > 1) {
        let corte = palabra.length - 1
        while (corte > 1 && fuente.widthOfTextAtSize(palabra.slice(0, corte), tam) > ancho) corte--
        if (actual) {
          lineas.push(actual)
          actual = ""
        }
        lineas.push(palabra.slice(0, corte))
        palabra = palabra.slice(corte)
      }
      const prueba = actual ? `${actual} ${palabra}` : palabra
      if (fuente.widthOfTextAtSize(prueba, tam) <= ancho || !actual) actual = prueba
      else {
        lineas.push(actual)
        actual = palabra
      }
    }
    lineas.push(actual)
  }
  return lineas
}

/** Nombre del archivo: Cotizacion_HET-00014_Taller-Ejemplo_v2.pdf */
export function nombrePdfCotizacion(folio: string, taller: string, version: number): string {
  const limpio = textoSeguro(taller)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "taller"
  return `Cotizacion_${folio}_${limpio}${version > 1 ? `_v${version}` : ""}.pdf`
}

export async function generarPdfCotizacion(d: DatosPdfCotizacion): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  pdf.setTitle(textoSeguro(`Cotización ${d.folio} - ${d.taller}`))
  pdf.setAuthor("HETNA")
  pdf.setCreator("hetnacnc.com")
  const normal = await pdf.embedFont(StandardFonts.Helvetica)
  const negrita = await pdf.embedFont(StandardFonts.HelveticaBold)

  const A4: [number, number] = [595.28, 841.89]
  const M = 48
  const ANCHO = A4[0] - M * 2
  let pagina = pdf.addPage(A4)
  let y = A4[1] - M

  const nuevaSiFalta = (alto: number) => {
    if (y - alto < M + 40) {
      pagina = pdf.addPage(A4)
      y = A4[1] - M
    }
  }
  const texto = (t: string, x: number, o: { tam?: number; fuente?: PDFFont; color?: ReturnType<typeof rgb>; derecha?: boolean } = {}) => {
    const tam = o.tam ?? 10
    const fuente = o.fuente ?? normal
    const limpio = textoSeguro(t)
    const xx = o.derecha ? x - fuente.widthOfTextAtSize(limpio, tam) : x
    pagina.drawText(limpio, { x: xx, y, size: tam, font: fuente, color: o.color ?? TINTA })
  }
  const parrafo = (t: string, o: { tam?: number; fuente?: PDFFont; color?: ReturnType<typeof rgb>; despues?: number } = {}) => {
    const tam = o.tam ?? 10
    for (const l of partirTexto(t, o.fuente ?? normal, tam, ANCHO)) {
      nuevaSiFalta(tam + 4)
      y -= tam + 4
      texto(l, M, o)
    }
    y -= o.despues ?? 4
  }
  const titulo = (t: string) => {
    nuevaSiFalta(34)
    y -= 18
    texto(t, M, { tam: 12, fuente: negrita, color: NARANJA })
    y -= 4
  }

  // Encabezado
  y -= 20
  texto("HETNA", M, { tam: 20, fuente: negrita, color: NARANJA })
  texto("Cotización", A4[0] - M, { tam: 16, fuente: negrita, derecha: true })
  y -= 16
  texto("hetnacnc.com", M, { tam: 9, color: GRIS })
  texto(`Solicitud ${d.folio}${d.version > 1 ? ` · versión ${d.version}` : ""}`, A4[0] - M, { tam: 9, color: GRIS, derecha: true })
  y -= 12
  texto(`Fecha: ${fechaLarga(d.fecha)}`, A4[0] - M, { tam: 9, color: GRIS, derecha: true })
  y -= 12
  pagina.drawLine({ start: { x: M, y }, end: { x: A4[0] - M, y }, thickness: 1, color: LINEA })

  // Taller
  y -= 22
  texto("Taller", M, { tam: 9, color: GRIS })
  y -= 14
  texto(d.taller + (d.verificado ? "  (verificado por HETNA)" : ""), M, { tam: 12, fuente: negrita })
  y -= 6

  // Tabla de conceptos
  titulo("Conceptos")
  const colCant = M + ANCHO * 0.58
  const colPu = M + ANCHO * 0.79
  const colImp = A4[0] - M
  const anchoDesc = ANCHO * 0.5
  const encabezado = () => {
    y -= 16
    pagina.drawRectangle({ x: M, y: y - 5, width: ANCHO, height: 18, color: FONDO })
    texto("Concepto", M + 6, { tam: 9, fuente: negrita, color: GRIS })
    texto("Cantidad", colCant, { tam: 9, fuente: negrita, color: GRIS, derecha: true })
    texto("Precio unitario", colPu, { tam: 9, fuente: negrita, color: GRIS, derecha: true })
    texto("Importe", colImp - 6, { tam: 9, fuente: negrita, color: GRIS, derecha: true })
    y -= 8
  }
  encabezado()
  const filas = d.cotizacion
    ? d.cotizacion.conceptos.map((c) => ({ desc: c.descripcion, cant: cantidadTexto(c.cantidad), pu: dinero(c.precio_unitario), imp: dinero(Math.round(c.cantidad * c.precio_unitario * 100) / 100) }))
    : [{ desc: "Trabajo completo (el taller dio sólo el precio total)", cant: "1", pu: dinero(d.precio), imp: dinero(d.precio) }]
  for (const f of filas) {
    const renglones = partirTexto(f.desc, normal, 9.5, anchoDesc)
    const alto = renglones.length * 13 + 6
    if (y - alto < M + 40) {
      pagina = pdf.addPage(A4)
      y = A4[1] - M
      encabezado()
    }
    y -= 13
    texto(f.cant, colCant, { tam: 9.5, derecha: true })
    texto(f.pu, colPu, { tam: 9.5, derecha: true })
    texto(f.imp, colImp - 6, { tam: 9.5, derecha: true })
    renglones.forEach((r, i) => {
      if (i) y -= 13
      texto(r, M + 6, { tam: 9.5 })
    })
    y -= 6
    pagina.drawLine({ start: { x: M, y }, end: { x: A4[0] - M, y }, thickness: 0.5, color: LINEA })
  }

  // Totales
  const totales: [string, string, boolean][] = d.cotizacion
    ? [
        ["Subtotal", dinero(d.cotizacion.subtotal), false],
        ["Envío", d.cotizacion.envio > 0 ? dinero(d.cotizacion.envio) : d.incluye_envio ? "Incluido" : "No incluido", false],
        ["IVA", d.cotizacion.mas_iva ? `${dinero(d.cotizacion.iva)} (16%)` : "Incluido en los precios", false],
        [`Total ${d.moneda}`, dinero(d.cotizacion.total), true],
      ]
    : [
        ["Envío", d.incluye_envio ? "Incluido" : "No incluido", false],
        [`Total ${d.moneda}`, dinero(d.precio), true],
      ]
  nuevaSiFalta(totales.length * 16 + 10)
  y -= 6
  for (const [k, v, fuerte] of totales) {
    y -= fuerte ? 18 : 14
    texto(k, colPu, { tam: fuerte ? 11.5 : 9.5, fuente: fuerte ? negrita : normal, color: fuerte ? TINTA : GRIS, derecha: true })
    texto(v, colImp - 6, { tam: fuerte ? 11.5 : 9.5, fuente: fuerte ? negrita : normal, derecha: true })
  }

  // Entrega y condiciones
  titulo("Entrega y condiciones")
  const datos: [string, string][] = [
    ["Días de fabricación", `${d.dias} ${d.dias === 1 ? "día" : "días"}`],
    ["Entrega estimada", d.fecha_entrega ? fechaLarga(new Date(`${d.fecha_entrega}T12:00:00-06:00`)) : ""],
    ["Vigencia de la cotización", d.vence ? `hasta el ${fechaLarga(d.vence)}` : ""],
    ["Anticipo", d.anticipo_pct && d.anticipo_pct < 100 ? `${d.anticipo_pct}% para empezar` : "Pago completo al elegir"],
    ["Forma de pago", d.condiciones_pago],
    ["Garantía", d.garantia],
    ["Material y especificaciones", d.materiales],
    ["Procesos", d.operaciones],
    ["Observaciones técnicas", d.observaciones],
    ["Condiciones", d.condiciones],
  ]
  for (const [k, v] of datos.filter(([, v]) => String(v || "").trim())) {
    nuevaSiFalta(30)
    y -= 6
    parrafo(k, { tam: 9, fuente: negrita, color: GRIS, despues: 0 })
    parrafo(v, { tam: 10, despues: 2 })
  }

  // Pie
  y -= 10
  parrafo(
    "Cotización generada por HETNA con los datos que el taller capturó en la plataforma. Para contratar, elige la propuesta y paga dentro de hetnacnc.com: así tu pago queda protegido. El taller no puede pedirte pagos fuera de HETNA.",
    { tam: 8.5, color: GRIS }
  )

  // Número de página
  const paginas = pdf.getPages()
  paginas.forEach((pg, i) => {
    const t = textoSeguro(`${d.folio} · página ${i + 1} de ${paginas.length}`)
    pg.drawText(t, { x: A4[0] - M - normal.widthOfTextAtSize(t, 8), y: M - 16, size: 8, font: normal, color: GRIS })
  })
  return pdf.save()
}
