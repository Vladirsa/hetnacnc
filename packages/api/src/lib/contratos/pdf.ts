// PDF del contrato: el texto solo (para leerlo antes de aceptar) o con la constancia
// de aceptación al inicio. Sale del texto guardado con esa huella, no del vigente.
// Fechas del archivo fijas: el mismo folio da siempre el mismo PDF.
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib"

import { textoSeguro } from "../pdf-entrega"
import { folioContrato, type Aceptacion } from "./aceptaciones"
import { PRESTADOR, type TextoContrato, type TipoContrato } from "./datos"
import { huellaDe, trozos } from "./texto"

const NARANJA = rgb(0.761, 0.337, 0.039)
const TINTA = rgb(0.106, 0.106, 0.094)
const GRIS = rgb(0.42, 0.416, 0.388)
const LINEA = rgb(0.9, 0.89, 0.86)
const W = 595, H = 842, M = 54

const ORIGEN: Record<string, string> = {
  panel: "Panel del taller, casilla «He leído y acepto»",
  registro_taller: "Formulario de registro de talleres, casilla de aceptación",
  app: "App Cotizador, al activar la cuenta",
  registro: "Creación de su cuenta en la tienda",
  compra: "Botón de pago de una compra",
  solicitud: "Envío de una solicitud de cotización",
}

export const fechaHora = (d: string | Date) =>
  `${new Date(d).toLocaleString("es-MX", { timeZone: "America/Mexico_City", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })} (hora del centro de México)`

export async function pdfContrato(d: { tipo: TipoContrato; version: string; texto: TextoContrato; aceptacion?: Aceptacion | null; anexo?: Aceptacion["anexo"] }): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  const a = d.aceptacion || null
  const sha = a?.sha256 || huellaDe(d.texto, d.version)
  pdf.setTitle(textoSeguro(d.texto.titulo))
  pdf.setAuthor("HETNA CNC")
  pdf.setProducer("hetnacnc.com")
  pdf.setCreator("hetnacnc.com")
  const fija = new Date(a ? a.aceptado : 0)
  pdf.setCreationDate(fija)
  pdf.setModificationDate(fija)
  const normal = await pdf.embedFont(StandardFonts.Helvetica)
  const negrita = await pdf.embedFont(StandardFonts.HelveticaBold)
  const mono = await pdf.embedFont(StandardFonts.Courier)

  let pag!: PDFPage
  let y = 0
  const nueva = () => {
    pag = pdf.addPage([W, H])
    pag.drawText("HETNA CNC", { x: M, y: H - 40, size: 11, font: negrita, color: NARANJA })
    const der = textoSeguro(a ? `Folio ${folioContrato(a)} · versión ${d.version}` : `Versión ${d.version}`)
    pag.drawText(der, { x: W - M - normal.widthOfTextAtSize(der, 8.5), y: H - 40, size: 8.5, font: normal, color: GRIS })
    pag.drawLine({ start: { x: M, y: H - 48 }, end: { x: W - M, y: H - 48 }, thickness: 0.6, color: LINEA })
    y = H - 70
  }
  const cabe = (alto: number) => {
    if (y - alto < M) nueva()
  }

  /** Párrafo con negritas y ligas, partido por palabras. */
  const parrafo = (t: string, o: { tam?: number; sangria?: number; vineta?: boolean; todo?: "negrita"; esp?: number; color?: any } = {}) => {
    const tam = o.tam ?? 9.6, x0 = M + (o.sangria ?? 0), der = W - M
    type P = { w: string; f: PDFFont; pega: boolean }
    const pals: P[] = []
    let ultimo = ""
    for (const z of trozos(t)) {
      const f = z.negrita || o.todo ? negrita : normal
      const cuerpo = textoSeguro(z.href ? `${z.t} (hetnacnc.com/mx${z.href})` : z.t)
      cuerpo.split(/(\s+)/).forEach((w, i) => {
        if (!w || /^\s+$/.test(w)) return
        pals.push({ w, f, pega: i === 0 && pals.length > 0 && !/\s$/.test(ultimo) })
      })
      ultimo = cuerpo
    }
    const esp = normal.widthOfTextAtSize(" ", tam)
    let linea: { p: P; x: number }[] = []
    let x = x0
    let primera = true
    const suelta = () => {
      if (!linea.length) return
      cabe(tam * 1.42)
      if (primera && o.vineta) pag.drawText("•", { x: x0 - 10, y, size: tam, font: normal, color: NARANJA })
      primera = false
      for (const l of linea) pag.drawText(l.p.w, { x: l.x, y, size: tam, font: l.p.f, color: o.color ?? TINTA })
      y -= tam * 1.42
      linea = []
      x = x0
    }
    pals.forEach((p, i) => {
      const w = p.f.widthOfTextAtSize(p.w, tam)
      const sep = linea.length && !p.pega ? esp : 0
      // Lo que va pegado (el punto después de una liga) no se queda solo en otro renglón
      let junto = w
      for (let j = i + 1; pals[j]?.pega; j++) junto += pals[j].f.widthOfTextAtSize(pals[j].w, tam)
      if (linea.length && !p.pega && x + sep + junto > der) suelta()
      const xx = linea.length ? x + sep : x0
      linea.push({ p, x: xx })
      x = xx + w
    })
    suelta()
    y -= o.esp ?? 4
  }
  const dato = (k: string, v: string | null | undefined, fuente: PDFFont = normal) => {
    const tam = fuente === mono ? 8 : 9.4
    const xv = M + 128, ancho = W - M - xv
    const lineas: string[] = []
    let act = ""
    // Por letra si la palabra no cabe (huellas y navegadores)
    for (const palabra of textoSeguro(v || "No disponible").split(" ")) {
      let w = palabra
      if (act && fuente.widthOfTextAtSize(`${act} ${w}`, tam) <= ancho) { act = `${act} ${w}`; continue }
      if (act) lineas.push(act)
      while (fuente.widthOfTextAtSize(w, tam) > ancho) {
        let n = w.length
        while (fuente.widthOfTextAtSize(w.slice(0, n), tam) > ancho) n--
        lineas.push(w.slice(0, n))
        w = w.slice(n)
      }
      act = w
    }
    lineas.push(act)
    cabe(lineas.length * 13 + 8)
    pag.drawText(textoSeguro(k), { x: M, y, size: 9.4, font: negrita, color: TINTA })
    for (const l of lineas) {
      pag.drawText(l, { x: xv, y, size: tam, font: fuente, color: TINTA })
      y -= 13
    }
    pag.drawLine({ start: { x: M, y: y + 5 }, end: { x: W - M, y: y + 5 }, thickness: 0.4, color: LINEA })
    y -= 8
  }

  nueva()
  if (a) {
    parrafo("Constancia de aceptación electrónica", { tam: 16, todo: "negrita", esp: 6 })
    parrafo(d.texto.titulo, { tam: 10.5, color: GRIS, esp: 12 })
    dato("Folio", folioContrato(a))
    dato("Prestador", `${PRESTADOR.nombre} (HETNA CNC), RFC ${PRESTADOR.rfc}`)
    if (a.tipo === "taller") dato("Taller", a.representado)
    dato(a.tipo === "taller" ? "Aceptó" : "Cliente", [a.nombre, a.correo].filter(Boolean).join(" · "))
    dato("Fecha y hora", fechaHora(a.aceptado))
    dato("Dónde se aceptó", ORIGEN[a.origen] || a.origen)
    if (a.referencia) dato("Operación", a.referencia)
    dato("Dirección IP", a.ip)
    dato("Navegador", a.agente)
    dato("Versión", d.version)
    dato("Huella del texto (SHA-256)", sha, mono)
    if (a.anexo_sha256) dato("Huella del Anexo A", a.anexo_sha256, mono)
    y -= 6
    parrafo(
      a.reconstruida
        ? "La persona aceptó marcando la casilla de aceptación. Los datos son los que guardó la plataforma ese día. En esa fecha todavía no se calculaba la huella: el texto se tomó del historial de versiones del sitio y la huella se calculó después."
        : "La persona aceptó por medios electrónicos el texto completo que sigue. Los datos los registró la plataforma en ese momento. La huella se calcula con el texto en español: si cambia una sola letra, la huella es otra.",
      { tam: 9, color: GRIS },
    )
    parrafo("Fundamento: Código de Comercio, artículos 80 y 89 a 97, y Código Civil Federal, artículo 1803.", { tam: 9, color: GRIS })
    nueva()
  }
  parrafo(d.texto.titulo, { tam: 14.5, todo: "negrita", esp: 6 })
  parrafo(`Versión ${d.version} · ${PRESTADOR.sitio}`, { tam: 9, color: GRIS, esp: 10 })
  for (const c of d.texto.clausulas) {
    cabe(52)
    parrafo(c.titulo, { tam: 11.2, todo: "negrita", esp: 3 })
    for (const b of c.bloques) {
      if (typeof b === "string") parrafo(b)
      else {
        for (const li of b.lista) parrafo(li, { sangria: 14, vineta: true, esp: 2 })
        y -= 3
      }
    }
    y -= 6
  }
  const anexo = a ? a.anexo : d.anexo
  if (d.tipo === "taller" && !a?.reconstruida) {
    nueva()
    parrafo("Anexo A. Lista de precios y comisiones", { tam: 13, todo: "negrita", esp: 6 })
    if (anexo?.length) {
      parrafo(a ? "La que estaba vigente al aceptar." : "Vigente al descargar este documento.", { tam: 9, color: GRIS, esp: 8 })
      for (const f of anexo) parrafo(`**${f.concepto}:** ${f.precio}${f.nota ? `. ${f.nota}` : ""}`, { sangria: 14, vineta: true, tam: 9.2, esp: 2 })
    } else parrafo("La lista vigente está en [Términos para vendedores](/terminos-vendedores#tarifas).")
  }
  const pags = pdf.getPages()
  pags.forEach((p, i) => {
    p.drawText(`SHA-256 ${sha.slice(0, 16)}`, { x: M, y: 28, size: 7.5, font: mono, color: GRIS })
    const n = `${i + 1} / ${pags.length}`
    p.drawText(n, { x: W - M - normal.widthOfTextAtSize(n, 8), y: 28, size: 8, font: normal, color: GRIS })
  })
  return pdf.save()
}
