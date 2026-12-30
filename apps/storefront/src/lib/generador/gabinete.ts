// Asistente de gabinete de cocina o closet: de unas cuantas opciones sale la
// lista de tableros completa (estructura y componentes), lista para el motor de
// uniones (tableros.ts) y de componentes (componentes.ts), y editable en 3D.
//
// Ejes: X ancho, Y fondo (0 = frente), Z alto (0 = piso). Medidas en mm.

import { reglasTaller } from "./reglasTaller"
import { DIAM_TUBO, type TableroC } from "./componentes"
import { REFUERZO, altoRefuerzo } from "./herrajesInstalar"

export type TipoGabinete = "bajo" | "alto" | "columna"
export type Techo = "completo" | "travesanos" | "sin"
export type FondoGabinete = "ranura" | "clavado" | "sin"
export type Frente = "nada" | "puerta" | "puertas" | "cajones" | "cajon-puertas" | "esquinero" | "abatible"

/** Cuánto se mete el zoclo de atrás desde la orilla de los costados (mm). */
export const REMETIDO_ATRAS = 40

export type OpcionesGabinete = {
  tipo: TipoGabinete
  ancho: number
  alto: number
  fondo: number
  grosor: number // estructura
  techo: Techo
  fondoTipo: FondoGabinete
  zoclo: number // alto del zoclo (0 = sin zoclo)
  zocloRemetido: number // cuánto se mete el zoclo desde el frente
  repisas: number
  frente: Frente
  cajones: number
  gFrente: number // grosor de puertas y frentes
  repisasMovibles?: boolean // sobre pines (sistema 32) en vez de fijas
  repisasZ?: number[] // alturas (mm desde el piso del mueble) de cada repisa; si se da, manda sobre `repisas` y el reparto parejo
  divisionesX?: number[] // divisiones verticales: centro de cada una, en mm desde el costado izquierdo (cada hueco lleva sus repisas)
  /** divisiones entrelazadas con las repisas, tipo peine: la repisa va entera y fija. Es la tolerancia de la ranura, en mm */
  peine?: number
  cajonesInternos?: number // closet: cajones abajo, detrás de las puertas (0 a 4)
  colgador?: boolean // closet: maletero arriba y tubo para colgar la ropa debajo (las repisas van bajo el tubo)
  // esquinero: de qué lado queda el panel ciego (donde llega el otro tramo) y cuánto mide
  ciegoLado?: "izq" | "der"
  ciego?: number
  // zoclo de la pared: muesca atrás y abajo en los costados (sólo si queda abajo del piso del mueble)
  muescaZoclo?: { atras: number; abajo: number }
  // recorte de los costados hasta donde está el zoclo: adelante cabe la punta del pie; atrás, el
  // zoclo de la pared. deja: material que se respeta junto al zoclo (mortajas que quedarían abiertas)
  recorteCostados?: { frente?: boolean; atras?: boolean; deja?: number }
}

export const GABINETE_INICIO: Record<TipoGabinete, Omit<OpcionesGabinete, "grosor" | "gFrente">> = {
  bajo: { tipo: "bajo", ancho: 800, alto: 720, fondo: 560, techo: "travesanos", fondoTipo: "ranura", zoclo: 100, zocloRemetido: 50, repisas: 1, frente: "puertas", cajones: 3 },
  alto: { tipo: "alto", ancho: 800, alto: 720, fondo: 320, techo: "completo", fondoTipo: "ranura", zoclo: 0, zocloRemetido: 0, repisas: 1, frente: "puertas", cajones: 2 },
  columna: { tipo: "columna", ancho: 600, alto: 2100, fondo: 560, techo: "completo", fondoTipo: "ranura", zoclo: 100, zocloRemetido: 50, repisas: 4, frente: "puertas", cajones: 4 },
}

// ranura del fondo: a 11 mm de la orilla de atrás, 4 mm de ancho, 8 mm de hondo (fondo de 3 mm)
export const RANURA = { desde: 11, ancho: 4, prof: 8, gFondo: 3 }

export function gabinete(o0: OpcionesGabinete): { tableros: TableroC[]; avisos: string[] } {
  const avisos: string[] = []
  const acotar = (v: number, a: number, b: number) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : a)
  const o = { ...o0 }
  o.grosor = acotar(o.grosor, 9, 30)
  o.gFrente = acotar(o.gFrente || o.grosor, 9, 30)
  o.ancho = acotar(o.ancho, 150, 1200)
  o.alto = acotar(o.alto, 200, 2600)
  o.fondo = acotar(o.fondo, 150, 900)
  o.zoclo = o.tipo === "alto" ? 0 : acotar(o.zoclo, 0, 250)
  o.zocloRemetido = acotar(o.zocloRemetido, 0, 120)
  o.repisas = Math.round(acotar(o.repisas, 0, 12))
  o.cajones = Math.round(acotar(o.cajones, 1, 8))
  if (o0.ancho > 1200) avisos.push("Un gabinete de más de 1200 mm de ancho se pandea: divídelo en dos.")
  const e = o.grosor, A = o.ancho, H = o.alto, F = o.fondo
  const t: TableroC[] = []
  const xi0 = e, xi1 = A - e // caras de adentro de los costados
  // costados: del piso hasta arriba (el zoclo va entre ellos)
  const rc = o.tipo !== "alto" && o.zoclo > 0 ? o.recorteCostados : undefined
  const deja = rc?.deja ?? 0, altoRecorte = o.zoclo - deja
  // que al costado le quede en el piso dónde pararse
  const cabe = altoRecorte >= 20 && F - (rc?.frente ? o.zocloRemetido : 0) - (rc?.atras ? REMETIDO_ATRAS : 0) >= 100
  if (rc && (rc.frente || rc.atras) && !cabe) avisos.push("El recorte del zoclo no cabe en estos costados: quedan rectos hasta el piso.")
  const recortes = {
    ...(rc?.atras && cabe ? { muesca: { atras: REMETIDO_ATRAS - deja, abajo: altoRecorte } } : {}),
    ...(rc?.frente && cabe && o.zocloRemetido - deja >= 10 ? { muescaFrente: { frente: o.zocloRemetido - deja, abajo: altoRecorte } } : {}),
  }
  const mz = o.muescaZoclo && o.tipo !== "alto" && o.muescaZoclo.abajo < o.zoclo && o.muescaZoclo.atras < 40 ? { muesca: o.muescaZoclo } : {}
  if (o.muescaZoclo && !("muesca" in mz)) avisos.push("El zoclo de la pared no pasa con muesca en este mueble: sepáralo de la pared.")
  t.push({ nombre: "Costado izquierdo", plano: "lateral", rol: "estructura", x0: 0, x1: e, y0: 0, y1: F, z0: 0, z1: H, ...recortes, ...mz })
  t.push({ nombre: "Costado derecho", plano: "lateral", rol: "estructura", x0: A - e, x1: A, y0: 0, y1: F, z0: 0, z1: H, ...recortes, ...mz })
  // piso
  const zPiso = o.zoclo > 0 ? o.zoclo : 0
  t.push({ nombre: "Piso", plano: "horizontal", rol: "estructura", x0: xi0, x1: xi1, y0: 0, y1: F, z0: zPiso, z1: zPiso + e })
  // zoclo al frente (remetido) y atrás
  if (o.zoclo > 0) {
    t.push({ nombre: "Zoclo", plano: "frontal", rol: "estructura", x0: xi0, x1: xi1, y0: o.zocloRemetido, y1: o.zocloRemetido + e, z0: 0, z1: zPiso })
    t.push({ nombre: "Zoclo trasero", plano: "frontal", rol: "estructura", x0: xi0, x1: xi1, y0: F - REMETIDO_ATRAS - e, y1: F - REMETIDO_ATRAS, z0: 0, z1: zPiso })
  }
  // fondo en ranura: su plano va a 11 mm de la orilla de atrás
  const yFondo0 = F - RANURA.desde - RANURA.ancho + (RANURA.ancho - RANURA.gFondo) / 2
  // techo
  let zTecho = H
  if (o.techo === "completo") {
    t.push({ nombre: "Techo", plano: "horizontal", rol: "estructura", x0: xi0, x1: xi1, y0: 0, y1: F, z0: H - e, z1: H })
    zTecho = H - e
  } else if (o.techo === "travesanos") {
    const anchoT = Math.min(100, F / 4)
    t.push({ nombre: "Travesaño del frente", plano: "horizontal", rol: "estructura", x0: xi0, x1: xi1, y0: 0, y1: anchoT, z0: H - e, z1: H })
    const yT1 = o.fondoTipo === "ranura" ? yFondo0 - 1 : F
    t.push({ nombre: "Travesaño de atrás", plano: "horizontal", rol: "estructura", x0: xi0, x1: xi1, y0: yT1 - anchoT, y1: yT1, z0: H - e, z1: H })
  }
  // repisas fijas repartidas en el hueco
  const zInt0 = zPiso + e, zInt1 = o.techo === "sin" ? H : zTecho
  const fondoRepisa = Math.max(100, (o.fondoTipo === "ranura" ? yFondo0 : F) - 5)
  const LARGOS = [550, 500, 450, 400, 350, 300, 250]
  const hondo = o.fondoTipo === "ranura" ? yFondo0 : F
  const largoCajon = LARGOS.find((l) => l <= hondo - 20) || 250
  const gC = 15
  // cajas de cajón (lados, frente interior, trasera y fondo de HDF) entre bx0 y bx1, desde y0 hacia atrás
  const cajaCajon = (nom: string, bx0: number, bx1: number, bz0: number, bz1: number, y0 = 0, largo = largoCajon) => {
    t.push({ nombre: `${nom}: lado izquierdo`, plano: "lateral", rol: "cajon", x0: bx0, x1: bx0 + gC, y0, y1: y0 + largo, z0: bz0, z1: bz1 })
    t.push({ nombre: `${nom}: lado derecho`, plano: "lateral", rol: "cajon", x0: bx1 - gC, x1: bx1, y0, y1: y0 + largo, z0: bz0, z1: bz1 })
    t.push({ nombre: `${nom}: frente interior`, plano: "frontal", rol: "cajon", x0: bx0 + gC, x1: bx1 - gC, y0, y1: y0 + gC, z0: bz0, z1: bz1 })
    t.push({ nombre: `${nom}: trasera`, plano: "frontal", rol: "cajon", x0: bx0 + gC, x1: bx1 - gC, y0: y0 + largo - gC, y1: y0 + largo, z0: bz0, z1: bz1 })
    t.push({ nombre: `${nom}: fondo`, plano: "horizontal", rol: "cajon", material: "hdf", x0: bx0, x1: bx1, y0, y1: y0 + largo, z0: bz0 - 3, z1: bz0 })
  }
  // closet: cajones por dentro, abajo y detrás de las puertas. Con puertas van sobre calzas
  // (tablas pegadas a los costados) para que la caja libre la bisagra abierta; las calzas y
  // las cajas empiezan 60 mm atrás del frente para no tapar la base de la bisagra (a 37 mm).
  // Arriba de ellos una repisa fija; lo demás (repisas, tubo) empieza sobre esa repisa.
  let zBase = zInt0
  const nInt = o.frente === "puerta" || o.frente === "puertas" || o.frente === "nada" ? Math.round(acotar(o.cajonesInternos || 0, 0, 4)) : 0
  if (nInt) {
    const hZ = 200, zZona = zInt0 + nInt * hZ
    if (zZona + e > zInt1 - 250) avisos.push("No caben los cajones por dentro: el mueble es muy bajo, quita cajones.")
    else {
      const calza = o.frente === "nada" ? 0 : e
      const yInt = calza ? 60 : 0
      const largoInt = LARGOS.find((l) => l <= hondo - 20 - yInt) || 0
      if (!largoInt) avisos.push("No caben los cajones por dentro: el mueble es muy poco hondo, dale más fondo.")
      else {
        if (calza) {
          t.push({ nombre: "Calza izquierda de cajones", plano: "lateral", rol: "estructura", x0: xi0, x1: xi0 + calza, y0: yInt, y1: yInt + largoInt + 5, z0: zInt0, z1: zZona })
          t.push({ nombre: "Calza derecha de cajones", plano: "lateral", rol: "estructura", x0: xi1 - calza, x1: xi1, y0: yInt, y1: yInt + largoInt + 5, z0: zInt0, z1: zZona })
        }
        t.push({ nombre: "Repisa sobre cajones", plano: "horizontal", rol: "estructura", x0: xi0, x1: xi1, y0: 0, y1: fondoRepisa, z0: zZona, z1: zZona + e })
        for (let i = 0; i < nInt; i++) cajaCajon(nInt > 1 ? `Cajón interior ${i + 1}` : "Cajón interior", xi0 + calza + reglasTaller().holguraCorredera, xi1 - calza - reglasTaller().holguraCorredera, zInt0 + i * hZ + 15, zInt0 + (i + 1) * hZ - 30, yInt, largoInt)
        zBase = zZona + e
      }
    }
  }
  // closet: maletero (repisa fija) a 35 cm del techo y tubo de colgar 6 cm abajo; lo que queda
  // para colgar es del tubo al piso, y las repisas que se pidan van debajo de la ropa
  let zTopeRepisas = zInt1
  if (o.colgador && o.frente !== "cajones" && o.frente !== "cajon-puertas") {
    const zMal = zInt1 - 350
    if (zMal - zBase < 700) avisos.push(nInt ? "Con los cajones por dentro no queda espacio para colgar: quita cajones o haz el mueble más alto." : "El mueble es muy bajo para colgar ropa: dale al menos 1200 mm de alto.")
    else {
      t.push({ nombre: "Maletero", plano: "horizontal", rol: "estructura", x0: xi0, x1: xi1, y0: 0, y1: fondoRepisa, z0: zMal, z1: zMal + e })
      const yT = Math.min(300, fondoRepisa / 2), zT = zMal - 60
      t.push({ nombre: "Tubo de colgar", plano: "lateral", rol: "tubo", x0: xi0 + 2, x1: xi1 - 2, y0: yT - DIAM_TUBO / 2, y1: yT + DIAM_TUBO / 2, z0: zT - DIAM_TUBO / 2, z1: zT + DIAM_TUBO / 2 })
      // la ropa larga necesita ~1000 mm bajo el tubo; las repisas se quedan abajo de eso
      zTopeRepisas = Math.max(zBase + 100, zT - 1000)
      if (nInt && zT - zBase < 900) avisos.push("Sobre los cajones por dentro sólo cabe ropa corta (camisas, sacos).")
      if ((o.repisas || o.repisasZ?.length) && zTopeRepisas - zBase < 250) {
        avisos.push("Bajo la ropa colgada no caben repisas: no se ponen (haz el mueble más alto si las quieres).")
        o.repisas = 0
        o.repisasZ = undefined
      }
    }
  }
  // cajón arriba y puertas abajo: un separador fijo bajo el cajón
  const altoCajonArriba = 150
  const zSep = zInt1 - altoCajonArriba - e
  if (o.frente === "cajon-puertas") t.push({ nombre: "Separador del cajón", plano: "horizontal", rol: "estructura", x0: xi0, x1: xi1, y0: 0, y1: Math.max(100, (o.fondoTipo === "ranura" ? F - RANURA.desde - RANURA.ancho : F) - 5), z0: zSep, z1: zSep + e })
  const zRep1 = o.frente === "cajon-puertas" ? zSep : zTopeRepisas
  // divisiones verticales: del piso interior al techo; sólo en los que tienen un solo hueco libre
  const huecos = huecosDivisiones(o, xi0, xi1, e)
  if (o.divisionesX?.length && !huecos.permitido) avisos.push("Este mueble (cajones, abatible, esquinero, ropa colgada o cajones por dentro) no lleva divisiones verticales: se quitaron.")
  else if (o.divisionesX && (huecos.centros.length < o.divisionesX.length || o.divisionesX.some((x, k) => Math.abs(x - huecos.centros[k]) > 1))) avisos.push("Alguna división no cabe donde se pidió (muy junto a un costado o a otra división): se movió o se quitó.")
  const entrelaza = o.peine !== undefined && huecos.permitido && huecos.centros.length > 0
  if (huecos.permitido) huecos.centros.forEach((c, k) => t.push({ nombre: `División ${k + 1}`, plano: "lateral", rol: "estructura", x0: c - e / 2, x1: c + e / 2, y0: 0, y1: fondoRepisa, z0: zInt0, z1: o.techo === "sin" ? zInt1 : zInt1 - (o.techo === "travesanos" ? e : 0), ...(entrelaza ? { cruce: o.peine } : {}) }))
  // entrelazada: una sola repisa de costado a costado; la ranura la pone el motor donde se cruzan (tableros.ts)
  const segs = huecos.permitido ? huecos.segmentos : [[xi0, xi1] as [number, number]]
  if (o.frente !== "cajones") {
    const zs = alturasRepisas(o, zBase, zRep1, e)
    if (o.repisasZ && (zs.length < o.repisasZ.length || o.repisasZ.some((z, k) => Math.abs(z - zs[k]) > 1)))
      avisos.push("Algunas repisas no caben a la altura pedida (techo, cajones, ropa colgada o muy juntas): se movieron o se quitaron.")
    const deRepisa = entrelaza ? [[xi0, xi1] as [number, number]] : segs
    deRepisa.forEach(([sx0, sx1], j) => {
      const sufijo = deRepisa.length > 1 ? ` (hueco ${j + 1})` : ""
      zs.forEach((z, k) => {
        const i = k + 1
        t.push(
          o.repisasMovibles && !entrelaza
            ? { nombre: (zs.length > 1 ? `Repisa movible ${i}` : "Repisa movible") + sufijo, plano: "horizontal", rol: "repisa", x0: sx0 + reglasTaller().holguraRepisa, x1: sx1 - reglasTaller().holguraRepisa, y0: 0, y1: fondoRepisa - 5, z0: z, z1: z + e }
            : { nombre: (zs.length > 1 ? `Repisa ${i}` : "Repisa") + sufijo, plano: "horizontal", rol: "estructura", x0: sx0, x1: sx1, y0: 0, y1: fondoRepisa, z0: z, z1: z + e },
        )
      })
    })
  }
  // muebles de pared: una tira de tablero arriba, por dentro y pegada al fondo. Por ahí se atornilla
  // a la pared: el fondo de 3 mm no aguanta el peso. Con divisiones va una en cada hueco
  if (o.tipo === "alto" && o.techo === "completo") {
    const arriba = Math.max(zInt0, ...t.filter((x) => /^Repisa/.test(x.nombre)).map((x) => x.z1))
    const hR = altoRefuerzo(zInt1 - zInt0, zInt1 - arriba)
    const yR = o.fondoTipo === "ranura" ? yFondo0 - 1 : F
    if (!hR) avisos.push("No cabe el refuerzo para colgarlo: baja la repisa de arriba o haz el mueble más alto. El fondo de 3 mm no aguanta los tornillos de pared.")
    else
      segs.forEach(([sx0, sx1], j) => t.push({ nombre: segs.length > 1 ? `${REFUERZO} (hueco ${j + 1})` : REFUERZO, plano: "frontal", rol: "estructura", x0: sx0, x1: sx1, y0: yR - e, y1: yR, z0: zInt1 - hR, z1: zInt1, canto: ["v0"] }))
  }
  // fondo
  if (o.fondoTipo === "ranura") {
    const meter = RANURA.prof - 1 // se mete 7 mm en cada ranura
    t.push({ nombre: "Fondo", plano: "frontal", rol: "fondo", material: "hdf", x0: xi0 - meter, x1: xi1 + meter, y0: yFondo0, y1: yFondo0 + RANURA.gFondo, z0: zPiso + e - meter, z1: o.techo === "completo" ? zTecho + meter : H - 1, enRanura: true })
  } else if (o.fondoTipo === "clavado") {
    t.push({ nombre: "Fondo", plano: "frontal", rol: "fondo", material: "hdf", x0: 0, x1: A, y0: F, y1: F + RANURA.gFondo, z0: zPiso, z1: H })
  }
  // frentes: sobrepuestos sobre los costados y el piso/techo (holgura de 2 mm a las orillas, 3 mm entre frentes)
  const h = reglasTaller().holguraFrentes
  const entre = h + 1 // entre dos frentes
  const fx0 = h / 2, fx1 = A - h / 2
  const fz0 = zPiso + h / 2, fz1 = H - h / 2
  const yF1 = 0, yF0 = -o.gFrente
  if (o.frente === "puerta" || o.frente === "puertas") {
    if (o.frente === "puertas" && A >= 400) {
      const m = A / 2
      t.push({ nombre: "Puerta izquierda", plano: "frontal", rol: "puerta", bisagra: "izq", jaladera: 128, x0: fx0, x1: m - entre / 2, y0: yF0, y1: yF1, z0: fz0, z1: fz1 })
      t.push({ nombre: "Puerta derecha", plano: "frontal", rol: "puerta", bisagra: "der", jaladera: 128, x0: m + entre / 2, x1: fx1, y0: yF0, y1: yF1, z0: fz0, z1: fz1 })
    } else t.push({ nombre: "Puerta", plano: "frontal", rol: "puerta", bisagra: "izq", jaladera: 128, x0: fx0, x1: fx1, y0: yF0, y1: yF1, z0: fz0, z1: fz1 })
  } else if (o.frente === "abatible") {
    t.push({ nombre: "Puerta abatible", plano: "frontal", rol: "puerta", bisagra: "arriba", jaladera: 128, x0: fx0, x1: fx1, y0: yF0, y1: yF1, z0: fz0, z1: fz1 })
  } else if (o.frente === "esquinero") {
    // esquinero ciego: la puerta de un lado y un panel fijo donde llega el otro tramo de la cocina
    if (o.ciego && fx1 - fx0 - o.ciego - entre < 250)
      avisos.push(`El esquinero es muy angosto para la esquina: la puerta queda tapada por el mueble de al lado. Dale al menos ${Math.ceil(o.ciego + 260)} mm de ancho.`)
    const anchoPuerta = Math.min(fx1 - fx0, o.ciego ? Math.max(250, Math.min(600, fx1 - fx0 - o.ciego - entre)) : Math.min(500, Math.max(300, A - 450)))
    const conPanel = fx1 - fx0 - anchoPuerta - entre >= 50
    if (o.ciegoLado === "izq") {
      if (conPanel) t.push({ nombre: "Panel ciego", plano: "frontal", rol: "frente", jaladera: 0, x0: fx0, x1: fx1 - anchoPuerta - entre, y0: yF0, y1: yF1, z0: fz0, z1: fz1 })
      t.push({ nombre: "Puerta", plano: "frontal", rol: "puerta", bisagra: "der", jaladera: 128, x0: conPanel ? fx1 - anchoPuerta : fx0, x1: fx1, y0: yF0, y1: yF1, z0: fz0, z1: fz1 })
    } else {
      t.push({ nombre: "Puerta", plano: "frontal", rol: "puerta", bisagra: "izq", jaladera: 128, x0: fx0, x1: conPanel ? fx0 + anchoPuerta : fx1, y0: yF0, y1: yF1, z0: fz0, z1: fz1 })
      if (conPanel) t.push({ nombre: "Panel ciego", plano: "frontal", rol: "frente", jaladera: 0, x0: fx0 + anchoPuerta + entre, x1: fx1, y0: yF0, y1: yF1, z0: fz0, z1: fz1 })
    }
  } else if (o.frente === "cajon-puertas") {
    const fSep = fz1 - altoCajonArriba
    t.push({ nombre: "Cajón: frente", plano: "frontal", rol: "frente", jaladera: 128, x0: fx0, x1: fx1, y0: yF0, y1: yF1, z0: fSep + entre / 2, z1: fz1 })
    if (A >= 500) {
      const mm = A / 2
      t.push({ nombre: "Puerta izquierda", plano: "frontal", rol: "puerta", bisagra: "izq", jaladera: 128, x0: fx0, x1: mm - entre / 2, y0: yF0, y1: yF1, z0: fz0, z1: fSep - entre / 2 })
      t.push({ nombre: "Puerta derecha", plano: "frontal", rol: "puerta", bisagra: "der", jaladera: 128, x0: mm + entre / 2, x1: fx1, y0: yF0, y1: yF1, z0: fz0, z1: fSep - entre / 2 })
    } else t.push({ nombre: "Puerta", plano: "frontal", rol: "puerta", bisagra: "izq", jaladera: 128, x0: fx0, x1: fx1, y0: yF0, y1: yF1, z0: fz0, z1: fSep - entre / 2 })
    // caja del cajón entre el separador y el techo
    const bz0 = zSep + e + 10
    cajaCajon("Cajón", xi0 + reglasTaller().holguraCorredera, xi1 - reglasTaller().holguraCorredera, bz0, Math.max(bz0 + 60, zInt1 - 20))
  } else if (o.frente === "cajones") {
    // cajones iguales en el hueco; cada uno con su frente y su caja sobre correderas
    const n = o.cajones
    const altoF = (fz1 - fz0 - entre * (n - 1)) / n
    const bx0 = xi0 + reglasTaller().holguraCorredera, bx1 = xi1 - reglasTaller().holguraCorredera
    // separadores entre cajones: no hay; las cajas van en el hueco completo, una sobre otra
    const huecoZ0 = zInt0, huecoZ1 = zInt1
    const altoCaja = (huecoZ1 - huecoZ0) / n
    for (let i = 0; i < n; i++) {
      const nom = n > 1 ? `Cajón ${i + 1}` : "Cajón"
      const fz = fz0 + i * (altoF + entre)
      t.push({ nombre: `${nom}: frente`, plano: "frontal", rol: "frente", jaladera: 128, x0: fx0, x1: fx1, y0: yF0, y1: yF1, z0: fz, z1: fz + altoF })
      const bz0 = huecoZ0 + i * altoCaja + 12, bz1 = huecoZ0 + (i + 1) * altoCaja - 25
      if (bz1 - bz0 < 60) {
        avisos.push("Los cajones quedan muy bajos: pon menos cajones o un gabinete más alto.")
        break
      }
      cajaCajon(nom, bx0, bx1, bz0, bz1)
    }
  }
  return { tableros: t, avisos }
}

/** Altura de la cara de abajo de cada repisa: las que se pidieron (`repisasZ`, acomodadas dentro del hueco y sin pegarse) o el reparto parejo. */
export function alturasRepisas(o: { repisas: number; repisasZ?: number[] }, zBase: number, zTope: number, e: number): number[] {
  if (!o.repisasZ) return Array.from({ length: o.repisas }, (_, k) => zBase + ((zTope - zBase) * (k + 1)) / (o.repisas + 1) - e / 2)
  const lim0 = zBase, lim1 = zTope - e
  if (lim1 < lim0) return []
  const out: number[] = []
  for (const z of [...o.repisasZ].filter(Number.isFinite).sort((a, b) => a - b)) {
    const c = Math.min(lim1, Math.max(lim0, z))
    if (out.length === 0 || c - out[out.length - 1] >= e + 20) out.push(c)
  }
  return out
}

const HUECO_MIN = 80 // un hueco entre divisiones o costados no baja de esto (mm)

/** Divisiones verticales ya acomodadas (centros ordenados, sin pegarse) y los huecos que dejan entre los costados. */
export function huecosDivisiones(o: { frente: string; colgador?: boolean; cajonesInternos?: number; divisionesX?: number[] }, xi0: number, xi1: number, e: number): { permitido: boolean; centros: number[]; segmentos: [number, number][] } {
  const permitido = ["puerta", "puertas", "nada"].includes(o.frente) && !o.colgador && !(o.cajonesInternos && o.cajonesInternos > 0)
  const centros: number[] = []
  if (permitido)
    for (const x of [...(o.divisionesX || [])].filter(Number.isFinite).sort((a, b) => a - b)) {
      const c = Math.min(xi1 - e / 2 - HUECO_MIN, Math.max(xi0 + e / 2 + HUECO_MIN, x))
      if (centros.length === 0 ? c - e / 2 - xi0 >= HUECO_MIN - 0.5 : c - centros[centros.length - 1] - e >= HUECO_MIN - 0.5) centros.push(c)
    }
  const cortes = [xi0, ...centros.flatMap((c) => [c - e / 2, c + e / 2]), xi1]
  const segmentos: [number, number][] = []
  for (let i = 0; i < cortes.length; i += 2) segmentos.push([cortes[i], cortes[i + 1]])
  return { permitido, centros, segmentos }
}
