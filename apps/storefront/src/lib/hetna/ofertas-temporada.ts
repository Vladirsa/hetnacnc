// Anuncios de temporada por país (pedido de Vlado, 30 nov 2026): Año Nuevo,
// Reyes, San Valentín, Día de las Madres… cada país con SUS fechas. En la
// temporada, la ventana emergente de la tienda, el inicio y los productos es la
// de esa fecha (components/hetna/OfertasEmergentes).
//
// Sin descuentos inventados: invita a ver los regalos y piezas de la fecha y
// lleva a la búsqueda de la tienda de su país con la palabra de la fecha.
// Pruebas: en apps/storefront, `npx tsx --tsconfig tsconfig.json --test src/lib/hetna/ofertas-temporada.test.ts`

export type Temporada = {
  clave: string
  titulo: string
  texto: string
  busqueda: string
  /** Mes (1-12) y día; o la n-ésima vez de un día de la semana (0 = domingo; n = -1 es el último). */
  fecha: { mes: number; dia: number } | { mes: number; semana: number; n: number }
  anticipacion: number
}

const fija = (mes: number, dia: number) => ({ mes, dia })
const nDomingo = (mes: number, n: number) => ({ mes, semana: 0, n })

const NAVIDAD: Temporada = { clave: "navidad", titulo: "Regalos de Navidad", texto: "Adornos, regalos personalizados y piezas hechas en CNC para esta Navidad.", busqueda: "navidad", fecha: fija(12, 24), anticipacion: 24 }
const ANIO_NUEVO: Temporada = { clave: "anio_nuevo", titulo: "Empieza el año con tu proyecto", texto: "Letreros, regalos y piezas a la medida para arrancar el año. Cotiza gratis con talleres de tu zona.", busqueda: "letrero", fecha: fija(12, 31), anticipacion: 6 }
const SAN_VALENTIN: Temporada = { clave: "san_valentin", titulo: "Regala algo único", texto: "Regalos personalizados con nombre, corte láser y grabado para el 14 de febrero.", busqueda: "personalizado", fecha: fija(2, 14), anticipacion: 14 }
const REYES: Temporada = { clave: "reyes", titulo: "Regalos de Reyes", texto: "Juguetes de madera, regalos con nombre y detalles hechos en CNC para el Día de Reyes.", busqueda: "juguete", fecha: fija(1, 6), anticipacion: 5 }

/** Calendario de cada país (código de la tienda: mx, us, es, co, ar, cl, pe…). */
export const CALENDARIO: Record<string, Temporada[]> = {
  mx: [
    ANIO_NUEVO, REYES, SAN_VALENTIN,
    { clave: "dia_nino", titulo: "Día del Niño", texto: "Juguetes de madera, rompecabezas y regalos con nombre para el 30 de abril.", busqueda: "juguete", fecha: fija(4, 30), anticipacion: 14 },
    { clave: "dia_madre", titulo: "Para mamá este 10 de mayo", texto: "Regalos personalizados, portarretratos y detalles grabados hechos en CNC.", busqueda: "personalizado", fecha: fija(5, 10), anticipacion: 21 },
    { clave: "dia_maestro", titulo: "Gracias, maestro", texto: "Detalles grabados y personalizados para el 15 de mayo.", busqueda: "grabado", fecha: fija(5, 15), anticipacion: 4 },
    { clave: "dia_padre", titulo: "Para papá", texto: "Llaveros, organizadores, letreros y regalos grabados para el Día del Padre.", busqueda: "llavero", fecha: nDomingo(6, 3), anticipacion: 20 },
    { clave: "patrio", titulo: "¡Viva México!", texto: "Decoración y piezas para celebrar las fiestas patrias.", busqueda: "mexico", fecha: fija(9, 16), anticipacion: 15 },
    { clave: "muertos", titulo: "Día de Muertos", texto: "Piezas para tu altar, calaveras y decoración cortada en CNC.", busqueda: "muertos", fecha: fija(11, 2), anticipacion: 21 },
    NAVIDAD,
  ],
  us: [
    { ...ANIO_NUEVO, titulo: "Start the year with your project" },
    SAN_VALENTIN,
    { clave: "dia_madre", titulo: "Para mamá", texto: "Regalos personalizados y detalles grabados para el Día de las Madres.", busqueda: "personalizado", fecha: nDomingo(5, 2), anticipacion: 21 },
    { clave: "dia_padre", titulo: "Para papá", texto: "Llaveros, organizadores, letreros y regalos grabados para el Día del Padre.", busqueda: "llavero", fecha: nDomingo(6, 3), anticipacion: 20 },
    { clave: "independencia_us", titulo: "4 de julio", texto: "Letreros y decoración cortada en CNC para el 4 de julio.", busqueda: "letrero", fecha: fija(7, 4), anticipacion: 14 },
    { clave: "halloween", titulo: "Halloween", texto: "Decoración de Halloween cortada en láser y router.", busqueda: "halloween", fecha: fija(10, 31), anticipacion: 21 },
    NAVIDAD,
  ],
  es: [
    ANIO_NUEVO, REYES, SAN_VALENTIN,
    { clave: "dia_madre", titulo: "Para mamá", texto: "Regalos personalizados y detalles grabados para el Día de la Madre.", busqueda: "personalizado", fecha: nDomingo(5, 1), anticipacion: 21 },
    { clave: "dia_padre", titulo: "Para papá", texto: "Regalos grabados y personalizados para el Día del Padre (19 de marzo).", busqueda: "llavero", fecha: fija(3, 19), anticipacion: 20 },
    NAVIDAD,
  ],
  co: [
    ANIO_NUEVO, REYES,
    { clave: "dia_madre", titulo: "Para mamá", texto: "Regalos personalizados y detalles grabados para el Día de la Madre.", busqueda: "personalizado", fecha: nDomingo(5, 2), anticipacion: 21 },
    { clave: "dia_padre", titulo: "Para papá", texto: "Regalos grabados y personalizados para el Día del Padre.", busqueda: "llavero", fecha: nDomingo(6, 3), anticipacion: 20 },
    { clave: "amor_amistad_co", titulo: "Amor y Amistad", texto: "Regalos personalizados con nombre para Amor y Amistad.", busqueda: "personalizado", fecha: { mes: 9, semana: 6, n: 3 }, anticipacion: 14 },
    NAVIDAD,
  ],
  ar: [
    ANIO_NUEVO, REYES, SAN_VALENTIN,
    { clave: "dia_padre", titulo: "Para papá", texto: "Regalos grabados y personalizados para el Día del Padre.", busqueda: "llavero", fecha: nDomingo(6, 3), anticipacion: 20 },
    { clave: "dia_madre", titulo: "Para mamá", texto: "Regalos personalizados y detalles grabados para el Día de la Madre.", busqueda: "personalizado", fecha: nDomingo(10, 3), anticipacion: 21 },
    NAVIDAD,
  ],
  cl: [
    ANIO_NUEVO, SAN_VALENTIN,
    { clave: "dia_madre", titulo: "Para mamá", texto: "Regalos personalizados y detalles grabados para el Día de la Madre.", busqueda: "personalizado", fecha: nDomingo(5, 2), anticipacion: 21 },
    { clave: "dia_padre", titulo: "Para papá", texto: "Regalos grabados y personalizados para el Día del Padre.", busqueda: "llavero", fecha: nDomingo(6, 3), anticipacion: 20 },
    { clave: "fiestas_patrias_cl", titulo: "Fiestas Patrias", texto: "Decoración y piezas para celebrar el 18.", busqueda: "chile", fecha: fija(9, 18), anticipacion: 15 },
    NAVIDAD,
  ],
  pe: [
    ANIO_NUEVO, SAN_VALENTIN,
    { clave: "dia_madre", titulo: "Para mamá", texto: "Regalos personalizados y detalles grabados para el Día de la Madre.", busqueda: "personalizado", fecha: nDomingo(5, 2), anticipacion: 21 },
    { clave: "dia_padre", titulo: "Para papá", texto: "Regalos grabados y personalizados para el Día del Padre.", busqueda: "llavero", fecha: nDomingo(6, 3), anticipacion: 20 },
    { clave: "fiestas_patrias_pe", titulo: "Fiestas Patrias", texto: "Decoración y piezas para celebrar el 28 de julio.", busqueda: "peru", fecha: fija(7, 28), anticipacion: 15 },
    NAVIDAD,
  ],
}
/** Países sin calendario propio: las fechas que se celebran en casi toda Latinoamérica. */
export const GENERAL: Temporada[] = [ANIO_NUEVO, REYES, SAN_VALENTIN, NAVIDAD]

/** Fecha (año, mes, día) de una temporada en un año. */
export function diaDe(t: Temporada, anio: number): Date {
  const f = t.fecha
  if ("dia" in f) return new Date(Date.UTC(anio, f.mes - 1, f.dia))
  if (f.n > 0) {
    const primero = new Date(Date.UTC(anio, f.mes - 1, 1))
    const desfase = (f.semana - primero.getUTCDay() + 7) % 7
    return new Date(Date.UTC(anio, f.mes - 1, 1 + desfase + (f.n - 1) * 7))
  }
  const ultimo = new Date(Date.UTC(anio, f.mes, 0))
  return new Date(Date.UTC(anio, f.mes - 1, ultimo.getUTCDate() - ((ultimo.getUTCDay() - f.semana + 7) % 7)))
}

/** La temporada que está corriendo hoy en ese país (la fecha más próxima), o null. */
export function temporadaActiva(pais: string, hoy = new Date()): Temporada | null {
  const lista = CALENDARIO[pais] || GENERAL
  // "Hoy" en día calendario (sin hora); en UTC para que dé igual la zona del navegador
  const d = Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())
  let mejor: { t: Temporada; faltan: number } | null = null
  for (const t of lista) {
    for (const anio of [hoy.getFullYear(), hoy.getFullYear() + 1]) {
      const faltan = Math.round((diaDe(t, anio).getTime() - d) / 864e5)
      if (faltan >= 0 && faltan <= t.anticipacion && (!mejor || faltan < mejor.faltan)) mejor = { t, faltan }
    }
  }
  return mejor?.t || null
}
