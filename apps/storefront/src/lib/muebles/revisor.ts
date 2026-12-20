// Revisor del diseño (Un mueble): junta en una sola lista lo que conviene mirar
// antes de cortar, cada punto con su botón «Aplicar» o «Revisar».
//
// Qué revisa:
//   1. Errores y advertencias que ya da el generador (repisa movida, etc.).
//   2. Piezas que no caben en la hoja elegida (y si cabrían en otra hoja).
//   3. Repisas largas que se pandean: más de 800 mm con tablero de 16 mm o menos.
//   4. Si bajando unos milímetros el ancho, el alto o el fondo el mueble cabe en
//      una hoja menos (esta es lenta: se calcula aparte, sin trabar la pantalla).
//
// Todo es una sugerencia: nada se cambia hasta que el usuario toca «Aplicar».
import { HOJAS_TABLERO } from "@/lib/generador/acomodoHojas"
import { type MuebleCompleto, materialDe } from "@/lib/generador/componentes"
import { medidasPieza } from "@/lib/generador/planosTaller"

import { type AcomodoMueble, type EstadoMueble, acomodarMueble, armar, divisionesDe, maxDivisiones, plantillaDe } from "./estudio"

export type Nivel = "urgente" | "atencion" | "info"
export type Accion = { tipo: "estado"; cambio: Partial<EstadoMueble>; etiqueta: string } | { tipo: "hoja"; id: string }
export type Sugerencia = {
  id: string
  nivel: Nivel
  /** frase corta fija (se traduce tal cual) */
  titulo: string
  /** oración con las cifras (se traduce con las reglas de i18n/en-revisor.ts) */
  detalle: string
  aplicar?: { texto: string; accion: Accion }
  revisar?: { pieza?: number; espacio: "diseno" | "despiece" | "hojas" }
}

export type HojaElegida = { id: string; largo: number; ancho: number }
export type EntradaRevisor = {
  estado: EstadoMueble
  mueble: MuebleCompleto
  avisos: string[]
  acomodo: AcomodoMueble | null
  hoja: HojaElegida
  conVeta: boolean
}

/** Repisa más larga que esto, con tablero delgado, se pandea con peso. */
export const LARGO_REPISA_MAX_MM = 800
/** «Delgado»: 16 mm o menos (con tolerancia: el tablero real mide 15.2, 16.0…). */
export const GROSOR_DELGADO_MM = 16.5
/** Lo más que se prueba bajar una medida para ahorrar una hoja. */
export const AHORRO_MAX_MM = 30
export const AHORRO_PASO_MM = 2

const SEPARACION = 8.35
const MARGEN = 10
const opcionesHoja = (h: { largo: number; ancho: number }, conVeta: boolean) => ({ largo: h.largo, ancho: h.ancho, separacion: SEPARACION, margen: MARGEN, conVeta, etiquetas: false })
const r1 = (n: number) => Math.round(n * 10) / 10
const ORDEN: Record<Nivel, number> = { urgente: 0, atencion: 1, info: 2 }

/** Los avisos del generador que piden hacer algo (no los de «se compra aparte»). */
const AVISO_PIDE_ACCION = /movi|quit|no cabe|pegad|desplome|desnivel|demasiad|muy /i

function listaNombres(nombres: string[]): string {
  const unicos = [...new Set(nombres)]
  const ver = unicos.slice(0, 3)
  const resto = unicos.length - ver.length
  const base = ver.length > 1 ? `${ver.slice(0, -1).join(", ")} y ${ver[ver.length - 1]}` : ver[0] || ""
  return resto > 0 ? `${base} y ${resto} más` : base
}

/** Revisiones rápidas (se calculan en el momento). */
export function revisarRapido(e: EntradaRevisor): Sugerencia[] {
  const s: Sugerencia[] = []

  // 1. errores del generador
  e.mueble.errores.forEach((x, i) => s.push({ id: `error-${i}`, nivel: "urgente", titulo: "Hay un problema en el diseño", detalle: x }))

  // 2. piezas que no caben en la hoja elegida
  const noCaben = e.acomodo?.noCaben || []
  if (noCaben.length) {
    const unicas = [...new Set(noCaben)]
    const area = (h: { largo: number; ancho: number }) => h.largo * h.ancho
    const otra = HOJAS_TABLERO.filter((h) => h.id !== e.hoja.id && area(h) > area(e.hoja))
      .sort((a, b) => area(a) - area(b))
      .find((h) => acomodarMueble(e.mueble, opcionesHoja(h, e.conVeta)).noCaben.length === 0)
    const una = unicas.length === 1
    const quienes = listaNombres(unicas)
    s.push({
      id: "no-caben",
      nivel: "urgente",
      titulo: una ? "Una pieza no cabe en la hoja" : "Piezas que no caben en la hoja",
      detalle: `${una ? "No cabe" : "No caben"} en la hoja elegida: ${quienes}. ${otra ? `Con la hoja ${otra.nombre} sí cabe.` : "Ninguna hoja de la lista la acepta: divide la pieza o usa tablero más grande."}`,
      aplicar: otra ? { texto: "Usar esa hoja", accion: { tipo: "hoja", id: otra.id } } : undefined,
      revisar: { espacio: "hojas" },
    })
  }

  // 3. repisas largas con tablero delgado
  const largas = e.mueble.piezas
    .map((p, i) => ({ p, i, largo: medidasPieza(p).largo }))
    .filter((x) => x.p.rol === "repisa" && x.largo > LARGO_REPISA_MAX_MM && x.p.grosor <= GROSOR_DELGADO_MM + 1 && e.estado.grosor < 18)
  if (largas.length) {
    const max = Math.round(Math.max(...largas.map((x) => x.largo)))
    const g = r1(largas[0].p.grosor)
    const puede18 = e.estado.grosor < 18 && materialDe(e.estado.material).grosores.includes(18)
    // una división más acorta las repisas a menos de la mitad
    const masDivisiones = divisionesDe(e.estado) < maxDivisiones(e.estado) ? divisionesDe(e.estado) + 1 : 0
    const una = largas.length === 1
    s.push({
      id: "pandeo",
      nivel: "atencion",
      titulo: una ? "Una repisa larga se puede pandear" : "Repisas largas se pueden pandear",
      detalle: una
        ? `Una repisa mide ${max} mm de largo y el tablero es de ${g} mm: con peso se dobla. Usa tablero de 18 mm o ponle una división en medio.`
        : `${largas.length} repisas miden más de ${LARGO_REPISA_MAX_MM} mm (la más larga, ${max} mm) y el tablero es de ${g} mm: con peso se doblan. Usa tablero de 18 mm o ponles una división en medio.`,
      // primero la división (una pieza más); si el mueble no las admite, el tablero más grueso
      aplicar: masDivisiones
        ? { texto: "Poner una división", accion: { tipo: "estado", cambio: { divisiones: masDivisiones }, etiqueta: `Divisiones ${masDivisiones}` } }
        : puede18
          ? { texto: "Usar tablero de 18 mm", accion: { tipo: "estado", cambio: { grosor: 18, grosorReal: undefined }, etiqueta: "Grosor 18" } }
          : undefined,
      revisar: { pieza: largas[0].i, espacio: "diseno" },
    })
  }

  // 4. avisos del generador
  e.avisos.forEach((a, i) => s.push({ id: `aviso-${i}`, nivel: AVISO_PIDE_ACCION.test(a) ? "atencion" : "info", titulo: "Nota del diseño", detalle: a }))

  return s.sort((a, b) => ORDEN[a.nivel] - ORDEN[b.nivel])
}

type MedidaAjustable = "ancho" | "alto" | "fondo"
const MEDIDAS: MedidaAjustable[] = ["ancho", "alto", "fondo"]
const ARTICULO: Record<MedidaAjustable, string> = { ancho: "el ancho", alto: "el alto", fondo: "el fondo" }
const ETIQUETA: Record<MedidaAjustable, string> = { ancho: "Ancho", alto: "Alto", fondo: "Fondo" }

export type AyudaBusqueda = {
  /** deja respirar a la pantalla entre una prueba y otra */
  cede?: () => Promise<void>
  /** true si el diseño ya cambió y ya no vale seguir */
  cancelado?: () => boolean
}

/**
 * Prueba bajar el ancho, el alto o el fondo de 2 en 2 mm (hasta 30) y devuelve la
 * bajada más chica con la que el mueble cabe en menos hojas. null si no hay.
 */
export async function buscarAhorroHoja(e: Pick<EntradaRevisor, "estado" | "hoja" | "conVeta"> & { hojasActuales: number }, ayuda: AyudaBusqueda = {}): Promise<Sugerencia | null> {
  const limites = plantillaDe(e.estado.plantilla).limites
  const opciones = opcionesHoja(e.hoja, e.conVeta)
  let mejor: { medida: MedidaAjustable; baja: number; nuevo: number; hojas: number } | null = null

  for (const medida of MEDIDAS) {
    const lim = limites[medida]
    if (!lim) continue
    for (let baja = AHORRO_PASO_MM; baja <= AHORRO_MAX_MM; baja += AHORRO_PASO_MM) {
      if (mejor && baja >= mejor.baja) break // ya hay una bajada igual o menor
      const nuevo = e.estado[medida] - baja
      if (nuevo < lim.min) break
      // si al bajar ya no cabe una división, ese «ahorro» sería quitarle una sección al mueble
      if (divisionesDe({ ...e.estado, [medida]: nuevo }) !== divisionesDe(e.estado)) break
      if (ayuda.cancelado?.()) return null
      const { mueble } = armar({ ...e.estado, [medida]: nuevo })
      if (mueble.errores.length || !mueble.piezas.length) break
      const a = acomodarMueble(mueble, opciones)
      if (!a.noCaben.length && a.hojas.length < e.hojasActuales) {
        mejor = { medida, baja, nuevo, hojas: a.hojas.length }
        break
      }
      await ayuda.cede?.()
    }
  }
  if (!mejor) return null

  const ahorra = e.hojasActuales - mejor.hojas
  const hojasTxt = (n: number) => `${n} ${n === 1 ? "hoja" : "hojas"}`
  return {
    id: "ahorro-hoja",
    nivel: "info",
    titulo: ahorra === 1 ? "Puedes ahorrar una hoja" : `Puedes ahorrar ${ahorra} hojas`,
    detalle: `Si bajas ${mejor.baja} mm ${ARTICULO[mejor.medida]} (de ${Math.round(e.estado[mejor.medida])} a ${Math.round(mejor.nuevo)} mm) el mueble cabe en ${hojasTxt(mejor.hojas)} en vez de ${hojasTxt(e.hojasActuales)}.`,
    aplicar: { texto: `Bajar ${mejor.baja} mm`, accion: { tipo: "estado", cambio: { [mejor.medida]: mejor.nuevo }, etiqueta: `${ETIQUETA[mejor.medida]} ${Math.round(mejor.nuevo)}` } },
    revisar: { espacio: "hojas" },
  }
}
