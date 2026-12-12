// Tipo de página desde la que alguien pide cotización, para el evento
// generate_lead (parámetro «pagina»). Así GA4 dice cuántas solicitudes trae el
// directorio, los perfiles, las páginas por estado o las herramientas de diseño.
// Valores cortos y fijos: GA4 los agrupa como dimensión personalizada.

const TALLERES_FIJAS = new Set(["directorio", "en", "fundadores", "mundo", "ranking", "sello", "unete"])

export function tipoPagina(pathname: string): string {
  // Sin el prefijo de país/idioma (/mx, /us…) ni la diagonal final
  const partes = String(pathname || "").split("?")[0].split("/").filter(Boolean)
  if (partes[0] && /^[a-z]{2}$/i.test(partes[0])) partes.shift()
  const [a, b, c, d] = partes
  if (!a) return "inicio"
  if (a === "talleres") {
    if (!b) return "talleres"
    if (b === "directorio") return c ? "perfil_directorio" : "directorio"
    if (b === "en") return d ? "estado_servicio" : c ? "estado" : "talleres"
    if (TALLERES_FIJAS.has(b)) return "talleres"
    return "perfil_taller"
  }
  if (a === "disenar" || a === "laboratorio-cam" || a === "calculadora-cnc" || a === "herramientas-cnc") return "herramienta"
  if (a === "cnc" || a === "aprendizaje-cnc") return "guia"
  if (a === "cotizar" || a === "cotizador") return "cotizar"
  if (a === "fabricacion" || a === "servicios") return "fabricacion"
  if (a === "artesanos") return "artesanos"
  if (a === "user") return "cuenta"
  return "otra"
}
