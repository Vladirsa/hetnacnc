// Catálogo de maquinaria CNC (documento "Catálogo de maquinaria CNC en HETNA", 29 nov 2026).
//
// Cada tipo de máquina tiene su ficha técnica con los MISMOS campos, para que todas las
// máquinas del mismo tipo se puedan filtrar y comparar lado a lado aunque sean de
// vendedores distintos (un router fabricado en Puebla contra uno importado).
//
// Dónde vive cada dato:
//   - Modelo (un producto de Medusa por modelo exacto): la ficha técnica va en
//     product.metadata.maquina = { categoria, ficha: { campo: valor }, etiquetas: [] }.
//     Las fotos son las imágenes del producto (mínimo 4, fondo blanco).
//   - Oferta de cada vendedor (oferta de Mercur sobre la variante del modelo): precio,
//     inventario y carrito nativos; lo demás en offer.metadata.maquina (ver CAMPOS_OFERTA).
//   Si varias empresas venden el mismo modelo, el modelo junta todas sus ofertas.
//
// Esta definición la usan la validación (no se publica si falta un obligatorio), los
// filtros, el comparador, el formulario del vendedor y las páginas. Cambiar un campo aquí
// lo cambia en todas partes.

export type TipoCampo = "texto" | "numero" | "opcion" | "multi" | "si_no"

export type Campo = {
  clave: string
  nombre: string
  tipo: TipoCampo
  unidad?: string
  opciones?: readonly string[]
  obligatorio?: boolean
  /** Se ofrece como filtro en la categoría (número = por rango; opción/multi/sí-no = por valor). */
  filtro?: boolean
  /** En el comparador, cuál gana: más (potencia, área) o menos (peso, consumo). */
  mejor?: "mayor" | "menor"
  ayuda?: string
}

export type Categoria = {
  slug: string
  nombre: string
  /** Nombre en singular para títulos ("Router CNC en Monterrey"). */
  singular: string
  descripcion: string
  /** Subtipos del árbol (escritorio, gran formato…): se eligen en el campo "subtipo". */
  subtipos: readonly string[]
  campos: readonly Campo[]
}

export const CONDICIONES = ["Nueva", "Seminueva", "Usada"] as const

/** Campos de todas las máquinas (los obligatorios bloquean la publicación). */
export const CAMPOS_COMUNES: readonly Campo[] = [
  { clave: "marca", nombre: "Marca", tipo: "texto", obligatorio: true, filtro: true },
  { clave: "modelo", nombre: "Modelo", tipo: "texto", obligatorio: true },
  { clave: "subtipo", nombre: "Tipo", tipo: "opcion", obligatorio: true, filtro: true },
  { clave: "condicion", nombre: "Condición", tipo: "opcion", opciones: CONDICIONES, obligatorio: true, filtro: true },
  { clave: "anio", nombre: "Año", tipo: "numero", ayuda: "Sólo usadas y seminuevas" },
  { clave: "horas_uso", nombre: "Horas de uso", tipo: "numero", unidad: "h", mejor: "menor", ayuda: "Sólo usadas y seminuevas" },
  { clave: "estado_uso", nombre: "Estado", tipo: "texto", ayuda: "Sólo usadas y seminuevas: qué tiene y qué le falta" },
  { clave: "voltaje", nombre: "Voltaje y fase", tipo: "opcion", opciones: ["110 V monofásica", "220 V monofásica", "220 V trifásica", "440 V trifásica"], obligatorio: true, filtro: true },
  { clave: "dimensiones", nombre: "Dimensiones (largo × ancho × alto)", tipo: "texto", unidad: "mm", obligatorio: true },
  { clave: "peso", nombre: "Peso", tipo: "numero", unidad: "kg", obligatorio: true, mejor: "menor" },
  { clave: "pais_origen", nombre: "País de origen", tipo: "opcion", opciones: ["México", "China", "Estados Unidos", "Taiwán", "Alemania", "Italia", "España", "Japón", "Corea", "Otro"], obligatorio: true, filtro: true },
  { clave: "video", nombre: "Video (YouTube)", tipo: "texto" },
  { clave: "manual_pdf", nombre: "Manual o ficha técnica en PDF (liga)", tipo: "texto" },
]

/** Datos de cada vendedor sobre el modelo (offer.metadata.maquina). El precio es el de la oferta. */
export const CAMPOS_OFERTA: readonly Campo[] = [
  { clave: "iva_incluido", nombre: "El precio incluye IVA", tipo: "si_no", obligatorio: true },
  { clave: "disponibilidad", nombre: "Disponibilidad", tipo: "opcion", opciones: ["En existencia", "Sobre pedido"], obligatorio: true, filtro: true },
  { clave: "dias_entrega", nombre: "Días de entrega", tipo: "numero", unidad: "días", obligatorio: true, mejor: "menor" },
  { clave: "ciudad_envio", nombre: "Ciudad desde donde se envía", tipo: "texto", obligatorio: true, filtro: true },
  // Máquinas grandes van por flete: con "Flete por cotizar" la ficha no muestra "Comprar",
  // sólo "Cotizar con este vendedor"
  { clave: "envio", nombre: "Envío", tipo: "opcion", opciones: ["Incluido en el precio", "Con costo, se calcula al pagar", "Flete por cotizar con el vendedor", "Recoger en sucursal"], filtro: true },
  { clave: "garantia_meses", nombre: "Garantía", tipo: "numero", unidad: "meses", obligatorio: true, filtro: true, mejor: "mayor" },
  { clave: "instalacion", nombre: "Instalación y capacitación", tipo: "opcion", opciones: ["Incluida", "Con costo", "No"], obligatorio: true, filtro: true },
  { clave: "financiamiento", nombre: "Financiamiento", tipo: "si_no", obligatorio: true, filtro: true },
]

const n = (clave: string, nombre: string, unidad: string, extra: Partial<Campo> = {}): Campo => ({ clave, nombre, tipo: "numero", unidad, ...extra })
const op = (clave: string, nombre: string, opciones: readonly string[], extra: Partial<Campo> = {}): Campo => ({ clave, nombre, tipo: "opcion", opciones, ...extra })
const mul = (clave: string, nombre: string, opciones: readonly string[], extra: Partial<Campo> = {}): Campo => ({ clave, nombre, tipo: "multi", opciones, ...extra })
const sn = (clave: string, nombre: string, extra: Partial<Campo> = {}): Campo => ({ clave, nombre, tipo: "si_no", ...extra })
const tx = (clave: string, nombre: string, extra: Partial<Campo> = {}): Campo => ({ clave, nombre, tipo: "texto", ...extra })

const AREA_X = (o = true) => n("area_x", "Área de trabajo: largo (X)", "mm", { obligatorio: o, filtro: true, mejor: "mayor" })
const AREA_Y = (o = true) => n("area_y", "Área de trabajo: ancho (Y)", "mm", { obligatorio: o, filtro: true, mejor: "mayor" })

export const CATEGORIAS: readonly Categoria[] = [
  {
    slug: "laser-co2", nombre: "Láser CO2", singular: "Láser CO2",
    descripcion: "Corte y grabado de MDF, acrílico, madera, piel y tela.",
    subtipos: ["Escritorio (hasta 60×40)", "Mediana (90×60, 130×90)", "Gran formato (150×100 o más)", "Mixta metal / no metal"],
    campos: [
      n("potencia_w", "Potencia del tubo", "W", { obligatorio: true, filtro: true, mejor: "mayor" }),
      AREA_X(), AREA_Y(),
      tx("tubo_marca", "Marca del tubo", { obligatorio: true }),
      n("tubo_vida_h", "Vida útil del tubo", "h", { mejor: "mayor" }),
      op("controlador", "Controlador", ["Ruida", "Trocen", "TopWisdom", "Leetro", "Otro"], { obligatorio: true, filtro: true }),
      mul("software", "Software compatible", ["LightBurn", "RDWorks", "LaserCAD", "CorelLaser", "Otro"], { filtro: true }),
      op("enfriamiento", "Enfriamiento", ["Chiller incluido", "Bomba de agua", "Sin enfriamiento incluido"], { obligatorio: true, filtro: true }),
      sn("autoenfoque", "Autoenfoque", { filtro: true }),
      sn("camara", "Cámara", { filtro: true }),
      sn("rotativo", "Rotativo incluido", { filtro: true }),
      mul("mesa", "Mesa", ["Panal", "Cuchillas", "Elevable"]),
      n("corte_mdf_mm", "Espesor máximo de corte en MDF", "mm", { obligatorio: true, mejor: "mayor" }),
      n("corte_acrilico_mm", "Espesor máximo de corte en acrílico", "mm", { mejor: "mayor" }),
    ],
  },
  {
    slug: "laser-fibra", nombre: "Láser de fibra", singular: "Láser de fibra",
    descripcion: "Marcado de metal y corte de lámina y tubo.",
    subtipos: ["Marcadora (grabado en metal)", "Corte de lámina", "Corte de tubo", "Limpieza láser"],
    campos: [
      n("potencia_w", "Potencia", "W", { obligatorio: true, filtro: true, mejor: "mayor", ayuda: "En watts (1 kW = 1000 W)" }),
      op("fuente", "Fuente láser", ["Raycus", "Max", "JPT", "IPG", "Otro"], { obligatorio: true, filtro: true }),
      AREA_X(), AREA_Y(),
      tx("cabezal", "Cabezal"),
      n("corte_acero_mm", "Espesor máximo en acero al carbón", "mm", { mejor: "mayor" }),
      n("corte_inox_mm", "Espesor máximo en inoxidable", "mm", { mejor: "mayor" }),
      n("corte_aluminio_mm", "Espesor máximo en aluminio", "mm", { mejor: "mayor" }),
      sn("mesa_intercambiable", "Mesa intercambiable", { filtro: true }),
      sn("corte_tubo", "Corta tubo", { filtro: true }),
    ],
  },
  {
    slug: "laser-diodo", nombre: "Láser de diodo", singular: "Láser de diodo",
    descripcion: "Grabadoras de escritorio y portátiles para empezar.",
    subtipos: ["Grabadora de escritorio", "Portátil"],
    campos: [
      n("potencia_w", "Potencia óptica real", "W", { obligatorio: true, filtro: true, mejor: "mayor", ayuda: "La óptica, no la eléctrica" }),
      AREA_X(), AREA_Y(),
      tx("modulo", "Tipo de módulo"),
      sn("asistencia_aire", "Asistencia de aire", { filtro: true }),
      mul("conexion", "Conexión", ["USB", "WiFi", "Bluetooth", "Tarjeta SD"], { filtro: true }),
      mul("materiales_corta", "Materiales que corta", ["MDF", "Madera", "Acrílico oscuro", "Piel", "Cartón", "Tela"], { obligatorio: true }),
    ],
  },
  {
    slug: "router-cnc", nombre: "Router CNC", singular: "Router CNC",
    descripcion: "Madera, MDF, acrílico, aluminio y piedra; de escritorio a industriales con ATC.",
    subtipos: ["Escritorio (3040, 6090)", "Mediano (1212, 1325)", "Industrial / nesting", "Con cambio automático (ATC)", "4 y 5 ejes", "Piedra"],
    campos: [
      AREA_X(), AREA_Y(),
      n("recorrido_z", "Recorrido en Z", "mm", { obligatorio: true, mejor: "mayor" }),
      n("husillo_kw", "Potencia del husillo", "kW", { obligatorio: true, filtro: true, mejor: "mayor" }),
      op("husillo_enfriamiento", "Enfriamiento del husillo", ["Aire", "Agua"], { obligatorio: true, filtro: true }),
      op("controlador", "Controlador", ["DSP Richauto", "Mach3", "Mach4", "NC Studio", "Syntec", "Weihong", "GRBL", "Otro"], { obligatorio: true, filtro: true }),
      op("motores", "Motores", ["Paso a paso", "Servo"], { obligatorio: true, filtro: true }),
      op("transmision", "Transmisión", ["Cremallera", "Husillo de bolas", "Banda"], { filtro: true }),
      op("mesa", "Mesa", ["Vacío", "Ranura T", "Vacío y ranura T"], { filtro: true }),
      n("herramientas_atc", "Herramientas en el ATC", "", { mejor: "mayor" }),
      op("ejes", "Ejes", ["3", "4", "5"], { obligatorio: true, filtro: true }),
    ],
  },
  {
    slug: "plasma-cnc", nombre: "Plasma CNC", singular: "Plasma CNC",
    descripcion: "Corte de lámina de acero, inoxidable y aluminio; mesa, portátil y tubo.",
    subtipos: ["Portátil", "Mesa (1530, 2040)", "Alta definición", "Con oxicorte", "Corte de tubo"],
    campos: [
      AREA_X(), AREA_Y(),
      tx("fuente_plasma", "Fuente de plasma (marca y modelo)", { obligatorio: true, ayuda: "Ej.: Hypertherm Powermax 45 XP" }),
      n("amperaje", "Amperaje", "A", { obligatorio: true, filtro: true, mejor: "mayor" }),
      n("corte_limpio_mm", "Espesor de corte limpio", "mm", { obligatorio: true, mejor: "mayor" }),
      n("corte_separacion_mm", "Espesor de separación", "mm", { mejor: "mayor" }),
      sn("thc", "Control de altura (THC)", { obligatorio: true, filtro: true }),
      sn("oxicorte", "Oxicorte", { filtro: true }),
      op("mesa", "Mesa", ["De agua", "Seca con extracción", "Seca"], { filtro: true }),
      tx("controlador", "Controlador"),
    ],
  },
  {
    slug: "impresoras-3d", nombre: "Impresoras 3D", singular: "Impresora 3D",
    descripcion: "Filamento, resina, multifunción e industriales.",
    subtipos: ["Filamento (FDM)", "Resina", "Multifunción (3D + láser)", "Industrial"],
    campos: [
      op("tecnologia", "Tecnología", ["FDM", "Resina (SLA/MSLA)", "SLS", "Otra"], { obligatorio: true, filtro: true }),
      n("volumen_x", "Volumen: largo", "mm", { obligatorio: true, mejor: "mayor" }),
      n("volumen_y", "Volumen: ancho", "mm", { obligatorio: true, mejor: "mayor" }),
      n("volumen_z", "Volumen: alto", "mm", { obligatorio: true, mejor: "mayor" }),
      n("velocidad", "Velocidad máxima", "mm/s", { mejor: "mayor" }),
      sn("multicolor", "Multicolor", { filtro: true }),
      sn("cama_caliente", "Cama caliente"),
      sn("camara_cerrada", "Cámara cerrada", { filtro: true }),
      mul("materiales", "Materiales compatibles", ["PLA", "PETG", "ABS", "TPU", "Nylon", "Resina estándar", "Resina ingenieril"], { obligatorio: true }),
    ],
  },
  {
    slug: "otras-maquinas", nombre: "Otras máquinas", singular: "Máquina",
    descripcion: "Waterjet, dobladoras, soldadoras láser, plotters de corte y tornos CNC.",
    subtipos: ["Waterjet", "Dobladora", "Soldadora láser", "Plotter de corte", "Torno CNC", "Centro de maquinado", "Otra"],
    campos: [AREA_X(false), AREA_Y(false), n("potencia_kw", "Potencia", "kW", { filtro: true, mejor: "mayor" }), tx("controlador", "Controlador")],
  },
  {
    slug: "refacciones", nombre: "Refacciones y consumibles", singular: "Refacción",
    descripcion: "Tubos láser, lentes, fresas, consumibles de plasma, husillos, controladores, filamento.",
    subtipos: ["Tubo láser", "Lentes y espejos", "Fresas y cortadores", "Consumibles de plasma", "Husillo", "Controlador", "Filamento y resina", "Otra"],
    campos: [
      tx("compatible", "Compatible con (marcas y modelos)", { obligatorio: true }),
      tx("especificacion", "Medida o especificación", { obligatorio: true }),
      op("original", "Original o genérico", ["Original", "Genérico"], { obligatorio: true, filtro: true }),
      n("piezas_paquete", "Piezas por paquete", "pz"),
    ],
  },
  {
    slug: "accesorios", nombre: "Accesorios", singular: "Accesorio",
    descripcion: "Chillers, extractores, rotativos, mesas de vacío, compresores y cámaras.",
    subtipos: ["Chiller", "Extractor", "Rotativo", "Mesa de vacío", "Compresor", "Cámara", "Otro"],
    campos: [tx("compatible", "Compatible con", { obligatorio: true }), tx("especificacion", "Especificación principal", { obligatorio: true })],
  },
  {
    slug: "software", nombre: "Software", singular: "Software",
    descripcion: "Diseño, CAM y control de máquina.",
    subtipos: ["Diseño", "CAM", "Control de máquina"],
    campos: [
      op("licencia", "Licencia", ["Perpetua", "Suscripción anual", "Suscripción mensual"], { obligatorio: true, filtro: true }),
      mul("sistemas", "Sistema operativo", ["Windows", "macOS", "Linux"], { obligatorio: true }),
      tx("compatible", "Máquinas o controladores compatibles"),
    ],
  },
]

/** Etiquetas de lista fija (máximo 8 por máquina). "Fabricado en México" sólo la pone HETNA al verificar. */
export const ETIQUETAS = {
  negocio: ["Publicidad y letreros", "Muebles y carpintería", "Regalos personalizados", "Joyería", "Herrería", "Metalmecánica", "Escuelas y talleres educativos", "Maquila"],
  materiales: ["MDF", "Madera", "Acrílico", "Piel", "Vidrio", "Acero", "Inoxidable", "Aluminio", "Piedra", "Tela"],
  nivel: ["Para empezar", "Pyme en crecimiento", "Industrial"],
  ventajas: ["Lista para trabajar", "Bajo consumo", "Portátil", "Silenciosa", "Soporte en México", "Refacciones en México"],
} as const
export const ETIQUETA_VERIFICADA = "Fabricado en México"
export const MAX_ETIQUETAS = 8
export const MIN_FOTOS = 4
export const MAX_COMPARAR = 4
const TODAS_ETIQUETAS = new Set<string>(Object.values(ETIQUETAS).flat())

export const categoriaPorSlug = (slug: string) => CATEGORIAS.find((c) => c.slug === slug)
/** Handle de la categoría de Medusa (con prefijo para no chocar con las de servicios: corte-laser…). */
export const handleCategoria = (slug: string) => `maquinas-${slug}`
export const HANDLE_RAIZ = "maquinas-cnc"
export const slugDeHandle = (handle?: string | null) =>
  handle && handle.startsWith("maquinas-") ? CATEGORIAS.find((c) => handleCategoria(c.slug) === handle)?.slug : undefined

/** Todos los campos del modelo para una categoría (comunes + propios), con los subtipos como opciones. */
export function camposDe(cat: Categoria): Campo[] {
  return [
    ...CAMPOS_COMUNES.map((c) => (c.clave === "subtipo" ? { ...c, opciones: cat.subtipos } : c)),
    ...cat.campos,
  ]
}

export type FichaMaquina = Record<string, string | number | boolean | string[] | null | undefined>
export type DatosMaquina = { categoria: string; ficha: FichaMaquina; etiquetas?: string[]; fabricado_mexico_verificado?: boolean }

const vacio = (v: unknown) => v === undefined || v === null || (typeof v === "string" && !v.trim()) || (Array.isArray(v) && v.length === 0)

/** Normaliza un valor según su campo (números con coma, "sí"/"no", listas separadas por coma). */
export function normalizarValor(c: Campo, v: unknown): FichaMaquina[string] {
  if (vacio(v)) return null
  switch (c.tipo) {
    case "numero": {
      const x = typeof v === "number" ? v : Number(String(v).replace(/[^\d.,-]/g, "").replace(",", "."))
      return Number.isFinite(x) ? x : null
    }
    case "si_no": {
      if (typeof v === "boolean") return v
      const s = String(v).trim().toLowerCase()
      return ["si", "sí", "true", "1", "yes", "x"].includes(s) ? true : ["no", "false", "0"].includes(s) ? false : null
    }
    case "multi":
      return (Array.isArray(v) ? v : String(v).split(/[,;|]/)).map((x) => String(x).trim()).filter(Boolean)
    default:
      return String(v).trim()
  }
}

/**
 * Revisa una ficha: devuelve la ficha limpia y los problemas (campos obligatorios que
 * faltan, opciones que no existen, demasiadas etiquetas, pocas fotos). Si hay problemas,
 * la máquina no se publica.
 */
export function validarMaquina(datos: { categoria: string; ficha: Record<string, unknown>; etiquetas?: unknown[]; fotos?: number }) {
  const problemas: string[] = []
  const cat = categoriaPorSlug(datos.categoria)
  if (!cat) return { ok: false, ficha: {} as FichaMaquina, etiquetas: [] as string[], problemas: [`Tipo de máquina desconocido: ${datos.categoria}`] }
  const ficha: FichaMaquina = {}
  for (const c of camposDe(cat)) {
    const v = normalizarValor(c, datos.ficha?.[c.clave])
    if (v !== null) {
      if (c.tipo === "opcion" && c.opciones && !c.opciones.includes(String(v))) {
        problemas.push(`${c.nombre}: «${v}» no es una opción válida (${c.opciones.join(", ")})`)
        continue
      }
      if (c.tipo === "multi" && c.opciones) {
        const malas = (v as string[]).filter((x) => !c.opciones!.includes(x))
        if (malas.length) problemas.push(`${c.nombre}: ${malas.join(", ")} no es opción válida`)
      }
      ficha[c.clave] = v
    } else if (c.obligatorio) {
      problemas.push(`Falta: ${c.nombre}`)
    }
  }
  const usada = ficha.condicion && ficha.condicion !== "Nueva"
  if (usada && ficha.anio == null) problemas.push("Falta: Año (las usadas y seminuevas lo llevan)")
  const etiquetas = [...new Set((datos.etiquetas || []).map((e) => String(e).trim()).filter(Boolean))]
  const invalidas = etiquetas.filter((e) => !TODAS_ETIQUETAS.has(e))
  if (invalidas.length) problemas.push(`Etiquetas que no están en la lista: ${invalidas.join(", ")}`)
  if (etiquetas.length > MAX_ETIQUETAS) problemas.push(`Máximo ${MAX_ETIQUETAS} etiquetas (tiene ${etiquetas.length})`)
  if (datos.fotos != null && datos.fotos < MIN_FOTOS) problemas.push(`Faltan fotos: mínimo ${MIN_FOTOS} con fondo blanco (tiene ${datos.fotos})`)
  return { ok: problemas.length === 0, ficha, etiquetas: etiquetas.filter((e) => TODAS_ETIQUETAS.has(e)), problemas }
}

/** Revisa los datos de la oferta de un vendedor. */
export function validarOferta(datos: Record<string, unknown>) {
  const problemas: string[] = []
  const oferta: FichaMaquina = {}
  for (const c of CAMPOS_OFERTA) {
    const v = normalizarValor(c, datos?.[c.clave])
    if (v === null) { if (c.obligatorio) problemas.push(`Falta: ${c.nombre}`); continue }
    if (c.tipo === "opcion" && c.opciones && !c.opciones.includes(String(v))) { problemas.push(`${c.nombre}: «${v}» no es una opción válida`); continue }
    oferta[c.clave] = v
  }
  return { ok: problemas.length === 0, oferta, problemas }
}

/** "1300 × 900 mm", "150 W", "Sí": cómo se muestra un valor en la ficha y el comparador. */
export function mostrarValor(c: Campo, v: FichaMaquina[string]): string {
  if (vacio(v)) return "—"
  if (c.tipo === "si_no") return v ? "Sí" : "No"
  if (Array.isArray(v)) return v.join(", ")
  if (c.tipo === "numero") {
    const num = Number(v)
    const txt = Number.isInteger(num) ? num.toLocaleString("es-MX") : num.toLocaleString("es-MX", { maximumFractionDigits: 2 })
    return c.unidad ? `${txt} ${c.unidad}` : txt
  }
  return String(v)
}

/** Área de trabajo "1300 × 900 mm" si la categoría la tiene. */
export function areaTexto(f: FichaMaquina): string | null {
  return f.area_x && f.area_y ? `${Number(f.area_x).toLocaleString("es-MX")} × ${Number(f.area_y).toLocaleString("es-MX")} mm` : null
}

/**
 * Máquinas parecidas para "Compara con máquinas parecidas": misma categoría y precio,
 * potencia y área dentro de ±20 % (lo que exista de esos tres datos). La de referencia no.
 */
export function parecidas<T extends { id: string; precio: number | null; ficha: FichaMaquina }>(ref: T, otras: T[], max = 4): T[] {
  const cerca = (a: unknown, b: unknown) => {
    const x = Number(a), y = Number(b)
    if (!Number.isFinite(x) || !Number.isFinite(y) || x <= 0 || y <= 0) return null
    return Math.abs(x - y) / Math.max(x, y) <= 0.2
  }
  const area = (f: FichaMaquina) => (f.area_x && f.area_y ? Number(f.area_x) * Number(f.area_y) : null)
  const potencia = (f: FichaMaquina) => f.potencia_w ?? f.husillo_kw ?? f.amperaje ?? f.potencia_kw ?? null
  return otras
    .filter((o) => o.id !== ref.id)
    .map((o) => {
      const pruebas = [cerca(o.precio, ref.precio), cerca(potencia(o.ficha), potencia(ref.ficha)), cerca(area(o.ficha), area(ref.ficha))].filter((x) => x !== null)
      return { o, pasa: pruebas.length > 0 && pruebas.every(Boolean), dif: Math.abs(Number(o.precio || 0) - Number(ref.precio || 0)) }
    })
    .filter((x) => x.pasa)
    .sort((a, b) => a.dif - b.dif)
    .slice(0, max)
    .map((x) => x.o)
}

export const FLETE_POR_COTIZAR = "Flete por cotizar con el vendedor"
