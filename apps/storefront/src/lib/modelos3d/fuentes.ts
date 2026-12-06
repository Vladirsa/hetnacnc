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

// ¿La licencia deja imprimirlo y vender la pieza? Sí: CC0, dominio público y CC BY / BY-SA / BY-ND (ND
// sólo prohíbe modificarlo; imprimirlo tal cual no es modificar). No: cualquier "NonCommercial" (NC)
// y las licencias propias de cada sitio ("Standard", etc.), que hay que leer allá.
export function licenciaComercial(etiqueta: string): boolean {
  const l = etiqueta.toLowerCase()
  if (/non-?commercial|\bnc\b/.test(l)) return false
  return /cc0|public domain|dominio p[uú]blico|cc attribution|\bcc by\b/.test(l)
}

// Consulta: corta, en minúsculas ("Engrane" y "engrane" son la misma búsqueda), sin caracteres raros
export function limpiarConsulta(q: unknown): string {
  return typeof q === "string" ? q.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N} \-.]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60) : ""
}

// Casi todo en esos sitios está en inglés: las palabras comunes de taller se buscan también en inglés.
// Las claves van sin acentos (la consulta se compara sin acentos); primero se busca la frase completa.
const ES_EN: Record<string, string> = {
  "soporte celular": "phone stand",
  portacelular: "phone stand",
  // ("gear" solo también es "equipo": salían chalecos tácticos y armas)
  engrane: "mechanical gear",
  engranaje: "mechanical gear",
  engranes: "mechanical gears",
  tornillo: "screw",
  tuerca: "nut",
  rondana: "washer",
  soporte: "stand",
  caja: "box",
  llavero: "keychain",
  maceta: "planter",
  florero: "vase",
  lampara: "lamp",
  silla: "chair",
  mesa: "table",
  banco: "stool",
  cajon: "drawer",
  estante: "shelf",
  repisa: "shelf",
  organizador: "organizer",
  gancho: "hook",
  bisagra: "hinge",
  polea: "pulley",
  rueda: "wheel",
  carro: "car",
  coche: "car",
  avion: "airplane",
  barco: "boat",
  casa: "house",
  edificio: "building",
  arbol: "tree",
  flor: "flower",
  perro: "dog",
  gato: "cat",
  caballo: "horse",
  pajaro: "bird",
  calavera: "skull",
  craneo: "skull",
  mano: "hand",
  cabeza: "head",
  busto: "bust",
  figura: "figure",
  juguete: "toy",
  ajedrez: "chess",
  dado: "dice",
  celular: "phone",
  telefono: "phone",
  funda: "case",
  audifonos: "headphones",
  herramienta: "tool",
  llave: "wrench",
  martillo: "hammer",
  pinza: "clamp",
  prensa: "clamp",
  ventilador: "fan",
  tubo: "pipe",
  conector: "connector",
  adaptador: "adapter",
  taza: "mug",
  vaso: "cup",
  plato: "plate",
  botella: "bottle",
  reloj: "clock",
  anillo: "ring",
  arete: "earring",
  espada: "sword",
  escudo: "shield",
  casco: "helmet",
  mascara: "mask",
  nave: "spaceship",
  cohete: "rocket",
  navidad: "christmas",
  esfera: "ornament",
  estrella: "star",
  corazon: "heart",
  letra: "letter",
  letrero: "sign",
  molde: "mold",
  cortador: "cutter",
  galleta: "cookie",
  porta: "holder",
  mueble: "furniture",
}
// La palabra completa (o su plural), con fronteras Unicode: \b sólo entiende letras ASCII. Sin escapar el
// guion: con la bandera u, "\-" fuera de corchetes no es válido.
function rePalabra(p: string): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}])${p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(s|es)?(?![\\p{L}\\p{N}])`, "u")
}
const sinAcentos = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "")
// (Object.hasOwn: "constructor" y demás nombres del prototipo no son traducciones)
const traduce = (p: string) => (Object.hasOwn(ES_EN, p) ? ES_EN[p] : undefined)
export function enIngles(q: string): string | null {
  // sin puntos ni guiones en las orillas: "soporte celular." es la misma frase
  const base = sinAcentos(q)
    .split(" ")
    .map((p) => p.replace(/^[.\-]+|[.\-]+$/g, ""))
    .filter(Boolean)
    .join(" ")
  const r = traduce(base) || base.split(" ").map((p) => traduce(p) || p).join(" ")
  return r !== base ? r : null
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
    const imgs = (Array.isArray(x.thumbnails?.images) ? (x.thumbnails.images as unknown[]) : []).filter((i): i is { url?: string; width?: number } => !!i && typeof i === "object")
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
  const palabras = [...new Set(consultas.flatMap((q) => sinAcentos(q).split(" ")).map((p) => p.replace(/^[.\-]+|[.\-]+$/g, "")).filter((p) => p.length >= 3))]
  if (!palabras.length) return []
  const res = palabras.map(rePalabra)
  const hallados: { m: Modelo; puntos: number }[] = []
  for (const [id, a] of Object.entries(json as Record<string, any>)) {
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(id) || !a) continue
    const nombre = texto(a.name).toLowerCase()
    const etiquetas = [...(Array.isArray(a.tags) ? a.tags : []), ...(Array.isArray(a.categories) ? a.categories : [])].map((t) => String(t).toLowerCase())
    let puntos = 0
    for (const [i, p] of palabras.entries()) {
      // (palabra completa: "phone" no es "payphone")
      if (res[i].test(nombre)) puntos += 3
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

// Armas y equipo táctico: se cuelan por palabras con doble sentido ("gear" también es "equipo"). Se quitan, salvo
// que la búsqueda sea justo de eso.
// (no "gun" de herramientas: soporte de pistola de silicón, de calor, de clavos…)
const FUERA_DE_TEMA = /\b(tactical|weapons?|rifles?|sniper|awp|mauser|ak-?47|grenades?|howitzers?|cannons?|revolvers?|glock|1911a1)\b|(?<!\b(?:glue|heat|nail|caulk|spray|grease|nerf|hot|caulking) )\bguns?\b/i
const BUSCA_ARMAS = /\b(armas?|pistolas?|rifles?|militar(?:es)?|soldados?|granadas?|weapons?|guns?|tactical|revolver(?:es|s)?|glock|canon(?:es)?|cannons?|obus(?:es)?|howitzers?)\b/
export function quitarFueraDeTema(modelos: Modelo[], consultas: string[]): Modelo[] {
  if (consultas.some((q) => BUSCA_ARMAS.test(sinAcentos(q)))) return modelos
  return modelos.filter((m) => !FUERA_DE_TEMA.test(m.titulo))
}

// Sketchfab busca "parecido": con "engrane" trae "Engraved Sword". Cuando la palabra tiene traducción
// (ya se buscó en inglés), de la búsqueda en español sólo se quedan los modelos cuyo título trae la
// palabra completa (o su plural).
// (palabras de relleno que no dicen qué es el modelo)
const RELLENO = new Set(["para", "con", "los", "las", "del", "una", "uno", "por", "sin"])
// Con varias palabras se exigen todas ("soporte celular" no deja pasar "Pared Celular", y "phone stand"
// no deja pasar "Katana Stand" ni "Payphone").
export function conPalabra(modelos: Modelo[], consulta: string): Modelo[] {
  const palabras = sinAcentos(consulta)
    .split(" ")
    .map((p) => p.replace(/^[.\-]+|[.\-]+$/g, ""))
    .filter((p) => p.length >= 3 && !RELLENO.has(p))
  if (!palabras.length) return modelos
  // (fronteras Unicode: \b sólo entiende letras ASCII)
  const res = palabras.map(rePalabra)
  return modelos.filter((m) => {
    const t = sinAcentos(m.titulo)
    return res.every((re) => re.test(t))
  })
}

// Para filtrar los resultados en inglés sólo cuentan las palabras traducidas ("maceta grande" →
// "planter grande": se exige "planter", no "grande"), y de las traducciones con palabras de apoyo
// ("mechanical gear" encuentra mejores engranes) sólo la que dice qué es
const CLAVE_INGLES: Record<string, string> = { "mechanical gear": "gear", "mechanical gears": "gear" }
export function claveIngles(ingles: string, consulta = ""): string {
  const originales = new Set(sinAcentos(consulta).split(" "))
  const traducidas = ingles.split(" ").filter((p) => !originales.has(p)).join(" ")
  return (Object.hasOwn(CLAVE_INGLES, traducidas) ? CLAVE_INGLES[traducidas] : "") || traducidas || ingles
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
  // (".." en la ruta de Thangs llevaría a su portada: sin letras ni números se busca la palabra tal cual en su buscador)
  return [
    { nombre: "Printables", url: `https://www.printables.com/search/models?q=${e}`, para: "impresión 3D (STL, 3MF)" },
    { nombre: "Thingiverse", url: `https://www.thingiverse.com/search?q=${e}&type=things`, para: "impresión 3D (STL)" },
    { nombre: "Cults3D", url: `https://cults3d.com/en/search?q=${e}`, para: "impresión 3D, gratis y de pago" },
    { nombre: "MyMiniFactory", url: `https://www.myminifactory.com/search/?query=${e}`, para: "impresión 3D, figuras" },
    { nombre: "Thangs", url: /[\p{L}\p{N}]/u.test(q) ? `https://thangs.com/search/${e}?scope=all` : "https://thangs.com/", para: "busca en varios sitios a la vez" },
    { nombre: "NASA 3D", url: "https://github.com/nasa/NASA-3D-Resources", para: "naves y planetas, sin derechos de autor" },
  ]
}
