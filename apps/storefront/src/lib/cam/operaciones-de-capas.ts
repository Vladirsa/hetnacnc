// Las capas de un mueble de HETNA ya dicen qué es cada cosa: BARRENO_D8_P11_ARRIBA es un barreno
// de Ø8 a 11 mm, RANURA_P8_ARRIBA una ranura a 8 mm, «corte» el perfil. Aquí se vuelven las
// operaciones del CAM 2D, con su fresa, su profundidad y en el orden en que conviene cortar:
// primero barrenos y ranuras (la hoja sigue entera y firme) y al final los perfiles, con pestañas.
//
// Lo de la cara de ABAJO no se maquina en este programa (hay que voltear la pieza) y los barrenos
// de CANTO se hacen con taladro y guía.

/** Lo que se le pone a una operación del CAM 2D (los números van como texto, igual que en su panel). */
export type OpDeCapa = {
  tipo: "barrenado" | "cajeado" | "corte"
  capa: string
  diametro: string
  profundidad: string
  pestanas?: boolean
  numPestanas?: string
  largoPestana?: string
  altoPestana?: string
  /** piel de cebolla (mm) que se deja en las piezas chicas hasta la pasada final; sin dato = no se usa */
  piel?: string
}

/** Lámina que se deja en las piezas chicas de un mueble para que no se muevan (regla del taller). */
export const PIEL_DE_CEBOLLA_MM = 0.4
/** Pared mínima que debe quedar bajo un barreno o ranura ciegos (mm). */
export const PARED_MINIMA_MM = 2

const BARRENO = /^BARRENO_D(\d+(?:_\d+)?)_P(\d+(?:_\d+)?)_(ARRIBA|ABAJO)$/
const RANURA = /^RANURA_P(\d+(?:_\d+)?)_(ARRIBA|ABAJO)$/
const CANTO = /^CANTO_D/
const n = (s: string) => Number(s.replace("_", "."))
const t = (v: number) => String(Math.round(v * 1000) / 1000)

/** Desde este diámetro el barreno se vacía con la fresa de corte en vez de pedir una broca de esa medida. */
export const BARRENO_CON_FRESA = 10
/** Fresas para ranuras angostas, de la más gruesa a la más delgada (1/8″ es la común). */
const FRESAS_RANURA = [6, 3.175, 2, 1.5]

export const esCapaDeMueble = (capa: string) => BARRENO.test(capa) || RANURA.test(capa)

export type PlanDeCapas = { ops: OpDeCapa[]; /** capas de la cara de abajo: piden voltear la pieza */ abajo: string[]; /** capas de barrenos en el canto (taladro) */ canto: string[]; /** herrajes que no caben en el grosor del tablero */ avisos: string[] }

/**
 * Revisión de herrajes: un barreno o ranura CIEGOS (con profundidad) nunca debe traspasar el tablero.
 * Devuelve la profundidad que sí se puede cortar y, si hubo que recortarla, el aviso.
 * P0 = pasado a propósito: no se revisa.
 */
export function profundidadSegura(pedida: number, espesor: number, que: string): { profundidad: number; aviso?: string } {
  if (!(pedida > 0)) return { profundidad: espesor }
  const tope = Math.max(0.5, espesor - PARED_MINIMA_MM)
  if (pedida <= tope + 1e-9) return { profundidad: pedida }
  const r = (v: number) => String(Math.round(v * 100) / 100)
  return {
    profundidad: tope,
    aviso: pedida >= espesor - 1e-9
      ? `${que}: pide ${r(pedida)} mm de fondo y el tablero mide ${r(espesor)} mm: traspasaría. Se baja sólo ${r(tope)} mm para dejar ${PARED_MINIMA_MM} mm de pared. Revisa si el herraje asienta o usa un tablero más grueso.`
      : `${que}: con ${r(pedida)} mm de fondo quedaría una pared de ${r(espesor - pedida)} mm en tablero de ${r(espesor)} mm. Se baja sólo ${r(tope)} mm para dejar ${PARED_MINIMA_MM} mm.`,
  }
}

/**
 * Operaciones para las capas de un dibujo, o ninguna si no son las de un mueble.
 * `ranura` = ancho de la ranura más angosta (mm), para escoger una fresa que sí entre.
 * `deMueble` = ya se sabe que viene de un mueble: también arma la hoja que sólo lleva perfiles (el
 * fondo, unas repisas); si no, sus números de pieza se cortarían como si fueran contornos.
 */
export function operacionesDeCapas(capas: Iterable<string>, espesor: number, o: { fresa?: number; ranura?: number; deMueble?: boolean } = {}): PlanDeCapas {
  const fresa = o.fresa && o.fresa > 0 ? o.fresa : 6
  const lista = [...new Set(capas)]
  const plan: PlanDeCapas = { ops: [], abajo: [], canto: lista.filter((c) => CANTO.test(c)), avisos: [] }
  if (!(espesor > 0) || (!o.deMueble && !lista.some(esCapaDeMueble))) return plan
  // P0 = pasado; lo ciego nunca traspasa: deja pared y avisa
  const hondo = (p: number, que = "") => {
    const s = profundidadSegura(p, espesor, que)
    if (s.aviso) plan.avisos.push(s.aviso)
    return t(s.profundidad)
  }
  const brocas: { d: number; op: OpDeCapa }[] = [], ranuras: OpDeCapa[] = [], vaciados: { d: number; op: OpDeCapa }[] = []
  for (const capa of lista) {
    const b = BARRENO.exec(capa), r = RANURA.exec(capa)
    if ((b?.[3] || r?.[2]) === "ABAJO") plan.abajo.push(capa)
    else if (b) {
      const d = n(b[1])
      const que = d >= 34 && d <= 36 ? `Cazoleta de bisagra Ø${t(d)}` : `Barreno Ø${t(d)}`
      if (d >= BARRENO_CON_FRESA && d > fresa) vaciados.push({ d, op: { tipo: "cajeado", capa, diametro: t(fresa), profundidad: hondo(n(b[2]), que) } })
      else brocas.push({ d, op: { tipo: "barrenado", capa, diametro: t(d), profundidad: hondo(n(b[2]), que) } })
    } else if (r) {
      const ancho = o.ranura && o.ranura > 0 ? o.ranura : 4
      ranuras.push({ tipo: "cajeado", capa, diametro: t(FRESAS_RANURA.find((f) => f <= ancho + 1e-6) ?? FRESAS_RANURA[FRESAS_RANURA.length - 1]), profundidad: hondo(n(r[1]), "Ranura") })
    }
  }
  const porBroca = (a: { d: number; op: OpDeCapa }, b: { d: number; op: OpDeCapa }) => a.d - b.d || Number(a.op.profundidad) - Number(b.op.profundidad)
  plan.ops.push(...brocas.sort(porBroca).map((x) => x.op), ...ranuras, ...vaciados.sort(porBroca).map((x) => x.op))
  // el perfil, al final y con pestañas: sin ellas una pieza suelta brinca al terminar el corte
  if (lista.includes("corte")) plan.ops.push({ tipo: "corte", capa: "corte", diametro: t(fresa), profundidad: t(espesor), pestanas: true, numPestanas: "4", largoPestana: "12", altoPestana: t(Math.min(3, espesor / 3)), ...(espesor > 1 ? { piel: t(PIEL_DE_CEBOLLA_MM) } : {}) })
  return plan
}

/** Hasta este diámetro un círculo del perfil se barrena o se vacía completo: con pestañas quedaría a medio cortar. */
export const PERFORADO_MAXIMO = 40

/**
 * Los agujeros redondos y chicos que vienen como perfil (los pasados del confirmat y de las jaladeras)
 * pasan a ser barrenos pasados. Si se cortaran como contorno llevarían pestañas y no saldrían.
 */
export function perforados<T extends { pts: [number, number][]; cerrado: boolean; capa?: string }>(trazos: T[]): T[] {
  return trazos.map((x) => {
    if (x.capa !== "corte" || !x.cerrado || x.pts.length < 10) return x
    const xs = x.pts.map((p) => p[0]), ys = x.pts.map((p) => p[1])
    const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys)
    if (w > PERFORADO_MAXIMO || Math.abs(w - h) > 0.05 * w) return x
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2
    const radios = x.pts.map(([a, b]) => Math.hypot(a - cx, b - cy)), r = Math.max(...radios)
    if (Math.min(...radios) < 0.95 * r) return x
    return { ...x, capa: `BARRENO_D${String(Math.round(r * 20) / 10).replace(".", "_")}_P0_ARRIBA` }
  })
}

/** Ancho de la ranura más angosta de un dibujo (el lado corto de su rectángulo), o undefined si no lleva. */
export function anchoDeRanura(trazos: { pts: [number, number][]; capa?: string }[]): number | undefined {
  let min = Infinity
  for (const x of trazos) {
    if (!x.capa || !RANURA.test(x.capa) || !x.pts.length) continue
    const xs = x.pts.map((p) => p[0]), ys = x.pts.map((p) => p[1])
    min = Math.min(min, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))
  }
  return Number.isFinite(min) && min > 0 ? Math.round(min * 100) / 100 : undefined
}
