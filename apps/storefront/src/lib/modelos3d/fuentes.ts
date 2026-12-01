// Buscador de modelos 3D gratis: cómo se lee cada fuente y cómo se arma la búsqueda. Sin red aquí
// (eso vive en ./buscar, sólo servidor), para poder probarlo con respuestas reales guardadas.
//
// Fuentes con búsqueda pública y sin llave (revisadas el 1 dic 2026): Sketchfab (trae la licencia
// de cada modelo) y Poly Haven (todo CC0; pide decir "Powered by Poly Haven" y un User-Agent propio).
// Las dos son modelos para render (glTF/FBX), no STL. Los sitios de impresión 3D (Printables,
// Thingiverse, Cults3D, MyMiniFactory, Thangs) no dejan consultar sin navegador: van como ligas
// "buscar también en".

export type Modelo = {
  id: string
  fuente: "Sketchfab" | "Poly Haven"
  titulo: string
  url: string // la página del modelo en su sitio
  miniatura: string | null
  autor: string | null
  licencia: string // como la escribe la fuente
  comercial: boolean // la licencia permite uso comercial (imprimirlo y venderlo)
}

// Sólo ligas e imágenes https de los dominios esperados (lo que venga raro en una respuesta no se pinta)
const HOSTS_PAGINA = ["sketchfab.com", "polyhaven.com"]
const HOSTS_IMAGEN = ["media.sketchfab.com", "cdn.polyhaven.com"]
function urlSegura(u: unknown, hosts: string[]): string | null {
  if (typeof u !== "string") return null
  try {
    const x = new URL(u)
    if (x.protocol !== "https:") return null
    return hosts.some((h) => x.hostname === h || x.hostname.endsWith("." + h)) ? x.toString() : null
  } catch {
    return null
  }
}

const texto = (v: unknown, max = 140) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "")

// Licencias de Creative Commons que permiten uso comercial: CC0, CC BY y CC BY-SA (no las "NC" ni ND
// para modificar). "Free Standard" y demás licencias propias: hay que verlas en el sitio.
export function licenciaComercial(etiqueta: string): boolean {
  const l = etiqueta.toLowerCase()
  if (/non-?commercial|\bnc\b/.test(l)) return false
  return /cc0|public domain|dominio p[uú]blico|cc attribution|\bcc by\b/.test(l) && !/noderivs|\bnd\b/.test(l)
}

// Consulta: corta, sin caracteres raros
export function limpiarConsulta(q: unknown): string {
  return typeof q === "string" ? q.normalize("NFKC").replace(/[^\p{L}\p{N} \-.]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60) : ""
}

// Casi todo en esos sitios está en inglés: las palabras comunes de taller se buscan también en inglés
const ES_EN: Record<string, string> = {
  engrane: "gear", engranaje: "gear", engranes: "gears", tornillo: "screw", tuerca: "nut", rondana: "washer",
  soporte: "stand", caja: "box", llavero: "keychain", maceta: "planter", florero: "vase",
  lampara: "lamp", lámpara: "lamp", silla: "chair", mesa: "table", banco: "stool", cajon: "drawer", cajón: "drawer",
  estante: "shelf", repisa: "shelf", organizador: "organizer", gancho: "hook", bisagra: "hinge", polea: "pulley",
  rueda: "wheel", carro: "car", coche: "car", avion: "airplane", avión: "airplane", barco: "boat",
  casa: "house", edificio: "building", arbol: "tree", árbol: "tree", flor: "flower", perro: "dog", gato: "cat",
  caballo: "horse", pajaro: "bird", pájaro: "bird", dragon: "dragon", dragón: "dragon", calavera: "skull",
  craneo: "skull", cráneo: "skull", mano: "hand", cabeza: "head", busto: "bust", figura: "figure", juguete: "toy",
  ajedrez: "chess", dado: "dice", celular: "phone", telefono: "phone", teléfono: "phone", funda: "case",
  audifonos: "headphones", audífonos: "headphones", herramienta: "tool", llave: "wrench", martillo: "hammer",
  pinza: "clamp", prensa: "clamp", motor: "motor", ventilador: "fan", tubo: "pipe", conector: "connector",
  adaptador: "adapter", taza: "mug", vaso: "cup", plato: "plate", botella: "bottle", reloj: "clock", anillo: "ring",
  arete: "earring", espada: "sword", escudo: "shield", casco: "helmet", mascara: "mask", máscara: "mask",
  robot: "robot", nave: "spaceship", cohete: "rocket", navidad: "christmas", esfera: "ornament", estrella: "star",
  corazon: "heart", corazón: "heart", letra: "letter", letrero: "sign", logo: "logo", molde: "mold", cortador: "cutter",
  galleta: "cookie", porta: "holder", portacelular: "phone stand", mueble: "furniture",
}
export function enIngles(q: string): string | null {
  const partes = q.toLowerCase().split(" ")
  const tr = partes.map((p) => ES_EN[p] || p)
  const r = tr.join(" ")
  return r !== q.toLowerCase() ? r : null
}

// Sketchfab /v3/search?type=models: { results: [{ uid, name, viewerUrl, thumbnails: { images: [{ url, width }] },
// user: { username, displayName }, license: { label }, isDownloadable }] }
export function leerSketchfab(json: unknown): Modelo[] {
  const r = (json as { results?: unknown[] })?.results
  if (!Array.isArray(r)) return []
  const out: Modelo[] = []
  for (const x of r as Record<string, any>[]) {
    if (!x || x.isDownloadable === false) continue
    const url = urlSegura(x.viewerUrl, HOSTS_PAGINA)
    const titulo = texto(x.name)
    if (!url || !titulo || typeof x.uid !== "string") continue
    const imgs = Array.isArray(x.thumbnails?.images) ? (x.thumbnails.images as { url?: string; width?: number }[]) : []
    // la miniatura más cercana a 256 px de ancho
    const img = [...imgs].sort((a, b) => Math.abs((a.width || 0) - 256) - Math.abs((b.width || 0) - 256))[0]
    const licencia = texto(x.license?.label, 60) || "Ver licencia en el sitio"
    out.push({
      id: `sk:${x.uid}`,
      fuente: "Sketchfab",
      titulo,
      url,
      miniatura: urlSegura(img?.url, HOSTS_IMAGEN),
      autor: texto(x.user?.displayName, 60) || texto(x.user?.username, 60) || null,
      licencia,
      comercial: licenciaComercial(licencia),
    })
  }
  return out
}

// Poly Haven /assets?t=models: { [id]: { name, categories, tags, authors: { nombre: "All" }, thumbnail_url, download_count } }.
// No tiene búsqueda por texto: se filtra aquí por nombre, etiquetas y categorías.
export function leerPolyHaven(json: unknown, consultas: string[], max = 12): Modelo[] {
  if (!json || typeof json !== "object") return []
  const palabras = consultas.flatMap((q) => q.toLowerCase().split(" ")).filter((p) => p.length >= 3)
  if (!palabras.length) return []
  const hallados: { m: Modelo; puntos: number }[] = []
  for (const [id, a] of Object.entries(json as Record<string, any>)) {
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(id) || !a) continue
    const nombre = texto(a.name).toLowerCase()
    const etiquetas = [...(Array.isArray(a.tags) ? a.tags : []), ...(Array.isArray(a.categories) ? a.categories : [])].map((t) => String(t).toLowerCase())
    let puntos = 0
    for (const p of palabras) {
      if (nombre.includes(p)) puntos += 3
      if (etiquetas.some((t) => t === p || t === p + "s" || t + "s" === p)) puntos += 2
    }
    if (!puntos) continue
    hallados.push({
      puntos: puntos + Math.min(1, (Number(a.download_count) || 0) / 50000),
      m: {
        id: `ph:${id}`,
        fuente: "Poly Haven",
        titulo: texto(a.name) || id,
        url: `https://polyhaven.com/a/${encodeURIComponent(id)}`,
        miniatura: urlSegura(a.thumbnail_url, HOSTS_IMAGEN) || `https://cdn.polyhaven.com/asset_img/thumbs/${encodeURIComponent(id)}.png?width=256&height=256&format=webp`,
        autor: a.authors && typeof a.authors === "object" ? texto(Object.keys(a.authors).join(", "), 60) || null : null,
        licencia: "CC0",
        comercial: true,
      },
    })
  }
  return hallados.sort((x, y) => y.puntos - x.puntos).slice(0, max).map((h) => h.m)
}

// Junta resultados sin repetir, alternando fuentes para que ninguna tape a la otra
export function mezclar(listas: Modelo[][], max = 36): Modelo[] {
  const vistos = new Set<string>()
  const out: Modelo[] = []
  for (let i = 0; out.length < max && listas.some((l) => i < l.length); i++) {
    for (const l of listas) {
      const m = l[i]
      if (m && !vistos.has(m.id) && out.length < max) {
        vistos.add(m.id)
        out.push(m)
      }
    }
  }
  return out
}

// Sitios de impresión 3D sin búsqueda pública: liga a su propia búsqueda
export function ligasExternas(q: string): { nombre: string; url: string; para: string }[] {
  const e = encodeURIComponent(q)
  return [
    { nombre: "Printables", url: `https://www.printables.com/search/models?q=${e}`, para: "impresión 3D (STL, 3MF)" },
    { nombre: "Thingiverse", url: `https://www.thingiverse.com/search?q=${e}&type=things`, para: "impresión 3D (STL)" },
    { nombre: "Cults3D", url: `https://cults3d.com/en/search?q=${e}`, para: "impresión 3D, gratis y de pago" },
    { nombre: "MyMiniFactory", url: `https://www.myminifactory.com/search/?query=${e}`, para: "impresión 3D, figuras" },
    { nombre: "Thangs", url: `https://thangs.com/search/${e}?scope=all`, para: "busca en varios sitios a la vez" },
    { nombre: "NASA 3D", url: "https://github.com/nasa/NASA-3D-Resources", para: "naves y planetas, sin derechos de autor" },
  ]
}
