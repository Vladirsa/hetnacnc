// Importador de productos de la tienda HETNA: la plantilla de Excel y su lectura.
//
// Esta parte no toca Medusa: arma la plantilla, lee el Excel lleno, agrupa los
// renglones en productos con sus variantes y revisa cada renglón. Lo que sí
// necesita la base (categorías, si el producto ya existe) está en importar.ts.
//
// Un renglón = una variante (una medida, un color…). Los renglones con el mismo
// "Agrupador" (o el mismo nombre, si no hay agrupador) son UN producto con
// varias variantes. Los datos del producto (nombre, descripción, categoría,
// fotos…) se toman del primer renglón del grupo.
import ExcelJS from "exceljs"

import { problemaMedidas } from "../dibujo-fresa"

export const HOJA = "Productos"

/** Columnas de la plantilla, en orden. `clave` es como la usa el código. */
export const COLUMNAS = [
  { clave: "agrupador", titulo: "Agrupador", ancho: 22, ayuda: "Opcional. Mismo texto en varios renglones = un producto con varias medidas. Si lo dejas vacío se agrupa por nombre." },
  { clave: "nombre", titulo: "Nombre del producto *", ancho: 40, ayuda: "Qué es, marca o material y la medida principal. 3 a 120 letras." },
  { clave: "descripcion", titulo: "Descripción", ancho: 50, ayuda: "Para qué sirve, materiales, compatibilidad. Renglones que empiezan con - se vuelven lista. Si el producto ya existe y la dejas vacía, se queda la que tiene." },
  { clave: "categoria", titulo: "Categoría *", ancho: 28, ayuda: 'Como se llama en la tienda. Si hay dos iguales: "Padre > Hija".' },
  { clave: "marca", titulo: "Marca", ancho: 16, ayuda: "Recomendado: Google Shopping la pide. Vacío = el nombre de la tienda." },
  { clave: "condicion", titulo: "Condición", ancho: 14, ayuda: '"nuevo", "usado" o "reacondicionado". Vacío = nuevo.' },
  { clave: "gtin", titulo: "Código de barras (GTIN)", ancho: 18, ayuda: "Opcional. El número bajo el código de barras (8, 12, 13 o 14 dígitos). Con él Google enseña más tu producto. Pon la columna como Texto en Excel para no perder ceros al inicio." },
  { clave: "mpn", titulo: "Número de parte (MPN)", ancho: 18, ayuda: "Opcional. El número de parte o modelo del fabricante. Si no hay código de barras, Google usa marca + número de parte." },
  { clave: "variante", titulo: "Variante (qué cambia)", ancho: 20, ayuda: 'Ej. "Diámetro", "Color", "Longitud". Igual en todo el grupo. Vacío si sólo hay una presentación.' },
  { clave: "valor", titulo: "Valor de la variante", ancho: 18, ayuda: 'Ej. "6 mm", "Negro", "1 kg". Obligatorio si el grupo tiene más de un renglón.' },
  { clave: "sku", titulo: "SKU *", ancho: 18, ayuda: "Tu código. Único en todo el archivo; sirve para actualizar después." },
  { clave: "precio", titulo: "Precio MXN (IVA incluido) *", ancho: 18, ayuda: "El precio final que ve el cliente. La tienda no le suma IVA." },
  { clave: "existencias", titulo: "Existencias *", ancho: 12, ayuda: "Piezas disponibles hoy (número entero, 0 o más). Al actualizar, este número reemplaza al que había (no se suma)." },
  { clave: "peso", titulo: "Peso kg *", ancho: 10, ayuda: "Con empaque. La paquetería cotiza con esto." },
  { clave: "largo", titulo: "Largo cm *", ancho: 10, ayuda: "Del paquete." },
  { clave: "ancho", titulo: "Ancho cm *", ancho: 10, ayuda: "Del paquete." },
  { clave: "alto", titulo: "Alto cm *", ancho: 10, ayuda: "Del paquete." },
  { clave: "imagenes", titulo: "Imágenes (ligas)", ancho: 40, ayuda: "Ligas https a las fotos, separadas por coma. La primera es la portada." },
  { clave: "estado", titulo: "Estado", ancho: 12, ayuda: '"publicado" (se ve en la tienda) o "borrador". Vacío = publicado si es nuevo; si ya existe, se queda como está.' },
  { clave: "seo_titulo", titulo: "Título SEO", ancho: 30, ayuda: "Opcional. Lo que sale en Google (máx. 70 letras). Vacío = el nombre." },
  { clave: "seo_descripcion", titulo: "Descripción SEO", ancho: 40, ayuda: "Opcional. El texto bajo el título en Google (máx. 160 letras)." },
  { clave: "etiquetas", titulo: "Etiquetas", ancho: 24, ayuda: "Opcional. Palabras para la búsqueda, separadas por coma." },
  // Fresas y brocas: con estas medidas la tienda hace sola el dibujo con medidas de cada renglón
  { clave: "broca_tipo", titulo: "Tipo de broca", ancho: 16, ayuda: 'Sólo fresas y brocas. Uno de: plana, bola, conica_bola, v, media_cana, redondeo, recta_madera, espiral, desbaste, piedra, diamante. Con las medidas de la derecha se hace solo el dibujo con medidas.' },
  { clave: "broca_zanco", titulo: "Zanco mm", ancho: 10, ayuda: "Diámetro del zanco (la parte que entra en la boquilla), en mm. Ej. 3.175, 6, 8." },
  { clave: "broca_diametro", titulo: "Diámetro de corte mm", ancho: 12, ayuda: "Diámetro de la parte que corta, en mm. En V y punta de diamante, el diámetro mayor (opcional)." },
  { clave: "broca_radio", titulo: "Radio de punta mm", ancho: 12, ayuda: "Sólo punta bola y cónica: el radio de la punta (R), en mm. Ej. R 0.5 = 0.5." },
  { clave: "broca_corte", titulo: "Largo de corte mm", ancho: 12, ayuda: "Largo de los filos, en mm." },
  { clave: "broca_total", titulo: "Largo total mm", ancho: 12, ayuda: "Largo total de la fresa, en mm." },
  { clave: "broca_filos", titulo: "Filos", ancho: 8, ayuda: "Número de filos (1, 2, 3, 4…)." },
  { clave: "broca_angulo", titulo: "Ángulo °", ancho: 9, ayuda: "Sólo V, punta de diamante y cónica: el ángulo de la punta en grados. Ej. 30, 60, 90." },
] as const
export type Clave = (typeof COLUMNAS)[number]["clave"]

export type VarianteImport = {
  fila: number
  sku: string
  valor: string | null
  precio: number
  existencias: number
  peso_kg: number
  largo_cm: number
  ancho_cm: number
  alto_cm: number
  // Medidas de fresa/broca para el dibujo automático (lib/dibujos-fresas-auto.ts)
  medidas_fresa?: Record<string, string | number> | null
}
export type ProductoImport = {
  handle: string
  agrupador_explicito: boolean // false = el handle salió del nombre (se reconoce por SKU si ya existe)
  nombre: string
  descripcion: string
  categoria: string
  marca: string | null
  condicion: "new" | "used" | "refurbished" | null // null = no se dijo (nuevo, o se deja como está)
  gtin: string | null
  mpn: string | null
  opcion: string // nombre de la opción ("Presentación" si no hay variantes)
  imagenes: string[]
  estado: "published" | "draft" | null // null = no se dijo (publicado si es nuevo; si ya existe, como está)
  seo_titulo: string | null
  seo_descripcion: string | null
  etiquetas: string[]
  filas: number[]
  variantes: VarianteImport[]
}
export type Problema = { fila: number | null; columna?: string; mensaje: string }
export type Lectura = { productos: ProductoImport[]; errores: Problema[]; avisos: Problema[]; renglones: number }

export const PRESENTACION = "Presentación"

/** Medidas de fresa de un renglón (sólo si trae tipo); el dibujo valida que alcancen. */
export function medidasDelRenglon(r: Record<string, unknown>): Record<string, string | number> | null {
  const tipo = String(r.broca_tipo ?? "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\s-]+/g, "_")
  if (!tipo) return null
  const out: Record<string, string | number> = { tipo }
  for (const [k, c] of [["zanco", "broca_zanco"], ["diametro", "broca_diametro"], ["radio", "broca_radio"], ["corte", "broca_corte"], ["total", "broca_total"], ["filos", "broca_filos"], ["angulo", "broca_angulo"]] as const) {
    const v = Number(String(r[c] ?? "").replace(",", ".").replace(/[^\d.]/g, ""))
    if (isFinite(v) && v > 0) out[k] = v
  }
  return out
}
export const UNICA = "Única"

const EJEMPLOS: Partial<Record<Clave, string | number>>[] = [
  { agrupador: "fresa-recta-2-filos", condicion: "nuevo", nombre: "Fresa recta de carburo 2 filos para router CNC", descripcion: "Fresa de carburo sólido para MDF, triplay y acrílico.\n- Zanco de 1/4\"\n- Recubrimiento TiAlN", categoria: "Fresas", marca: "HETNA", variante: "Diámetro", valor: "3.175 mm", sku: "FR2F-3175", precio: 189, existencias: 25, peso: 0.05, largo: 12, ancho: 4, alto: 2, imagenes: "https://ejemplo.com/fresa-3175.jpg", estado: "publicado", seo_titulo: "Fresa recta 2 filos carburo para router CNC", seo_descripcion: "Fresa de carburo sólido de 2 filos para MDF, triplay y acrílico. Envío a todo México.", etiquetas: "fresa, carburo, router", broca_tipo: "plana", broca_zanco: 3.175, broca_diametro: 3.175, broca_corte: 12, broca_total: 38, broca_filos: 2 },
  { agrupador: "fresa-recta-2-filos", nombre: "Fresa recta de carburo 2 filos para router CNC", categoria: "Fresas", variante: "Diámetro", valor: "6 mm", sku: "FR2F-6", precio: 249, existencias: 15, peso: 0.06, largo: 12, ancho: 4, alto: 2, broca_tipo: "plana", broca_zanco: 6, broca_diametro: 6, broca_corte: 22, broca_total: 50, broca_filos: 2 },
  { nombre: "Aceite soluble para corte CNC 1 L", condicion: "nuevo", mpn: "REF-SOL-1L", descripcion: "Refrigerante soluble para maquinado de aluminio y acero.", categoria: "Consumibles", marca: "HETNA", sku: "REF-1L", precio: 320, existencias: 40, peso: 1.1, largo: 10, ancho: 10, alto: 25, imagenes: "https://ejemplo.com/refrigerante.jpg" },
  { agrupador: "pla-1kg", nombre: "Filamento PLA 1.75 mm 1 kg", categoria: "Filamentos", variante: "Color", valor: "Negro", sku: "PLA-175-NEG", precio: 379, existencias: 30, peso: 1.3, largo: 21, ancho: 21, alto: 8, estado: "borrador" },
  { agrupador: "pla-1kg", nombre: "Filamento PLA 1.75 mm 1 kg", categoria: "Filamentos", variante: "Color", valor: "Blanco", sku: "PLA-175-BLA", precio: 379, existencias: 0, peso: 1.3, largo: 21, ancho: 21, alto: 8 },
]

type Columna = { clave: Clave; titulo: string; ancho: number; ayuda: string }

// Versión para talleres (panel del taller › Publicar con Excel): las fotos se
// suben en la misma página y en la celda va el NOMBRE del archivo, no una liga.
export const TITULO_FOTOS_TALLER = "Fotos (nombre del archivo)"
export const MAX_PRODUCTOS_TALLER = 25
const columnasDe = (taller: boolean): Columna[] =>
  COLUMNAS.map((c) =>
    taller && c.clave === "imagenes"
      ? { ...c, titulo: TITULO_FOTOS_TALLER, ayuda: "Nombre del archivo de cada foto (ej. fresa-6mm.jpg), separados por coma. Las fotos las subes en la misma página. La primera es la portada. Obligatoria en productos nuevos." }
      : taller && c.clave === "nombre"
        ? { ...c, ayuda: "Qué es, marca o material y la medida principal. 8 a 120 letras." }
        : taller && c.clave === "marca"
          ? { ...c, ayuda: "Recomendado: Google Shopping la pide. Vacío = el nombre de tu taller." }
          : { ...c }
  )

function encabezado(ws: ExcelJS.Worksheet, cols: Columna[] = columnasDe(false)) {
  ws.columns = cols.map((c) => ({ header: c.titulo, key: c.clave, width: c.ancho }))
  const f = ws.getRow(1)
  f.font = { bold: true, color: { argb: "FFFFFFFF" } }
  f.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF142033" } }
  f.alignment = { vertical: "middle", wrapText: true }
  f.height = 32
  ws.views = [{ state: "frozen", ySplit: 1 }]
  cols.forEach((c, i) => { f.getCell(i + 1).note = c.ayuda })
  // Como texto, para que Excel no le quite los ceros del inicio al código de barras
  ws.getColumn(COLUMNAS.findIndex((c) => c.clave === "gtin") + 1).numFmt = "@"
}

/** La plantilla: hoja "Productos" vacía para llenar, "Ejemplos" (no se importa) e "Instrucciones". */
export async function plantillaProductos(categorias: string[] = [], opc: { taller?: boolean } = {}): Promise<Buffer> {
  const taller = opc.taller === true
  const cols = columnasDe(taller)
  const wb = new ExcelJS.Workbook()
  wb.creator = "HETNA CNC"
  const ws = wb.addWorksheet(HOJA)
  encabezado(ws, cols)
  const ej = wb.addWorksheet("Ejemplos (no se importan)")
  encabezado(ej, cols)
  for (const e of EJEMPLOS) {
    if (!taller) { ej.addRow(e); continue }
    // Para el taller: sin marca HETNA y con nombres de archivo en lugar de ligas
    const { marca: _m, ...resto } = e
    ej.addRow({ ...resto, ...(e.imagenes ? { imagenes: String(e.imagenes).split("/").pop() } : {}) })
  }
  ej.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF6B675C" } }

  const ins = wb.addWorksheet("Instrucciones")
  ins.getColumn(1).width = 34
  ins.getColumn(2).width = 100
  const t = ins.addRow(["Cómo llenar la plantilla"])
  t.font = { bold: true, size: 14 }
  const pasos: string[][] = [
    ["1.", 'Llena la hoja "Productos". La hoja "Ejemplos" es sólo para ver cómo se llena: NO se importa.'],
    ["2.", "Un renglón = una variante (una medida o un color). Si un producto viene en varias medidas, pon un renglón por medida con el mismo Agrupador."],
    ["3.", "Las columnas con * son obligatorias. Precio: el final con IVA incluido (la tienda no le suma IVA)."],
    ["4.", "Peso y medidas son del paquete ya empacado: con eso se cotiza el envío."],
    ["5.", "Al subir el archivo primero se revisa todo y ves los errores renglón por renglón. Nada se publica hasta que confirmas."],
    ["6.", "Si vuelves a subir un producto con el mismo Agrupador, se actualiza (nombre, descripción, precio, existencias…), no se duplica. Las celdas que dejes vacías se quedan como estaban; para borrar un dato (marca, código de barras, SEO…) hazlo en el panel."],
    ["7.", "Código de barras y número de parte: si el producto tiene varias medidas o colores, cada una tiene el suyo. Ponlos sólo si son iguales para todas, o sube cada medida como producto aparte (sin Agrupador y con nombre distinto)."],
    taller
      ? ["8.", `Fotos: en la columna "${TITULO_FOTOS_TALLER}" escribe el nombre de cada archivo (ej. fresa-6mm.jpg). En la página de carga eliges esas fotos junto con este Excel. Fondo blanco, como en Publicar producto.`]
      : ["8.", "Las fotos se copian a la tienda desde las ligas que pongas. Usa ligas directas a la imagen (terminan en .jpg, .png o .webp)."],
  ]
  if (taller) pasos.push(["9.", `Máximo ${MAX_PRODUCTOS_TALLER} productos por archivo. Si tienes más, súbelos en varios archivos.`])
  for (const linea of pasos) ins.addRow(linea)
  ins.addRow([])
  ins.addRow(["Columna", "Qué poner"]).font = { bold: true }
  for (const c of cols) ins.addRow([c.titulo, c.ayuda])
  if (categorias.length) {
    ins.addRow([])
    ins.addRow(["Categorías de la tienda", "Escríbelas tal cual (sin importar acentos ni mayúsculas)"]).font = { bold: true }
    for (const c of categorias) ins.addRow(["", c])
  }
  return Buffer.from(await wb.xlsx.writeBuffer())
}

// ── Lectura ──────────────────────────────────────────────────────────────

export const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim()

export const slug = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80)

const valorCelda = (v: unknown): unknown => {
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>
    if ("result" in o) return o.result
    if ("text" in o) return o.text
    if ("richText" in o && Array.isArray(o.richText)) return (o.richText as { text: string }[]).map((x) => x.text).join("")
    if ("hyperlink" in o) return o.text ?? o.hyperlink
  }
  return v
}
const texto = (v: unknown) => {
  const x = valorCelda(v)
  return x === null || x === undefined ? "" : String(x).trim()
}
/** "$1,234.50", "1234,5", 189 → número; null si no es número. */
export function numero(v: unknown): number | null {
  const x = valorCelda(v)
  if (typeof x === "number") return Number.isFinite(x) ? x : null
  let s = String(x ?? "").trim().replace(/[$\s]|mxn/gi, "")
  if (!s) return null
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "")
  else if (/^\d+,\d+$/.test(s)) s = s.replace(",", ".")
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

const URL_OK = /^https?:\/\/[^\s]+$/i

/** "Fotos/Fresa 6mm.JPG" → "fresa 6mm.jpg": así se comparan los nombres de archivo. */
export const nombreFoto = (s: string) => String(s).split(/[\\/]/).pop()!.trim().toLowerCase()

// Lo que escribe la gente → lo que entiende Google Shopping
const CONDICIONES: Record<string, "new" | "used" | "refurbished"> = {
  nuevo: "new", nueva: "new", new: "new",
  usado: "used", usada: "used", seminuevo: "used", used: "used",
  reacondicionado: "refurbished", reacondicionada: "refurbished", refurbished: "refurbished",
}
/** undefined = vacía; null = no se entiende. */
export function condicionDe(v: unknown): "new" | "used" | "refurbished" | null | undefined {
  const n = normalizar(texto(v))
  return n ? CONDICIONES[n] || null : undefined
}

/** Dígito verificador GS1 (módulo 10): descarta códigos mal copiados. */
export function gtinValido(d: string): boolean {
  if (!/^\d{8}$|^\d{12,14}$/.test(d) || /^0+$/.test(d)) return false
  let suma = 0
  for (let i = d.length - 2, peso = 3; i >= 0; i--, peso = 4 - peso) suma += Number(d[i]) * peso
  return (10 - (suma % 10)) % 10 === Number(d[d.length - 1])
}

/**
 * Código de barras de la celda. Si Excel lo guardó como número y le quitó los
 * ceros del inicio, se le regresan hasta el largo válido que cuadre.
 * undefined = vacía; null = no es un código válido.
 */
export function gtinDe(v: unknown): string | null | undefined {
  const crudo = valorCelda(v)
  const d = texto(crudo).replace(/[\s-]/g, "")
  if (!d) return undefined
  if (gtinValido(d)) return d
  if (typeof crudo === "number" && crudo > 0 && /^\d+$/.test(d)) {
    for (const largo of [8, 12, 13, 14]) if (largo > d.length && gtinValido(d.padStart(largo, "0"))) return d.padStart(largo, "0")
  }
  return null
}

/** Lee el Excel lleno: agrupa en productos y revisa cada renglón (sin tocar la base). */
/**
 * opc.fotos (talleres): nombre de archivo (en minúsculas) → liga de la foto ya
 * subida. Con esto la columna de fotos lleva nombres de archivo, no ligas.
 */
export async function leerPlantilla(datos: Buffer, opc: { fotos?: Map<string, string> } = {}): Promise<Lectura> {
  const fotos = opc.fotos
  const minNombre = fotos ? 8 : 3
  const wb = new ExcelJS.Workbook()
  try {
    await wb.xlsx.load(datos as any)
  } catch {
    return { productos: [], errores: [{ fila: null, mensaje: "No se pudo abrir el archivo. Usa la plantilla en formato .xlsx." }], avisos: [], renglones: 0 }
  }
  const ws = wb.getWorksheet(HOJA) || wb.worksheets.find((w) => !/ejemplo|instrucc/i.test(w.name))
  if (!ws) return { productos: [], errores: [{ fila: null, mensaje: `No encontré la hoja "${HOJA}".` }], avisos: [], renglones: 0 }

  // Columnas por su título (aunque las hayan movido de lugar)
  const indice: Partial<Record<Clave, number>> = {}
  ws.getRow(1).eachCell((celda, col) => {
    const t = normalizar(texto(celda.value)).replace(/\s*\*$/, "")
    const c = COLUMNAS.find((x) => normalizar(x.titulo).replace(/\s*\*$/, "") === t || normalizar(x.clave) === t) ||
      (t === normalizar(TITULO_FOTOS_TALLER) || t === "fotos" ? COLUMNAS.find((x) => x.clave === "imagenes") : undefined)
    if (c && !indice[c.clave]) indice[c.clave] = col
  })
  const errores: Problema[] = []
  const avisos: Problema[] = []
  for (const c of ["nombre", "categoria", "sku", "precio", "existencias", "peso", "largo", "ancho", "alto"] as Clave[]) {
    if (!indice[c]) errores.push({ fila: 1, columna: COLUMNAS.find((x) => x.clave === c)!.titulo, mensaje: "Falta esta columna en el archivo. Usa la plantilla." })
  }
  if (errores.length) return { productos: [], errores, avisos, renglones: 0 }

  type Renglon = Record<Clave, unknown> & { _fila: number }
  const renglones: Renglon[] = []
  ws.eachRow((row, n) => {
    if (n === 1) return
    const r = { _fila: n } as Renglon
    let vacio = true
    for (const c of COLUMNAS) {
      const col = indice[c.clave]
      r[c.clave] = col ? valorCelda(row.getCell(col).value) : null
      if (col && texto(r[c.clave])) vacio = false
    }
    if (!vacio) renglones.push(r)
  })
  if (!renglones.length) return { productos: [], errores: [{ fila: null, mensaje: 'La hoja "Productos" está vacía.' }], avisos, renglones: 0 }
  if (renglones.length > 2000) return { productos: [], errores: [{ fila: null, mensaje: "Máximo 2,000 renglones por archivo. Divídelo en varios." }], avisos, renglones: renglones.length }

  const skus = new Map<string, number>()
  const grupos = new Map<string, Renglon[]>()
  const titulo = (clave: Clave) => (fotos && clave === "imagenes" ? TITULO_FOTOS_TALLER : COLUMNAS.find((x) => x.clave === clave)!.titulo)
  const err = (fila: number, clave: Clave, mensaje: string) => errores.push({ fila, columna: titulo(clave), mensaje })

  for (const r of renglones) {
    const f = r._fila
    const nombre = texto(r.nombre)
    if (nombre.length < minNombre || nombre.length > 120) err(f, "nombre", `El nombre debe tener de ${minNombre} a 120 letras.`)
    if (!texto(r.categoria)) err(f, "categoria", "Falta la categoría.")
    const sku = texto(r.sku).toUpperCase()
    if (!sku) err(f, "sku", "Falta el SKU.")
    else if (!/^[A-Z0-9][A-Z0-9._\-/]{1,59}$/.test(sku)) err(f, "sku", "El SKU sólo puede llevar letras, números, punto, guion y diagonal (2 a 60).")
    else if (skus.has(sku)) err(f, "sku", `SKU repetido (también está en el renglón ${skus.get(sku)}).`)
    else skus.set(sku, f)
    const precio = numero(r.precio)
    if (precio === null || precio <= 0) err(f, "precio", "El precio debe ser un número mayor a cero.")
    else if (precio > 1_000_000) err(f, "precio", "El precio es demasiado alto; revisa que no falte el punto decimal.")
    const ex = numero(r.existencias)
    if (ex === null || ex < 0 || !Number.isInteger(ex)) err(f, "existencias", "Las existencias deben ser un número entero, 0 o más.")
    const peso = numero(r.peso)
    if (peso === null || peso <= 0) err(f, "peso", "El peso (kg) debe ser mayor a cero.")
    else if (peso > 70) avisos.push({ fila: f, columna: "Peso kg", mensaje: "Más de 70 kg: las paqueterías normales no lo llevan; revisa que el peso esté en kg." })
    for (const d of ["largo", "ancho", "alto"] as Clave[]) {
      const v = numero(r[d])
      if (v === null || v <= 0) err(f, d, "La medida (cm) debe ser mayor a cero.")
    }
    for (const u of texto(r.imagenes).split(",").map((x) => x.trim()).filter(Boolean)) {
      if (fotos) {
        if (URL_OK.test(u)) err(f, "imagenes", `"${u.slice(0, 60)}": aquí no se aceptan ligas. Elige la foto en la página y escribe su nombre de archivo.`)
        else if (!fotos.has(nombreFoto(u))) err(f, "imagenes", `No elegiste la foto "${u.slice(0, 60)}". Agrégala junto con el Excel (mismo nombre de archivo).`)
      } else if (!URL_OK.test(u)) err(f, "imagenes", `"${u.slice(0, 60)}" no es una liga https válida.`)
    }
    const est = normalizar(texto(r.estado))
    if (est && !["publicado", "borrador", "published", "draft"].includes(est)) err(f, "estado", 'Escribe "publicado" o "borrador".')
    if (condicionDe(r.condicion) === null) err(f, "condicion", 'Escribe "nuevo", "usado" o "reacondicionado".')
    if (gtinDe(r.gtin) === null) err(f, "gtin", "Código de barras no válido: son 8, 12, 13 o 14 dígitos y el último debe cuadrar. Cópialo tal cual de la etiqueta.")
    if (texto(r.mpn).length > 70) err(f, "mpn", "El número de parte no puede pasar de 70 letras.")
    const agrupador = texto(r.agrupador)
    if (agrupador && !slug(agrupador)) err(f, "agrupador", "El agrupador debe tener letras o números.")
    const clave = agrupador ? `a:${slug(agrupador)}` : `n:${normalizar(nombre)}`
    if (!grupos.has(clave)) grupos.set(clave, [])
    grupos.get(clave)!.push(r)
  }

  const productos: ProductoImport[] = []
  const handles = new Map<string, number>()
  for (const [, filas] of grupos) {
    const p0 = filas[0]
    const opcionTxt = texto(p0.variante)
    const varios = filas.length > 1
    if (varios && !opcionTxt) err(p0._fila, "variante", 'Este producto tiene varios renglones: di qué cambia entre ellos (ej. "Diámetro").')
    const valores = new Map<string, number>()
    for (const r of filas) {
      if (r !== p0) {
        if (texto(r.variante) && normalizar(texto(r.variante)) !== normalizar(opcionTxt)) err(r._fila, "variante", `En el mismo producto la variante debe ser igual a la del renglón ${p0._fila} ("${opcionTxt}").`)
        for (const c of ["nombre", "categoria", "descripcion", "imagenes", "marca", "condicion"] as Clave[]) {
          const a = texto(p0[c]), b = texto(r[c])
          if (b && a && normalizar(a) !== normalizar(b)) avisos.push({ fila: r._fila, columna: COLUMNAS.find((x) => x.clave === c)!.titulo, mensaje: `Distinto al renglón ${p0._fila}; se usa el del renglón ${p0._fila} para todo el producto.` })
        }
      }
      const v = texto(r.valor)
      if (varios || opcionTxt) {
        if (!v) err(r._fila, "valor", "Falta el valor de la variante (ej. 6 mm, Negro).")
        else if (valores.has(normalizar(v))) err(r._fila, "valor", `Valor repetido en el mismo producto (renglón ${valores.get(normalizar(v))}).`)
        else valores.set(normalizar(v), r._fila)
      }
    }
    // Código de barras y número de parte van por producto: con varias medidas sólo
    // valen si son el mismo para todas (Google rechaza un código con el precio de otra medida)
    for (const c of ["gtin", "mpn"] as Clave[]) {
      const clave = (r: Renglon) => (c === "gtin" ? gtinDe(r.gtin) ?? "" : normalizar(texto(r[c])))
      if (varios && new Set(filas.map(clave)).size > 1) {
        err(p0._fila, c, "En un producto con varias medidas o colores, este código debe ser el mismo en todos los renglones o quedar vacío. Si cada medida tiene el suyo, súbelas como productos aparte (sin Agrupador y con nombre distinto).")
      }
    }
    const handle = slug(texto(p0.agrupador) || texto(p0.nombre)) || "producto"
    if (handles.has(handle)) err(p0._fila, "agrupador", `Choca con el producto del renglón ${handles.get(handle)} (mismo identificador "${handle}"). Usa un agrupador distinto.`)
    handles.set(handle, p0._fila)
    const seoT = texto(p0.seo_titulo), seoD = texto(p0.seo_descripcion)
    if (seoT.length > 70) avisos.push({ fila: p0._fila, columna: "Título SEO", mensaje: "Más de 70 letras: Google lo corta." })
    if (seoD.length > 160) avisos.push({ fila: p0._fila, columna: "Descripción SEO", mensaje: "Más de 160 letras: Google lo corta." })
    const est = normalizar(texto(p0.estado))
    productos.push({
      handle,
      agrupador_explicito: Boolean(texto(p0.agrupador)),
      nombre: texto(p0.nombre),
      descripcion: texto(p0.descripcion),
      categoria: texto(p0.categoria),
      marca: texto(p0.marca) || null,
      condicion: condicionDe(p0.condicion) || null,
      gtin: gtinDe(p0.gtin) || null,
      mpn: texto(p0.mpn).slice(0, 70) || null,
      opcion: opcionTxt || PRESENTACION,
      imagenes: texto(p0.imagenes).split(",").map((x) => x.trim()).filter(Boolean)
        .map((u) => (fotos ? fotos.get(nombreFoto(u)) : URL_OK.test(u) ? u : undefined))
        .filter((u): u is string => Boolean(u)).slice(0, 10),
      estado: est === "borrador" || est === "draft" ? "draft" : est ? "published" : null,
      seo_titulo: seoT || null,
      seo_descripcion: seoD || null,
      etiquetas: texto(p0.etiquetas).split(",").map((x) => x.trim().toLowerCase()).filter(Boolean).slice(0, 10),
      filas: filas.map((r) => r._fila),
      variantes: filas.map((r) => ({
        fila: r._fila,
        sku: texto(r.sku).toUpperCase(),
        valor: opcionTxt || varios ? texto(r.valor) || null : null,
        precio: Math.round((numero(r.precio) ?? 0) * 100) / 100,
        existencias: Math.max(0, Math.trunc(numero(r.existencias) ?? 0)),
        peso_kg: numero(r.peso) ?? 0,
        largo_cm: numero(r.largo) ?? 0,
        ancho_cm: numero(r.ancho) ?? 0,
        alto_cm: numero(r.alto) ?? 0,
        medidas_fresa: medidasDelRenglon(r),
      })),
    })
  }
  // Medidas de broca incompletas: se publica igual, pero sin dibujo (se avisa)
  for (const p of productos) for (const v of p.variantes) {
    if (!v.medidas_fresa) continue
    const prob = problemaMedidas(v.medidas_fresa as any)
    if (prob) avisos.push({ fila: v.fila, columna: "Tipo de broca", mensaje: `Sin dibujo con medidas: ${prob}.` })
  }
  errores.sort((a, b) => (a.fila ?? 0) - (b.fila ?? 0))
  return { productos, errores, avisos, renglones: renglones.length }
}
