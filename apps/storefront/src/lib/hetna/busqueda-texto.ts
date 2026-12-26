// Comparar lo que alguien busca con un texto: sin acentos, con sinónimos y con puntaje. Va aparte
// de busqueda.ts porque lo usa la tienda en el navegador, que no necesita el índice de páginas.

export const normalizar = (t: string) =>
  (t || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9ñ]+/g, " ")
    .trim()

// Cada fila: palabras que significan lo mismo para quien busca (ya normalizadas).
const SINONIMOS: string[][] = [
  ["laser", "lasser"],
  ["router", "fresadora", "ruteadora", "router cnc", "cnc router"],
  ["plasma", "oxicorte"],
  ["torno", "torneado", "torneria"],
  // Ronda 14: "cortador" mandaba "fresa" a los cortadores de galletas
  ["fresa", "fresas", "broca", "brocas", "endmill", "end mill"],
  ["mdf", "fibrofacil", "aglomerado"],
  ["triplay", "contrachapado", "plywood"],
  ["acrilico", "plexiglas", "metacrilato"],
  ["cotizar", "cotizacion", "cotizador", "presupuesto", "quote", "quotation"],
  ["gcode", "g code", "codigo g"],
  ["cam", "laboratorio cam", "trayectoria", "trayectorias", "postprocesador", "toolpath"],
  ["dxf", "svg", "vector", "vectores"],
  ["impresion 3d", "impresora 3d"],
  ["envio", "envios", "paqueteria", "entrega", "shipping", "ship", "delivery"],
  ["devolucion", "devoluciones", "devolver", "devuelvo", "regresar", "reembolso", "garantia", "refund", "return", "warranty"],
  ["pago", "pagos", "formas de pago", "tarjeta", "mercado pago", "paypal", "payment"],
  ["pedido", "pedidos", "rastrear", "rastreo", "orden", "track", "tracking", "order"],
  ["ayuda", "preguntas", "faq", "soporte", "help", "support"],
  ["contacto", "contactar", "telefono", "whatsapp", "llamar", "hablar", "persona", "asesor", "humano", "contact", "phone"],
  ["factura", "facturacion", "facturar", "cfdi", "rfc", "invoice", "billing"],
  ["credito", "creditos", "credit", "credits"],
  ["plan", "planes", "precio", "precios", "membresia", "suscripcion", "pricing", "price"],
  ["taller", "talleres", "maquila", "maquilar", "shop"],
  ["disenar", "diseno", "disenos", "plano", "planos", "design"],
  ["caja", "cajas", "box", "boxes"],
  ["generador", "generator"],
  // Ronda 4 (dic 2026): "letrero acrílico con luz" (Luis)
  ["letrero", "letreros", "anuncio", "anuncios", "senaletica", "senalizacion", "rotulo", "luminoso", "placa", "sign", "signs", "signage"],
  ["luz", "led", "leds", "iluminacion", "iluminado", "luminoso", "light", "lighted"],
  ["decoracion", "decorativo", "decorativa", "decorar", "decor", "decoration"],
  ["grabado", "grabar", "engraving", "engrave"],
  ["regalo", "regalos", "gift", "gifts"],
]

// Palabras que no aportan ("una caja de mdf" → "caja", "mdf")
const VACIAS = new Set([
  "de", "del", "la", "el", "los", "las", "un", "una", "y", "o", "para", "en", "con", "por", "mi", "a", "al", "que", "como",
  "donde", "esta", "es", "se", "me", "lo", "quiero", "busco", "necesito", "hay", "su", "sus", "mis", "tu", "tus",
  "algo", "unos", "unas", "puedo", "hacen", "venden", "tienen",
  // inglés (/us)
  "free", "the", "an", "for", "of", "to", "and", "my", "with", "in", "on", "how", "where", "is", "online",
])

// Frases que se parten mal al normalizar ("g-code" → "g code")
const FRASES: [RegExp, string][] = [
  [/\bg code\b/g, "gcode"],
  [/\bcodigo g\b/g, "gcode"],
]

/** "corte laser mdf" → [["corte"], ["laser","co2","fibra"], ["mdf","fibrofacil",…]] */
export function terminos(consulta: string): string[][] {
  let n = normalizar(consulta)
  for (const [re, por] of FRASES) n = n.replace(re, por)
  const palabras = [...new Set(n.split(" "))]
    .filter((w) => w.length >= 2 && !VACIAS.has(w))
  return palabras.map((w) => {
    // singular simple: "fresas" también encuentra "fresa"
    const base = w.length > 4 && w.endsWith("es") ? w.slice(0, -2) : w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w
    const alternativas = new Set([w, base])
    for (const fila of SINONIMOS) if (fila.some((s) => s === w || s === base)) fila.forEach((s) => alternativas.add(s))
    return [...alternativas]
  })
}

/** ¿El texto tiene todas las palabras de la consulta (o un sinónimo de cada una)? */
export function coincide(texto: string, consulta: string | string[][]): boolean {
  const t = typeof consulta === "string" ? terminos(consulta) : consulta
  if (!t.length) return false
  const x = ` ${normalizar(texto)} `
  return t.every((alts) => alts.some((a) => x.includes(` ${a}`)))
}

const tiene = (x: string, alts: string[]) => alts.some((a) => x.includes(` ${a}`))

/** Cuántas palabras de la consulta aparecen en el texto (0 = ninguna). */
export function coincidencias(texto: string, t: string[][]): number {
  const x = ` ${normalizar(texto)} `
  return t.reduce((n, alts) => n + (tiene(x, alts) ? 1 : 0), 0)
}

/**
 * Puntaje de relevancia por campos con peso (título 3, categorías y etiquetas
 * 2, descripción 1). Prueba 3 (dic 2026): "grabado laser regalo" daba 0
 * porque se exigían todas las palabras; ahora cuenta cada palabra que aparece,
 * en el campo de más peso donde aparezca.
 */
export function puntaje(campos: { texto: string; peso: number }[], t: string[][]): { n: number; puntos: number } {
  const xs = campos.map((c) => ({ x: ` ${normalizar(c.texto)} `, peso: c.peso }))
  let n = 0
  let puntos = 0
  for (const alts of t) {
    let mejor = 0
    for (const c of xs) if (c.peso > mejor && tiene(c.x, alts)) mejor = c.peso
    if (mejor) {
      n++
      puntos += mejor
    }
  }
  return { n, puntos }
}

/**
 * De una lista con puntaje, se queda con lo relevante y lo ordena:
 * - si algo tiene todas las palabras, sólo eso (más una palabra de holgura en
 *   consultas de 3 o más);
 * - si no, lo que tenga más palabras en común (nunca 0 si alguna coincide);
 * - y se quitan los que tienen menos de la mitad de los puntos del mejor
 *   (una palabra suelta en la descripción no gana a una en el título);
 * - con varias palabras, uno con menos de la mitad de ellas necesita tener
 *   alguna en el título.
 */
export function relevantes<T>(lista: T[], t: string[][], puntuar: (x: T) => { n: number; puntos: number }): T[] {
  if (!t.length) return lista
  const con = lista.map((x) => ({ x, ...puntuar(x) })).filter((r) => r.n > 0)
  if (!con.length) return []
  const maxN = Math.max(...con.map((r) => r.n))
  const minN = maxN === t.length && t.length >= 3 ? maxN - 1 : maxN
  // Ronda 4 (dic 2026): "letrero acrílico con luz" traía una calavera porque
  // "acrílico" salía en su descripción. Con varias palabras, un resultado que
  // tiene menos de la mitad de ellas sólo se queda si al menos una está en el
  // título (o sea, no es una coincidencia suelta en etiquetas o descripción).
  const mitad = Math.ceil(t.length / 2)
  const quedan = con.filter((r) => r.n >= minN && (t.length < 2 || r.n >= mitad || r.puntos >= 3))
  if (!quedan.length) return []
  const maxP = Math.max(...quedan.map((r) => r.puntos))
  return quedan
    .filter((r) => r.puntos >= maxP / 2)
    .sort((a, b) => b.n - a.n || b.puntos - a.puntos)
    .map((r) => r.x)
}
