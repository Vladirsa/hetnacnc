// Páginas "Talleres CNC en <estado>" (/mx/talleres/en/<ciudad>): juntan los
// talleres registrados en HETNA y los perfiles del directorio de ese estado.
//
// Regla anti "página puerta": sólo se indexan los estados con al menos
// MIN_EMPRESAS empresas reales; los que tienen menos se ven (noindex) y los que
// no tienen ninguna dan 404. Los conteos salen de los datos, nunca se inventan.
import { unstable_cache } from "next/cache"

import { directorioMexico, hayDirectorio, type EmpresaDirectorio } from "@/lib/hetna/directorio"
import { listarTalleres, type Taller } from "@/lib/hetna/talleres"
import { CIUDADES, enCiudad, type Ciudad } from "@/lib/seo/guias"

export const MIN_EMPRESAS = 4

// Servicios que se reconocen en el texto del directorio y su guía por ciudad
export const SERVICIOS_ESTADO = [
  { clave: "laser", nombre: "Corte y grabado láser", patron: /l[aá]ser/i, guia: "corte-laser-mdf" },
  { clave: "router", nombre: "Router CNC y carpintería", patron: /router|madera|\bmdf\b|carpinter/i, guia: "taller-router-cnc-mexico" },
  { clave: "plasma", nombre: "Corte plasma", patron: /plasma/i, guia: "corte-plasma" },
  { clave: "maquinado", nombre: "Maquinado, torno y fresado", patron: /maquin|mecaniz|torno|fresad/i, guia: null },
  // 1 dic 2026: «impresión 3d» salió con 96 impresiones en posición 20 en Search
  // Console y no tenía página por ciudad
  { clave: "impresion3d", nombre: "Impresión 3D", patron: /impresi[oó]n(es)? 3d|impresoras? 3d|3d print|manufactura aditiva/i, guia: "impresion-3d" },
] as const

export type ClaveServicio = (typeof SERVICIOS_ESTADO)[number]["clave"]

// El texto del directorio viene de buscadores: a veces trae la fecha al inicio
// ("Sep 15, 2026 · …") o seguidores de redes. Se limpia para mostrarlo.
export const limpiarServicios = (s: string) =>
  s
    .replace(/^[A-Z][a-z]{2} \d{1,2}, \d{4}\s*·\s*/, "")
    .replace(/#{2,}\s*/g, "") // encabezados copiados de su sitio («### Corte láser»)
    .replace(/\s+/g, " ")
    .trim()

export type DatosEstado = {
  ciudad: Ciudad
  empresas: EmpresaDirectorio[]
  talleres: Taller[]
  total: number
  porServicio: Record<ClaveServicio, number>
  municipios: [string, number][]
}

// La dirección usa el nombre del estado: /talleres/en/estado-de-mexico, /talleres/en/nuevo-leon
export const slugEstado = (estado: string) =>
  estado.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
export const ciudadPorEstadoSlug = (slug: string) => CIUDADES.find((c) => slugEstado(c.estado) === slug)
export const rutaEstado = (c: Ciudad) => `/talleres/en/${slugEstado(c.estado)}`

// Cómo se busca: "router cnc monterrey", no "router cnc nuevo león" (Search Console,
// nov 2026: Monterrey salía en la posición 40+ porque la página sólo decía el estado).
// En títulos y encabezados va la ciudad principal junto al estado: "Monterrey, Nuevo
// León"; si la ciudad ya lleva el nombre del estado (Puebla, CDMX), sólo el estado.
const sinAcentos = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
// "Veracruz y Xalapa", "Tlaxcala y Apizaco": si el nombre trae más ciudades que
// el estado, va el nombre completo (dic 2026: "corte laser xalapa" en posición
// 9.6 con un título que sólo decía "Veracruz").
export const lugarSeo = (c: Ciudad) =>
  sinAcentos(c.nombre) === sinAcentos(c.estado) ? c.estado : sinAcentos(c.nombre).includes(sinAcentos(c.estado)) ? c.nombre : `${c.nombre}, ${c.estado}`

export async function datosEstado(c: Ciudad): Promise<DatosEstado> {
  const [directorio, registrados] = await Promise.all([directorioMexico(), listarTalleres().catch(() => [] as Taller[])])
  const empresas = directorio
    .filter((e) => e.estado === c.estado)
    .sort((a, b) => Number(!!b.servicios) - Number(!!a.servicios) || a.empresa.localeCompare(b.empresa))
  const talleres = registrados.filter((t) => enCiudad(c, t.perfil.estado, t.perfil.ciudad))
  const porServicio = Object.fromEntries(SERVICIOS_ESTADO.map((s) => [s.clave, 0])) as Record<ClaveServicio, number>
  for (const e of empresas) {
    const texto = `${e.empresa} ${e.servicios}`
    for (const s of SERVICIOS_ESTADO) if (s.patron.test(texto)) porServicio[s.clave]++
  }
  for (const t of talleres) {
    const texto = t.perfil.servicios.join(" ")
    for (const s of SERVICIOS_ESTADO) if (s.patron.test(texto)) porServicio[s.clave]++
  }
  const conteo = new Map<string, number>()
  for (const e of empresas) if (e.ciudad) conteo.set(e.ciudad, (conteo.get(e.ciudad) ?? 0) + 1)
  const municipios = [...conteo.entries()].sort((a, b) => b[1] - a[1])
  return { ciudad: c, empresas, talleres, total: empresas.length + talleres.length, porServicio, municipios }
}

/** Los que cortan o maquinan (sin proveedores de máquinas ni escuelas): es el número que
 *  va en títulos y descripciones, donde decimos «talleres» (26 dic 2026: Jalisco decía
 *  «51 talleres» contando también proveedores y cursos). */
export const contarTalleres = (d: Pick<DatosEstado, "empresas" | "talleres">) =>
  d.empresas.filter((e) => e.tipo === "taller").length + d.talleres.length

export type MunicipioEstado = { nombre: string; total: number; servicios: string[]; empresas: { nombre: string; ruta: string }[] }

/** Municipios con al menos `min` talleres (la ciudad principal primero), con lo que hacen y quiénes son. «cnc guadalajara»,
 *  «taller cnc zapopan»: así se busca, y la página sólo traía una lista de A a la Z. */
export function talleresPorMunicipio(d: DatosEstado, min = 3, max = 6): MunicipioEstado[] {
  const g = new Map<string, { nombre: string; ruta: string; texto: string }[]>()
  const poner = (m: string, x: { nombre: string; ruta: string; texto: string }) => {
    const k = m.trim()
    if (k && k !== d.ciudad.estado) g.set(k, [...(g.get(k) ?? []), x])
  }
  // Primero los de la red: son los que pueden cotizar dentro de HETNA
  for (const t of d.talleres) poner(t.perfil.ciudad || "", { nombre: t.nombre, ruta: `/talleres/${t.handle}`, texto: t.perfil.servicios.join(" ") })
  for (const e of d.empresas) if (e.tipo === "taller") poner(e.ciudad || "", { nombre: e.empresa, ruta: `/talleres/directorio/${e.slug}`, texto: `${e.empresa} ${e.servicios}` })
  return [...g.entries()]
    .filter(([, xs]) => xs.length >= min)
    .sort((a, b) => Number(b[0] === d.ciudad.nombre) - Number(a[0] === d.ciudad.nombre) || b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .slice(0, max)
    .map(([nombre, xs]) => ({
      nombre,
      total: xs.length,
      servicios: SERVICIOS_ESTADO.filter((s) => xs.some((x) => s.patron.test(x.texto))).map((s) => s.nombre),
      empresas: xs.slice(0, 6).map(({ nombre, ruta }) => ({ nombre, ruta })),
    }))
}

// Título a la medida cuando Search Console dice cómo se busca. {n} = talleres.
// 26 dic 2026, Jalisco: 187 apariciones y 0 clics en 14 días. Lo que está cerca de la
// primera página es «cnc guadalajara» (12.º) y «router cnc guadalajara» (15.º).
export const TITULOS_ESTADO: Record<string, string> = {
  jalisco: "CNC en Guadalajara: {n} talleres de maquinado, láser y router",
}

/** Estados que se indexan (para el mapa del sitio y los enlaces internos). */
export async function estadosIndexables(): Promise<{ ciudad: Ciudad; total: number }[]> {
  const datos = await Promise.all(CIUDADES.map((c) => datosEstado(c)))
  return datos.filter((d) => d.total >= MIN_EMPRESAS).map((d) => ({ ciudad: d.ciudad, total: d.total }))
}

/** Guarda el cálculo 1 hora, menos cuando no hay directorio: recién desplegado se
 *  guardaban vacíos los enlaces por estado y así se quedaban la hora completa. */
function guardarUnaHora<A extends unknown[], R>(calcular: (...a: A) => Promise<R>, clave: string[]): (...a: A) => Promise<R> {
  const guardado = unstable_cache(
    async (...a: A) => {
      if (!(await hayDirectorio())) throw new Error("Sin directorio: no se guarda")
      return calcular(...a)
    },
    clave,
    { revalidate: 3600, tags: ["directorio-talleres"] }
  )
  return (...a) => guardado(...a).catch(() => calcular(...a))
}

/** Para enlazar las páginas por estado (pestaña Talleres de /categories): nombre,
 *  ruta y número de empresas, guardado 1 hora. Calcularlo en cada visita leía y
 *  revisaba el directorio completo una vez por estado (≈0.5 s por visita). */
export const estadosParaEnlaces = guardarUnaHora(
  async () =>
    (await estadosIndexables())
      .map((x) => ({ nombre: x.ciudad.estado, ruta: rutaEstado(x.ciudad), total: x.total }))
      .sort((a, b) => b.total - a.total),
  ["estados-para-enlaces"]
)

// ── Páginas por servicio y estado: /mx/talleres/en/<estado>/<servicio> ──
// "Corte láser en Ciudad de México", "Router CNC en Jalisco"… Es lo que busca
// quien hoy pide en sitios de contactos pagados: aquí llega directo a una
// licitación de HETNA. Sólo cuentan los talleres de servicio (no los
// proveedores de máquinas ni los cursos) y se indexa con MIN_EMPRESAS o más.
export const PAGINAS_SERVICIO: Record<
  ClaveServicio,
  { slug: string; nombre: string; servicioSolicitud: string; cotizar: string | null; queHacen: string; enviar: string[]; busqueda?: string }
> = {
  laser: {
    slug: "corte-laser",
    nombre: "Corte láser",
    servicioSolicitud: "Corte láser",
    cotizar: "/cotizar/corte-laser",
    queHacen: "corte y grabado láser de MDF, acrílico, madera, cartón, piel y tela: letreros, cajas, invitaciones, llaveros, piezas para maquetas y regalos personalizados",
    enviar: ["Archivo DXF, SVG, AI o PDF vectorial (o una imagen y el taller te hace el archivo)", "Material y grosor (por ejemplo MDF 3 mm o acrílico 3 mm)", "Medidas de la pieza y cantidad", "Si lleva grabado y en qué cara"],
  },
  router: {
    slug: "router-cnc",
    nombre: "Router CNC",
    servicioSolicitud: "Corte CNC",
    cotizar: "/cotizar/router-cnc",
    queHacen: "corte y tallado con router CNC de MDF, triplay, madera sólida, acrílico y aluminio: muebles, puertas, celosías, letras 3D, moldes y piezas de carpintería",
    enviar: ["Archivo DXF, SVG o STL (o un dibujo con medidas)", "Material y grosor (por ejemplo MDF 18 mm o pino)", "Medidas, cantidad y si lleva tallado 3D", "Acabado: sólo corte, lijado, sellado o pintado"],
  },
  plasma: {
    slug: "corte-plasma",
    nombre: "Corte plasma",
    servicioSolicitud: "Corte plasma",
    cotizar: "/cotizar/corte-plasma",
    queHacen: "corte plasma CNC de lámina y placa de acero al carbón, inoxidable y aluminio: letreros de metal, bases, cartelas, piezas para estructuras y decoración",
    enviar: ["Archivo DXF a escala 1:1 en milímetros", "Material y calibre o grosor", "Medidas de la pieza y cantidad", "Si el taller pone la lámina o tú la llevas"],
  },
  maquinado: {
    slug: "maquinado-cnc",
    nombre: "Maquinado CNC",
    // Search Console, 28 dic 2026: «maquinados industriales en toluca» (65 apariciones, lugar 24 a 35),
    // «maquinados cnc en monterrey»… y la página sólo decía «Maquinado CNC»
    busqueda: "Maquinados industriales",
    servicioSolicitud: "Maquinado",
    cotizar: null,
    queHacen: "maquinado CNC en centro de maquinado, torno y fresadora: piezas de aluminio, acero, latón y plásticos de ingeniería, refacciones, prototipos y producción en serie",
    enviar: ["Plano con medidas y tolerancias (PDF) y, si tienes, el modelo STEP", "Material (por ejemplo aluminio 6061 o acero 1018)", "Cantidad y fecha en que lo necesitas", "Acabado o tratamiento (anodizado, pavonado, temple…)"],
  },
  impresion3d: {
    slug: "impresion-3d",
    nombre: "Impresión 3D",
    servicioSolicitud: "Impresión 3D",
    cotizar: "/cotizar/impresion-3d",
    queHacen: "impresión 3D en PLA, PETG, ABS, TPU y resina: prototipos, refacciones, piezas funcionales, maquetas, figuras y producción de piezas pequeñas en serie",
    enviar: ["Archivo STL, 3MF o STEP (o una foto con medidas y el taller lo modela)", "Material y color (por ejemplo PLA negro o PETG)", "Medidas, cantidad y para qué se va a usar la pieza", "Acabado: tal cual sale, lijado o pintado"],
  },
}

export const servicioPorSlug = (slug: string) =>
  SERVICIOS_ESTADO.find((s) => PAGINAS_SERVICIO[s.clave].slug === slug)
export const rutaServicioEstado = (c: Ciudad, clave: ClaveServicio) => `${rutaEstado(c)}/${PAGINAS_SERVICIO[clave].slug}`

export type DatosServicioEstado = {
  empresas: EmpresaDirectorio[]
  talleres: Taller[]
  total: number
  municipios: [string, number][]
}

/** Los talleres de un estado que hacen ese servicio (sin proveedores ni cursos). */
export function filtrarServicio(d: DatosEstado, clave: ClaveServicio): DatosServicioEstado {
  const s = SERVICIOS_ESTADO.find((x) => x.clave === clave)!
  const empresas = d.empresas.filter((e) => e.tipo === "taller" && s.patron.test(`${e.empresa} ${e.servicios}`))
  const talleres = d.talleres.filter((t) => s.patron.test(t.perfil.servicios.join(" ")))
  const conteo = new Map<string, number>()
  for (const e of empresas) if (e.ciudad && e.ciudad !== d.ciudad.estado) conteo.set(e.ciudad, (conteo.get(e.ciudad) ?? 0) + 1)
  for (const t of talleres) {
    const m = (t.perfil.ciudad || "").trim()
    if (m && m !== d.ciudad.estado) conteo.set(m, (conteo.get(m) ?? 0) + 1)
  }
  return { empresas, talleres, total: empresas.length + talleres.length, municipios: [...conteo.entries()].sort((a, b) => b[1] - a[1]) }
}

// Página nacional de cada servicio: la categoría de servicio de la tienda
// (/categories/<handle>, components/hetna/servicios/ServicioCategoria.tsx).
// Search Console (13 dic 2026): «taller de maquinado cnc» tenía 148 apariciones
// en posición ~55 repartidas entre 10 páginas de estado y ninguna nacional;
// /mx/categories/maquinado-cnc está indexada pero sin apariciones porque nada
// la ligaba con los estados. Router no tiene categoría propia (es alias de
// maquinado-cnc), por eso va sin página nacional.
export const CATEGORIA_NACIONAL: Record<ClaveServicio, string | null> = {
  laser: "corte-laser",
  router: null,
  plasma: "corte-plasma",
  maquinado: "maquinado-cnc",
  impresion3d: "impresion-3d",
}
export const servicioDeCategoria = (handle: string) =>
  SERVICIOS_ESTADO.find((s) => CATEGORIA_NACIONAL[s.clave] === handle)

/** Talleres de un servicio en cada estado (todos los que tienen al menos uno). */
export const servicioPorEstados = guardarUnaHora(
  async (clave: ClaveServicio) => {
    const datos = await Promise.all(CIUDADES.map((c) => datosEstado(c)))
    return datos
      .map((d) => ({ ciudad: d.ciudad, total: filtrarServicio(d, clave).total }))
      .filter((x) => x.total > 0)
      .sort((a, b) => b.total - a.total)
  },
  ["servicio-por-estados"]
)

/** Servicio × estado que se indexan (mapa del sitio y enlaces). */
export const serviciosEstadoIndexables = guardarUnaHora(
  async () => {
    const datos = await Promise.all(CIUDADES.map((c) => datosEstado(c)))
    return datos.flatMap((d) =>
      SERVICIOS_ESTADO.map((s) => ({ ciudad: d.ciudad, clave: s.clave, total: filtrarServicio(d, s.clave).total })).filter(
        (x) => x.total >= MIN_EMPRESAS
      )
    )
  },
  ["servicios-estado-indexables"]
)

/** Google corta el título hacia los 60 caracteres: el primero que quepa, sin
 *  la cola " | HETNA CNC" de la plantilla si no hay lugar (Search Console,
 *  dic 2026: Jalisco 139 vistas y 4 clics con el título cortado). */
export function tituloQueCabe(opciones: string[], max = 60): { absolute: string } {
  const t = opciones.find((o) => o.length <= max) ?? opciones[opciones.length - 1]
  return { absolute: t.length + " | HETNA".length <= max ? `${t} | HETNA` : t }
}

/** Título y descripción de /talleres/en/<estado>/<servicio>, con las palabras que la gente busca. Pura. */
export function metaServicioEstado(clave: ClaveServicio, c: Ciudad, total: number): { title: { absolute: string }; description: string } {
  const pag = PAGINAS_SERVICIO[clave]
  const talleres = `${total} ${total === 1 ? "taller" : "talleres"}`
  if (pag.busqueda)
    return {
      title: tituloQueCabe([`${pag.busqueda} en ${c.nombre}: ${talleres} CNC`, `${pag.busqueda} en ${c.nombre}: ${talleres}`, `${pag.busqueda} en ${c.nombre}`]),
      description: `${talleres} de ${pag.busqueda.toLowerCase()} en ${lugarSeo(c)}: torno, fresado CNC, refacciones y lotes. Sube tu plano y compara precio y entrega. Gratis.`,
    }
  return {
    title: tituloQueCabe([
      `${pag.nombre} en ${lugarSeo(c)}: ${talleres}, cotiza gratis`,
      `${pag.nombre} en ${c.nombre}: ${talleres}, cotiza gratis`,
      `${pag.nombre} en ${c.nombre}: ${talleres}`,
    ]),
    description: `Compara ${talleres} de ${pag.nombre.toLowerCase()} en ${lugarSeo(c)}. Sube tu diseño una vez y recibe propuestas con precio y tiempo de entrega. Gratis y sin pagar por contacto.`,
  }
}
