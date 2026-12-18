// Lectura de vectores desde un PDF (también sirve para .ai guardado "compatible con PDF").
// Sólo toma la primera página y las líneas/curvas dibujadas (no texto ni imágenes).
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream, PDFRef, PDFStream, decodePDFRawStream } from "pdf-lib"
import type { Dibujo, Trazo } from "./vectores"

type P = [number, number]
type M = [number, number, number, number, number, number]
const PT_A_MM = 25.4 / 72
const mult = (a: M, b: M): M => [
  a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3],
  a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5],
]
const aplicar = (m: M, x: number, y: number): P => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]

type Tok = { k: "n"; v: number } | { k: "nombre"; v: string } | { k: "op"; v: string } | { k: "otro" }

/** Corta un contenido de PDF en números, nombres y operadores (los textos y diccionarios se saltan). */
export function fichas(s: string): Tok[] {
  const out: Tok[] = []
  const esEspacio = (c: string) => c === " " || c === "\n" || c === "\r" || c === "\t" || c === "\f" || c === "\0"
  const delim = "()<>[]{}/%"
  let i = 0
  while (i < s.length) {
    const c = s[i]
    if (esEspacio(c)) { i++; continue }
    if (c === "%") { while (i < s.length && s[i] !== "\n" && s[i] !== "\r") i++; continue }
    if (c === "(") {
      let prof = 1
      i++
      while (i < s.length && prof > 0) {
        if (s[i] === "\\") i++
        else if (s[i] === "(") prof++
        else if (s[i] === ")") prof--
        i++
      }
      out.push({ k: "otro" })
      continue
    }
    if (c === "<") {
      if (s[i + 1] === "<") {
        let prof = 1
        i += 2
        while (i < s.length && prof > 0) {
          if (s[i] === "<" && s[i + 1] === "<") { prof++; i += 2 } else if (s[i] === ">" && s[i + 1] === ">") { prof--; i += 2 } else i++
        }
      } else {
        while (i < s.length && s[i] !== ">") i++
        i++
      }
      out.push({ k: "otro" })
      continue
    }
    if (c === "[" || c === "]" || c === "{" || c === "}" || c === ">" || c === ")") { i++; continue }
    if (c === "/") {
      let j = i + 1
      while (j < s.length && !esEspacio(s[j]) && !delim.includes(s[j])) j++
      out.push({ k: "nombre", v: s.slice(i + 1, j) })
      i = j
      continue
    }
    let j = i
    while (j < s.length && !esEspacio(s[j]) && !delim.includes(s[j])) j++
    const w = s.slice(i, j)
    i = j
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(w)) out.push({ k: "n", v: parseFloat(w) })
    else if (w === "BI") {
      const fin = s.slice(i).search(/\sEI(\s|$)/)
      i = fin < 0 ? s.length : i + fin + 3
      out.push({ k: "otro" })
    } else out.push({ k: "op", v: w })
  }
  return out
}

function curva(a: P, b: P, c: P, d: P, n = 16): P[] {
  const out: P[] = []
  for (let i = 1; i <= n; i++) {
    const t = i / n, u = 1 - t
    out.push([
      u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
      u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1],
    ])
  }
  return out
}

type Ctx = { visitados: number }

function interpretar(texto: string, ctm0: M, recursos: PDFDict | undefined, doc: PDFDocument, trazos: Trazo[], estado: { texto: boolean; prof: number }, ctx: Ctx) {
  const toks = fichas(texto)
  const pila: M[] = []
  let ctm = ctm0
  let sub: { pts: P[]; cerrado: boolean }[] = []
  let actual: { pts: P[]; cerrado: boolean } | null = null
  let nums: number[] = []
  let ultimoNombre = ""
  const lineaA = (x: number, y: number) => actual?.pts.push(aplicar(ctm, x, y))
  const cerrarSub = () => { if (actual && actual.pts.length > 1) sub.push(actual); actual = null }
  const pintar = (rellena: boolean, cierra: boolean) => {
    cerrarSub()
    for (const s of sub) trazos.push({ pts: s.pts.map(([x, y]) => [x * PT_A_MM, y * PT_A_MM] as P), cerrado: s.cerrado || rellena || cierra, capa: "pdf" })
    sub = []
  }
  for (const t of toks) {
    if (t.k === "n") { nums.push(t.v); continue }
    if (t.k === "nombre") { ultimoNombre = t.v; continue }
    if (t.k === "otro") { nums = []; continue }
    const op = t.v
    const n = nums
    switch (op) {
      case "q": pila.push(ctm); break
      case "Q": ctm = pila.pop() || ctm; break
      case "cm": if (n.length >= 6) ctm = mult(n.slice(-6) as M, ctm); break
      case "m": cerrarSub(); if (n.length >= 2) { actual = { pts: [], cerrado: false }; lineaA(n[n.length - 2], n[n.length - 1]) } break
      case "l": if (n.length >= 2) lineaA(n[n.length - 2], n[n.length - 1]); break
      case "c": case "v": case "y": {
        if (!actual || !actual.pts.length) break
        const a = actual.pts[actual.pts.length - 1]
        const q = (x: number, y: number) => aplicar(ctm, x, y)
        let b: P, c: P, d: P
        if (op === "c" && n.length >= 6) { b = q(n[n.length - 6], n[n.length - 5]); c = q(n[n.length - 4], n[n.length - 3]); d = q(n[n.length - 2], n[n.length - 1]) }
        else if (op === "v" && n.length >= 4) { b = a; c = q(n[n.length - 4], n[n.length - 3]); d = q(n[n.length - 2], n[n.length - 1]) }
        else if (op === "y" && n.length >= 4) { b = q(n[n.length - 4], n[n.length - 3]); d = q(n[n.length - 2], n[n.length - 1]); c = d }
        else break
        actual.pts.push(...curva(a, b, c, d))
        break
      }
      case "re":
        if (n.length >= 4) {
          cerrarSub()
          const [x, y, w, h] = n.slice(-4)
          actual = { pts: [aplicar(ctm, x, y), aplicar(ctm, x + w, y), aplicar(ctm, x + w, y + h), aplicar(ctm, x, y + h)], cerrado: true }
          cerrarSub()
        }
        break
      case "h": if (actual) actual.cerrado = true; break
      case "S": pintar(false, false); break
      case "s": if (actual) actual.cerrado = true; pintar(false, true); break
      case "f": case "F": case "f*": case "B": case "B*": pintar(true, true); break
      case "b": case "b*": pintar(true, true); break
      case "n": actual = null; sub = []; break
      case "BT": estado.texto = true; break
      case "Do": {
        if (estado.prof > 4 || ctx.visitados > 200 || !recursos) break
        const xo = recursos.lookupMaybe(PDFName.of("XObject"), PDFDict)
        const ref = xo?.get(PDFName.of(ultimoNombre))
        const obj = ref instanceof PDFRef ? doc.context.lookup(ref) : ref
        if (!(obj instanceof PDFStream)) break
        const dic = obj.dict
        if (dic.get(PDFName.of("Subtype")) !== PDFName.of("Form")) break
        ctx.visitados++
        let m: M = [1, 0, 0, 1, 0, 0]
        const mat = dic.lookupMaybe(PDFName.of("Matrix"), PDFArray)
        if (mat && mat.size() >= 6) m = [0, 1, 2, 3, 4, 5].map((k) => (mat.lookup(k, PDFNumber) as PDFNumber).asNumber()) as M
        const sub2 = dic.lookupMaybe(PDFName.of("Resources"), PDFDict) || recursos
        const bytes = obj instanceof PDFRawStream ? decodePDFRawStream(obj).decode() : (obj as unknown as { getContents(): Uint8Array }).getContents()
        interpretar(new TextDecoder("latin1").decode(bytes), mult(m, ctm), sub2, doc, trazos, { texto: estado.texto, prof: estado.prof + 1 }, ctx)
        break
      }
      default: break
    }
    nums = []
  }
}

/** Primera página de un PDF: líneas y curvas, en mm con Y hacia arriba y el origen en la esquina de la hoja. */
export async function leerPDF(bytes: ArrayBuffer | Uint8Array): Promise<Dibujo> {
  const avisos: string[] = []
  let doc: PDFDocument
  try {
    doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false })
  } catch {
    return { trazos: [], avisos: ["No es un PDF válido (o está protegido)."], unidades: "" }
  }
  if (!doc.getPageCount()) return { trazos: [], avisos: ["El PDF no tiene páginas."], unidades: "" }
  const pagina = doc.getPage(0)
  const cont = pagina.node.Contents()
  const flujos: PDFStream[] = []
  if (cont instanceof PDFStream) flujos.push(cont)
  else if (cont instanceof PDFArray) {
    for (let i = 0; i < cont.size(); i++) {
      const o = cont.lookup(i)
      if (o instanceof PDFStream) flujos.push(o)
    }
  }
  const trazos: Trazo[] = []
  const estado = { texto: false, prof: 0 }
  const texto = flujos
    .map((f) => new TextDecoder("latin1").decode(f instanceof PDFRawStream ? decodePDFRawStream(f).decode() : (f as unknown as { getContents(): Uint8Array }).getContents()))
    .join("\n")
  const caja = pagina.getMediaBox()
  interpretar(texto, [1, 0, 0, 1, -caja.x, -caja.y], pagina.node.Resources(), doc, trazos, estado, { visitados: 0 })
  // quita el fondo: un rectángulo del tamaño de toda la hoja
  const Wm = caja.width * PT_A_MM, Hm = caja.height * PT_A_MM
  const util = trazos.filter((t) => {
    if (!t.cerrado || t.pts.length > 5) return true
    const xs = t.pts.map((p) => p[0]), ys = t.pts.map((p) => p[1])
    return !((Math.max(...xs) - Math.min(...xs)) / Wm > 0.98 && (Math.max(...ys) - Math.min(...ys)) / Hm > 0.98)
  })
  if (util.length < trazos.length) avisos.push("Se ignoró el fondo de la hoja del PDF.")
  if (estado.texto) avisos.push("El texto del PDF no se importa: conviértelo a contornos antes de guardarlo.")
  if (doc.getPageCount() > 1) avisos.push("Sólo se importó la primera página.")
  return { trazos: util, avisos, unidades: "mm" }
}
