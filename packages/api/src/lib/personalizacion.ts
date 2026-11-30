// Productos personalizables (como los de AliExpress): el taller define qué le
// pide al cliente y el cliente lo llena en la ventana "Personalizar" de la
// página del producto antes de agregarlo al carrito.
//
// Dónde vive cada cosa:
//   - La configuración, en la OFERTA del taller (offer.metadata.personalizacion):
//     el catálogo es compartido y cada taller pide lo suyo. Se guarda con
//     POST /vendor/hetna-personalizacion (o al publicar) y se limpia aquí.
//   - Lo que llenó el cliente, en el renglón del carrito y del pedido
//     (line_item.metadata.personalizacion): una lista con la etiqueta y el
//     valor de cada campo, para que un cambio posterior de la configuración no
//     reescriba pedidos viejos. La revisa el carrito
//     (api/store/carts/texto-personalizado.ts) contra la oferta.
//
// Tipos de campo:
//   texto    cuadro de texto con máximo de caracteres (como "superficie del anillo 0/6")
//   imagen   subir foto o logo (JPEG o PNG, hasta 10 MB, al bucket privado:
//            carpeta "personalizacion"); se guarda la clave, el taller la ve con liga firmada
//   opcion   elegir una opción (tipo de letra, color del grabado), con miniatura opcional
// Cada campo puede llevar una imagen de referencia (medidas, área de grabado).

export type TipoCampo = "texto" | "imagen" | "opcion"
export type OpcionCampo = { nombre: string; imagen?: string }
export type CampoPersonalizacion = {
  id: string
  tipo: TipoCampo
  etiqueta: string
  ayuda?: string
  obligatorio: boolean
  max?: number // texto: caracteres
  caracteres?: "latinos" // texto: sólo letras que trae cualquier tipografía latina (para cortar el texto, sin emojis)
  imagen?: string // referencia
  opciones?: OpcionCampo[] // opcion
}
export type ConfigPersonalizacion = { campos: CampoPersonalizacion[]; dias?: number }
export type ValorPersonalizado = { id: string; tipo: TipoCampo; etiqueta: string; valor: string; nombre?: string }

/** Letras (con acentos, ñ, ü), números y los signos de un nombre o una frase corta. */
export const CARACTERES_LATINOS = /^[A-Za-z0-9 .,'&/!?¡¿:()\-\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF\u2019]+$/
export const MAX_CAMPOS = 8
export const MAX_OPCIONES = 12
export const MAX_TEXTO_CAMPO = 120
export const MAX_MB_IMAGEN = 10
export const EXT_IMAGEN = ["jpg", "jpeg", "png"]
export const CARPETA_IMAGENES = "personalizacion"

/** Hosts de donde pueden venir las imágenes de referencia: los archivos del panel y la tienda. */
export function hostsImagenes(): string[] {
  const hs: string[] = []
  for (const u of [process.env.FILE_BACKEND_URL, process.env.STOREFRONT_URL || "https://hetnacnc.com", process.env.MEDUSA_BACKEND_URL]) {
    try {
      if (u) hs.push(new URL(u).hostname)
    } catch {
      // URL mal escrita en el entorno: se ignora
    }
  }
  return [...new Set(hs.filter((h) => h && h !== "localhost"))]
}

const limpiarTexto = (v: unknown, n: number) =>
  typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n) : ""

/** Sólo imágenes de nuestra propia tienda o almacenamiento (https). */
export function imagenPermitida(url: unknown, hosts: string[]): string | undefined {
  if (typeof url !== "string" || url.length > 600) return undefined
  try {
    const u = new URL(url)
    if (u.protocol !== "https:") return undefined
    return hosts.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`)) ? u.toString() : undefined
  } catch {
    return undefined
  }
}

/**
 * Configuración guardada (de la oferta) → configuración limpia y acotada, o
 * null si no hay campos. Se usa al guardar y CADA vez que se lee.
 */
export function leerConfig(crudo: unknown, hosts: string[] = []): ConfigPersonalizacion | null {
  if (!crudo || typeof crudo !== "object" || Array.isArray(crudo)) return null
  const c = crudo as Record<string, unknown>
  if (!Array.isArray(c.campos)) return null
  const vistos = new Set<string>()
  const campos: CampoPersonalizacion[] = []
  for (const x of c.campos.slice(0, MAX_CAMPOS)) {
    if (!x || typeof x !== "object") continue
    const f = x as Record<string, unknown>
    const tipo = (["texto", "imagen", "opcion"] as const).find((t) => t === f.tipo)
    const etiqueta = limpiarTexto(f.etiqueta, 60)
    if (!tipo || !etiqueta) continue
    let id = limpiarTexto(f.id, 24).replace(/[^A-Za-z0-9_-]/g, "") || `c${campos.length + 1}`
    while (vistos.has(id)) id = `${id}_${campos.length + 1}`
    vistos.add(id)
    const campo: CampoPersonalizacion = { id, tipo, etiqueta, obligatorio: f.obligatorio !== false }
    const ayuda = limpiarTexto(f.ayuda, 200)
    if (ayuda) campo.ayuda = ayuda
    const imagen = imagenPermitida(f.imagen, hosts)
    if (imagen) campo.imagen = imagen
    if (tipo === "texto") {
      const max = Math.round(Number(f.max))
      campo.max = Number.isFinite(max) && max >= 1 ? Math.min(max, MAX_TEXTO_CAMPO) : 30
      if (f.caracteres === "latinos") campo.caracteres = "latinos"
    }
    if (tipo === "opcion") {
      const opciones: OpcionCampo[] = []
      const nombres = new Set<string>()
      for (const o of Array.isArray(f.opciones) ? f.opciones.slice(0, MAX_OPCIONES) : []) {
        const nombre = limpiarTexto(typeof o === "string" ? o : (o as any)?.nombre, 40)
        if (!nombre || nombres.has(nombre.toLowerCase())) continue
        nombres.add(nombre.toLowerCase())
        const img = typeof o === "object" ? imagenPermitida((o as any)?.imagen, hosts) : undefined
        opciones.push(img ? { nombre, imagen: img } : { nombre })
      }
      if (opciones.length < 2) continue // una opción sola no es elección
      campo.opciones = opciones
    }
    campos.push(campo)
  }
  if (!campos.length) return null
  const dias = Math.round(Number(c.dias))
  return Number.isFinite(dias) && dias >= 1 && dias <= 60 ? { campos, dias } : { campos }
}

/** Clave de una imagen que subió el cliente para personalizar (nunca otra carpeta). */
export const CLAVE_IMAGEN = /^personalizacion\/\d{4}-\d{2}\/[0-9a-f]{24}\/[A-Za-z0-9._-]{1,100}$/
export const claveImagenValida = (v: unknown): v is string =>
  typeof v === "string" && CLAVE_IMAGEN.test(v) && !v.includes("..") && EXT_IMAGEN.includes((v.split(".").pop() || "").toLowerCase())

/**
 * Lo que mandó el cliente contra la configuración de la oferta.
 * Devuelve la lista limpia para el renglón o el mensaje para el cliente.
 * Acepta { [id]: valor } o la lista [{ id, valor }].
 */
export function revisarPersonalizacion(config: ConfigPersonalizacion | null, entrada: unknown): { ok: true; valores: ValorPersonalizado[] } | { ok: false; error: string } {
  if (!config) return entrada === undefined || entrada === null ? { ok: true, valores: [] } : { ok: false, error: "Este producto no se personaliza." }
  const mapa: Record<string, unknown> = {}
  if (Array.isArray(entrada)) {
    for (const e of entrada) if (e && typeof e === "object" && typeof (e as any).id === "string") mapa[(e as any).id] = (e as any).valor
  } else if (entrada && typeof entrada === "object") {
    Object.assign(mapa, entrada)
  } else if (entrada !== undefined && entrada !== null) {
    return { ok: false, error: "La personalización no es válida." }
  }
  const valores: ValorPersonalizado[] = []
  for (const c of config.campos) {
    const v = mapa[c.id]
    if (c.tipo === "texto") {
      if (v !== undefined && v !== null && typeof v !== "string") return { ok: false, error: `"${c.etiqueta}" no es válido.` }
      const t = limpiarTexto(v, 500)
      if (!t) {
        if (c.obligatorio) return { ok: false, error: `Escribe "${c.etiqueta}".` }
        continue
      }
      if (t.length > (c.max || 30)) return { ok: false, error: `"${c.etiqueta}" puede tener hasta ${c.max} caracteres.` }
      if (c.caracteres === "latinos" && !CARACTERES_LATINOS.test(t)) return { ok: false, error: `"${c.etiqueta}" sólo puede llevar letras, números y signos comunes (sin emojis ni símbolos especiales).` }
      // (para cortar: dos renglones a lo más, cada uno con alguna letra o número)
      if (c.caracteres === "latinos" && (t.split("/").length > 2 || t.split("/").some((r) => !/[A-Za-z0-9\u00C0-\u00FF]/.test(r)))) return { ok: false, error: `"${c.etiqueta}": escribe letras; para dos renglones, sepáralos con una sola /.` }
      valores.push({ id: c.id, tipo: "texto", etiqueta: c.etiqueta, valor: t })
    } else if (c.tipo === "opcion") {
      const t = limpiarTexto(v, 60)
      if (!t) {
        if (c.obligatorio) return { ok: false, error: `Elige "${c.etiqueta}".` }
        continue
      }
      const op = c.opciones?.find((o) => o.nombre.toLowerCase() === t.toLowerCase())
      if (!op) return { ok: false, error: `Elige "${c.etiqueta}" entre las opciones del taller.` }
      valores.push({ id: c.id, tipo: "opcion", etiqueta: c.etiqueta, valor: op.nombre })
    } else {
      // imagen: { clave, nombre } o la clave sola
      const clave = v && typeof v === "object" ? (v as any).clave : v
      if (clave === undefined || clave === null || clave === "") {
        if (c.obligatorio) return { ok: false, error: `Sube la imagen de "${c.etiqueta}".` }
        continue
      }
      if (!claveImagenValida(clave)) return { ok: false, error: `Vuelve a subir la imagen de "${c.etiqueta}".` }
      const nombre = limpiarTexto(v && typeof v === "object" ? (v as any).nombre : "", 80) || clave.split("/").pop()!
      valores.push({ id: c.id, tipo: "imagen", etiqueta: c.etiqueta, valor: clave, nombre })
    }
  }
  if (Object.keys(mapa).some((k) => !config.campos.some((c) => c.id === k))) return { ok: false, error: "La personalización no corresponde a este producto." }
  return { ok: true, valores }
}

/** Lo guardado en un renglón (para mostrarlo): sólo lo que tiene forma válida. */
export function leerValores(crudo: unknown): ValorPersonalizado[] {
  if (!Array.isArray(crudo)) return []
  const out: ValorPersonalizado[] = []
  for (const x of crudo.slice(0, MAX_CAMPOS)) {
    if (!x || typeof x !== "object") continue
    const v = x as Record<string, unknown>
    const tipo = (["texto", "imagen", "opcion"] as const).find((t) => t === v.tipo)
    const etiqueta = limpiarTexto(v.etiqueta, 60)
    const valor = typeof v.valor === "string" ? v.valor.slice(0, 500) : ""
    if (!tipo || !etiqueta || !valor) continue
    if (tipo === "imagen" && !claveImagenValida(valor)) continue
    out.push({ id: limpiarTexto(v.id, 24), tipo, etiqueta, valor, ...(tipo === "imagen" ? { nombre: limpiarTexto(v.nombre, 80) || valor.split("/").pop() } : {}) })
  }
  return out
}
