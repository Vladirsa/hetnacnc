// Revisor del diseño (Un mueble): junta en una sola lista lo que conviene mirar
// antes de cortar, cada punto con su botón «Aplicar» o «Revisar».
//
// Qué revisa:
//   1. Errores y advertencias que ya da el generador (repisa movida, etc.).
//   2. Piezas que no caben en la hoja elegida (y si cabrían en otra hoja).
//   3. Repisas largas que se pandean: más de 800 mm con tablero de 16 mm o menos, o de 1000 mm con el de 18.
//   4. Si bajando unos milímetros el ancho, el alto o el fondo el mueble cabe en
//      una hoja menos (esta es lenta: se calcula aparte, sin trabar la pantalla).
//
// Todo es una sugerencia: nada se cambia hasta que el usuario toca «Aplicar».
import { seVoltea } from "@/lib/generador/caraArriba"
import { HOJAS_TABLERO } from "@/lib/generador/acomodoHojas"
import { type MuebleCompleto, materialDe } from "@/lib/generador/componentes"
import { HOJAS_DE_TABLERO, baseDeGrupo, claveGrupo } from "@/lib/generador/presupuestoMueble"
import { medidasPieza } from "@/lib/generador/planosTaller"

import { type AcomodoMueble, type EstadoMueble, type OpcionesAcomodo, acomodarMueble, armar, divisionesDe, maxDivisiones, plantillaDe } from "./estudio"

export type Nivel = "urgente" | "atencion" | "info"
export type Accion = { tipo: "estado"; cambio: Partial<EstadoMueble>; etiqueta: string } | { tipo: "hoja"; id: string; /** con la hoja de cada tablero: a cuáles se les cambia la hoja de compra (como los conoce Mis materiales) */ bases?: string[] }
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
  /** cada tablero en su hoja de compra; si no viene, todos en `hoja` */
  hojaDe?: OpcionesAcomodo["hojaDe"]
}

/** Repisa entera sobre divisiones entrelazadas: lo que cuenta es el tramo más largo entre apoyos, no la pieza. */
function tramoSinApoyo(e: EntradaRevisor, p: EntradaRevisor["mueble"]["piezas"][number]): number | null {
  if (e.estado.peine === undefined || !ES_REPISA.test(p.nombre)) return null
  const us = p.contorno.map((q) => q[0]), u0 = Math.min(...us), u1 = Math.max(...us)
  const apoyos = e.mueble.piezas.filter((x) => /^División \d+$/.test(x.nombre)).map((x) => [x.desfase, x.desfase + x.grosor]).sort((a, b) => a[0] - b[0])
  const cortes = [u0, ...apoyos.flat(), u1]
  let max = 0
  for (let k = 0; k < cortes.length; k += 2) max = Math.max(max, cortes[k + 1] - cortes[k])
  return max
}

/** Repisa más larga que esto, con tablero delgado, se pandea con peso. */
export const LARGO_REPISA_MAX_MM = 800
/** Y con tablero de 18 mm, más de esto: con 50 kg por m², 1 m baja unos 5 mm (el límite, largo/200) y 1.16 m, unos 9. */
export const LARGO_REPISA_MAX_18_MM = 1000
/** «Delgado»: 16 mm o menos (con tolerancia: el tablero real mide 15.2, 16.0…). */
export const GROSOR_DELGADO_MM = 16.5
/** Reglas de carpintería que revisa el Revisor (mm). */
export const REGLAS_REVISOR = {
  /** la bisagra de cazoleta de 35 mm pide este fondo para asentar; con menos, la puerta queda botada */
  cazoletaMin: 12,
  /** una puerta más ancha que esto se cuelga con el tiempo: mejor dos hojas */
  puertaAnchaMax: 600,
  /** una puerta más alta que esto, en tablero delgado, se tuerce */
  puertaAltaMax: 2000,
  /** mueble alto y poco profundo: de esta altura en adelante… */
  volcarAltoMin: 1200,
  /** …y más de estas veces más alto que profundo, hay que fijarlo a la pared */
  volcarEsbeltez: 4,
}

/** Lo más que se prueba bajar una medida para ahorrar una hoja. */
export const AHORRO_MAX_MM = 30
export const AHORRO_PASO_MM = 2

const SEPARACION = 8.35
const MARGEN = 10
const opcionesHoja = (h: { largo: number; ancho: number }, conVeta: boolean, separacion = SEPARACION) => ({ largo: h.largo, ancho: h.ancho, separacion, margen: MARGEN, conVeta, etiquetas: false })
const r1 = (n: number) => Math.round(n * 10) / 10
/** En mostradores, góndolas y exhibidores las repisas van como estructura: se reconocen por el nombre. */
const ES_REPISA = /^(Repisa|Entrepaño)\b/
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
    // con la hoja de cada tablero, sólo se les busca hoja más grande a los tableros donde algo no cabe
    const apretados = e.hojaDe ? (e.acomodo?.grupos || []).filter((g) => g.noCaben.length) : []
    const deCadaUno = e.hojaDe
    const otra = deCadaUno
      ? HOJAS_DE_TABLERO.filter((h) => apretados.some((g) => area(h) > area(g)))
          .sort((a, b) => area(a) - area(b))
          .find((h) => {
            const cambia = new Set(apretados.filter((g) => area(h) > area(g)).map((g) => g.clave))
            const a = acomodarMueble(e.mueble, { ...opcionesHoja(e.hoja, e.conVeta), hojaDe: (material, grosor) => (cambia.has(claveGrupo(material, grosor)) ? h : deCadaUno(material, grosor)) })
            return a.noCaben.length === 0
          })
      : HOJAS_TABLERO.filter((h) => h.id !== e.hoja.id && area(h) > area(e.hoja))
          .sort((a, b) => area(a) - area(b))
          .find((h) => acomodarMueble(e.mueble, opcionesHoja(h, e.conVeta)).noCaben.length === 0)
    const bases = deCadaUno && otra ? [...new Set(apretados.filter((g) => area(otra) > area(g)).map((g) => baseDeGrupo(g.clave, e.estado.grosor)))] : undefined
    const una = unicas.length === 1
    const quienes = listaNombres(unicas)
    s.push({
      id: "no-caben",
      nivel: "urgente",
      titulo: una ? "Una pieza no cabe en la hoja" : "Piezas que no caben en la hoja",
      detalle: `${una ? "No cabe" : "No caben"} en la hoja elegida: ${quienes}. ${otra ? `Con la hoja ${otra.nombre} sí cabe.` : "Ninguna hoja de la lista la acepta: divide la pieza o usa tablero más grande."}`,
      aplicar: otra ? { texto: "Usar esa hoja", accion: { tipo: "hoja", id: otra.id, ...(bases ? { bases } : {}) } } : undefined,
      revisar: { espacio: "hojas" },
    })
  }

  // 3. repisas largas con tablero delgado
  const largas = e.mueble.piezas
    .map((p, i) => ({ p, i, largo: tramoSinApoyo(e, p) ?? medidasPieza(p).largo }))
    .filter((x) => (x.p.rol === "repisa" || ES_REPISA.test(x.p.nombre)) && x.largo > (e.estado.grosor < 18 ? LARGO_REPISA_MAX_MM : LARGO_REPISA_MAX_18_MM))
  if (largas.length) {
    const max = Math.round(Math.max(...largas.map((x) => x.largo)))
    const g = r1(largas[0].p.grosor)
    const puede18 = e.estado.grosor < 18 && materialDe(e.estado.material).grosores.includes(18)
    // una división más acorta las repisas a menos de la mitad
    const masDivisiones = divisionesDe(e.estado) < maxDivisiones(e.estado) ? divisionesDe(e.estado) + 1 : 0
    const una = largas.length === 1
    // con 18 mm ya no hay tablero más grueso que ofrecer: o se acorta, o se refuerza la orilla
    const remedio = e.estado.grosor < 18
      ? { una: "Usa tablero de 18 mm o ponle una división en medio.", varias: "Usa tablero de 18 mm o ponles una división en medio." }
      : masDivisiones
        ? { una: "Ponle una división en medio.", varias: "Ponles una división en medio." }
        : { una: "Ponle un listón de 40 mm bajo la orilla del frente o haz el mueble más angosto.", varias: "Ponles un listón de 40 mm bajo la orilla del frente o haz el mueble más angosto." }
    s.push({
      id: "pandeo",
      nivel: "atencion",
      titulo: una ? "Una repisa larga se puede pandear" : "Repisas largas se pueden pandear",
      detalle: una
        ? `Una repisa mide ${max} mm de largo y el tablero es de ${g} mm: con peso se dobla. ${remedio.una}`
        : `${largas.length} repisas miden más de ${e.estado.grosor < 18 ? LARGO_REPISA_MAX_MM : LARGO_REPISA_MAX_18_MM} mm (la más larga, ${max} mm) y el tablero es de ${g} mm: con peso se doblan. ${remedio.varias}`,
      // primero la división (una pieza más); si el mueble no las admite, el tablero más grueso
      aplicar: masDivisiones
        ? { texto: "Poner una división", accion: { tipo: "estado", cambio: { divisiones: masDivisiones }, etiqueta: `Divisiones ${masDivisiones}` } }
        : puede18
          ? { texto: "Usar tablero de 18 mm", accion: { tipo: "estado", cambio: { grosor: 18, grosorReal: undefined }, etiqueta: "Grosor 18" } }
          : undefined,
      revisar: { pieza: largas[0].i, espacio: "diseno" },
    })
  }

  // 4. puertas: cazoleta que no asienta, hoja muy ancha, hoja alta en tablero delgado
  const puertas = e.mueble.piezas.map((p, i) => ({ p, i, m: medidasPieza(p) })).filter((x) => x.p.rol === "puerta")
  const bajas = puertas.filter((x) => x.p.barrenos.some((b) => b.tipo === "cazoleta" && b.prof < REGLAS_REVISOR.cazoletaMin))
  if (bajas.length) {
    const prof = r1(Math.min(...bajas.flatMap((x) => x.p.barrenos.filter((b) => b.tipo === "cazoleta").map((b) => b.prof))))
    const puede = e.estado.grosor < 18 && materialDe(e.estado.material).grosores.includes(18)
    s.push({
      id: "cazoleta",
      nivel: "atencion",
      titulo: "La bisagra no va a asentar bien",
      detalle: `El tablero de la puerta mide ${r1(bajas[0].p.grosor)} mm y la cazoleta sólo puede bajar ${prof} mm (se dejan 3 mm para no traspasar). La bisagra de 35 mm pide 12.5 mm: la puerta quedaría botada. Usa tablero más grueso o bisagra de cazoleta baja.`,
      aplicar: puede ? { texto: "Usar tablero de 18 mm", accion: { tipo: "estado", cambio: { grosor: 18, grosorReal: undefined }, etiqueta: "Grosor 18" } } : undefined,
      revisar: { pieza: bajas[0].i, espacio: "diseno" },
    })
  }
  const anchas = puertas.filter((x) => x.m.ancho > REGLAS_REVISOR.puertaAnchaMax)
  if (anchas.length) {
    const dos = e.estado.frente === "puerta" && plantillaDe(e.estado.plantilla).frentes.includes("puertas")
    s.push({
      id: "puerta-ancha",
      nivel: "atencion",
      titulo: "La puerta es muy ancha",
      detalle: `La puerta mide ${Math.round(anchas[0].m.ancho)} mm de ancho. Arriba de ${REGLAS_REVISOR.puertaAnchaMax} mm el peso vence las bisagras y la puerta se cuelga con el tiempo${dos ? ": con dos puertas queda mejor." : "."}`,
      aplicar: dos ? { texto: "Usar dos puertas", accion: { tipo: "estado", cambio: { frente: "puertas" }, etiqueta: "Dos puertas" } } : undefined,
      revisar: { pieza: anchas[0].i, espacio: "diseno" },
    })
  }
  const altas = puertas.filter((x) => x.m.largo > REGLAS_REVISOR.puertaAltaMax && e.estado.grosor < 18)
  if (altas.length) {
    const puede = materialDe(e.estado.material).grosores.includes(18)
    s.push({
      id: "puerta-alta",
      nivel: "atencion",
      titulo: "Puerta alta en tablero delgado",
      detalle: `La puerta mide ${Math.round(altas[0].m.largo)} mm de alto en tablero de ${e.estado.grosor} mm: a esa altura se tuerce y deja de cerrar parejo. Usa tablero de 18 mm o ponle un enderezador.`,
      aplicar: puede ? { texto: "Usar tablero de 18 mm", accion: { tipo: "estado", cambio: { grosor: 18, grosorReal: undefined }, etiqueta: "Grosor 18" } } : undefined,
      revisar: { pieza: altas[0].i, espacio: "diseno" },
    })
  }

  // 5. mueble alto y poco profundo: se puede volcar
  const { alto, fondo } = e.mueble.medidas
  if (!plantillaDe(e.estado.plantilla).cocina && alto >= REGLAS_REVISOR.volcarAltoMin && fondo > 0 && alto / fondo > REGLAS_REVISOR.volcarEsbeltez)
    s.push({
      id: "volcar",
      nivel: "atencion",
      titulo: "Fíjalo a la pared",
      detalle: `Mide ${Math.round(alto)} mm de alto y sólo ${Math.round(fondo)} mm de fondo: cargado o con un niño colgándose se puede volcar. Atorníllalo a la pared con dos escuadras arriba, o dale una base más ancha.`,
    })

  // 6. piezas que sí hay que voltear en la máquina (trabajo por las dos caras)
  const volteadas = e.mueble.piezas.map((p, i) => ({ p, i })).filter((x) => seVoltea(x.p))
  if (volteadas.length) {
    const una = volteadas.length === 1
    s.push({
      id: "voltear",
      nivel: "info",
      titulo: una ? "Una pieza se maquina por las dos caras" : `${volteadas.length} piezas se maquinan por las dos caras`,
      detalle: `${listaNombres([...new Set(volteadas.map((x) => x.p.nombre))])}: ${una ? "lleva" : "llevan"} barrenos o ranuras por arriba y por abajo. Se ${una ? "corta, se voltea y se termina" : "cortan, se voltean y se terminan"}; en el archivo, lo de abajo va en las capas «ABAJO». Las demás piezas salen sin voltear.`,
      revisar: { pieza: volteadas[0].i, espacio: "diseno" },
    })
  }

  // 7. veta continua: frentes que se cortan juntos para que el dibujo de la madera siga de uno al otro
  const conVeta = e.acomodo?.vetaContinua || []
  if (conVeta.length) {
    const grupos = conVeta.map((g) => listaNombres(g.map((i) => e.mueble.piezas[i]?.nombre || "")))
    s.push({
      id: "veta-continua",
      nivel: "info",
      titulo: conVeta.length === 1 ? "La veta sigue de un frente al otro" : `La veta sigue de un frente al otro en ${conVeta.length} grupos`,
      detalle: `${grupos.join("; ")}: se cortan juntos en la hoja, en el orden en que van en el mueble. Al armar, respeta ese orden.`,
      revisar: { pieza: conVeta[0][0], espacio: "hojas" },
    })
  }

  // 8. avisos del generador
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
export async function buscarAhorroHoja(e: Pick<EntradaRevisor, "estado" | "hoja" | "conVeta" | "hojaDe"> & { hojasActuales: number; /** separación de corte del taller (si no, la de inicio) */ separacion?: number }, ayuda: AyudaBusqueda = {}): Promise<Sugerencia | null> {
  const limites = plantillaDe(e.estado.plantilla).limites
  const opciones = { ...opcionesHoja(e.hoja, e.conVeta, e.separacion), ...(e.hojaDe ? { hojaDe: e.hojaDe } : {}) }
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
